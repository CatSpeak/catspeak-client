import {
  useState,
  useRef,
  useCallback,
  useEffect,
  forwardRef,
  useImperativeHandle,
} from "react"
import { Paperclip, Smile, Send, Mic, UploadCloud, Plus } from "lucide-react"
import { IconButton } from "@/shared/components/ui/buttons"
import Popover from "@/shared/components/ui/Popover"
import MenuList from "@/shared/components/ui/MenuList"
import MenuItem from "@/shared/components/ui/MenuItem"
import EmojiPickerWrapper from "@/shared/components/ui/EmojiPickerWrapper"
import useEmojiPicker from "@/shared/hooks/useEmojiPicker"
import RepliedMessage from "@/shared/components/ui/RepliedMessage"
import ChatInputPreview from "./ChatInputPreview"
import MentionAutocomplete from "./mentions/MentionAutocomplete"
import ChatInputVoiceBar from "./ChatInputVoiceBar"
import useVoiceRecorder from "../hooks/useVoiceRecorder"
import useMentionAutocomplete from "../hooks/useMentionAutocomplete"
import useTypingDebounce from "../hooks/useTypingDebounce"
import { useLanguage } from "@/shared/context/LanguageContext"
import { getMessagePreview } from "../utils/messagePreviewUtils"
import { validateUploadFile } from "@/shared/utils/fileValidation"
import { useSubmitLock } from "@/shared/hooks/useSubmitLock"
import toast from "react-hot-toast"

const MAX_CHAT_FILE_BYTES = 25 * 1024 * 1024
const MAX_ATTACHMENTS = 10

/**
 * ChatInput — message input bar with auto-resizing textarea, file attachments,
 * reply preview, voice audio recording with live waveform visualizer,
 * drag-and-drop file upload, clipboard image pasting (Ctrl + V), and @mentions autocomplete.
 */
const ChatInput = forwardRef(({
  value = "",
  onChange,
  onSend,
  onSendVoice,
  onStartTyping,
  onStopTyping,
  replyingTo = null,
  onCancelReply,
  disabled = false,
  showLeftIcon = true,
  showRightIcons = true,
  maxLength = 500,
  conversationId = null,
  isGroup = true,
  participants = [],
  compact = false,
  isWidget = false,
  disableDropZone = false,
}, ref) => {
  const isCompact = compact || isWidget
  const { t } = useLanguage()
  const textareaRef = useRef(null)
  const fileInputRef = useRef(null)
  const [attachments, setAttachments] = useState([])
  const attachmentsRef = useRef(attachments)
  const [isMultiline, setIsMultiline] = useState(false)
  const [isDraggingOver, setIsDraggingOver] = useState(false)

  useEffect(() => {
    attachmentsRef.current = attachments
  }, [attachments])

  useEffect(() => {
    return () => {
      attachmentsRef.current.forEach((a) => {
        if (a.previewUrl) URL.revokeObjectURL(a.previewUrl)
      })
    }
  }, [])

  // ── Voice Recording Hook ──────────────────────────────
  const {
    isRecording,
    isReviewing,
    recordingSeconds,
    visualizerBars,
    reviewBars,
    isPlaying,
    playbackCurrentTime,
    startRecording,
    stopRecording,
    cancelRecording,
    sendVoiceRecording,
    togglePlayPreview,
    seekPreview,
  } = useVoiceRecorder({ onSendVoice, onSend })

  // ── @Mentions Autocomplete Hook ───────────────────────
  const {
    mentionQuery,
    mentionItems,
    mentionSelectedIndex,
    mentionedAccountIds,
    handleSelectMention,
    checkMentionTrigger,
    handleMentionKeyDown,
    resetMentions,
  } = useMentionAutocomplete({
    value,
    onChange,
    conversationId,
    isGroup,
    participants,
    textareaRef,
  })

  const { insertEmoji, addRecent } = useEmojiPicker()
  const { handleTypingActivity, stopTypingImmediately } = useTypingDebounce({
    onStartTyping,
    onStopTyping,
  })
  const { runLocked } = useSubmitLock()

  const hasContent = value.trim().length > 0 || attachments.length > 0

  const [prevValue, setPrevValue] = useState(value)
  if (value !== prevValue) {
    setPrevValue(value)
    if (value === "") {
      setIsMultiline(false)
    }
  }

  // ── Multi-File Management ──────────────────────────────
  const clearAllAttachments = useCallback(() => {
    setAttachments((prev) => {
      prev.forEach((a) => {
        if (a.previewUrl) URL.revokeObjectURL(a.previewUrl)
      })
      return []
    })
    if (fileInputRef.current) {
      fileInputRef.current.value = ""
    }
  }, [])

  const removeAttachment = useCallback((id) => {
    setAttachments((prev) => {
      const target = prev.find((a) => a.id === id)
      if (target?.previewUrl) {
        URL.revokeObjectURL(target.previewUrl)
      }
      return prev.filter((a) => a.id !== id)
    })
  }, [])

  const addSelectedFiles = useCallback(
    (fileList) => {
      const files = Array.from(fileList || []).filter(Boolean)
      if (files.length === 0) return 0

      const remainingSlots = MAX_ATTACHMENTS - attachmentsRef.current.length
      if (remainingSlots <= 0) {
        toast.error(
          (
            t?.chat?.maxFilesLimit ||
            "Chỉ được đính kèm tối đa {{max}} tệp cùng lúc."
          ).replace("{{max}}", String(MAX_ATTACHMENTS)),
        )
        if (fileInputRef.current) fileInputRef.current.value = ""
        return 0
      }

      const toProcess = files.slice(0, remainingSlots)
      if (files.length > remainingSlots) {
        toast.error(
          (
            t?.chat?.maxFilesLimit ||
            "Chỉ được đính kèm tối đa {{max}} tệp cùng lúc."
          ).replace("{{max}}", String(MAX_ATTACHMENTS)),
        )
      }

      const validItems = []
      for (const file of toProcess) {
        const validation = validateUploadFile(file, {
          maxBytes: MAX_CHAT_FILE_BYTES,
        })
        if (!validation.valid) {
          if (validation.reason === "size") {
            toast.error(
              t?.chat?.fileTooLarge || "File size exceeds 25MB limit.",
            )
          } else {
            toast.error(
              t?.chat?.unsupportedFileType ||
                "This file type is not allowed for security reasons.",
            )
          }
          continue
        }
        const previewUrl =
          file.type.startsWith("image/") || file.type.startsWith("video/")
            ? URL.createObjectURL(file)
            : null
        validItems.push({
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
          file,
          previewUrl,
        })
      }

      if (validItems.length > 0) {
        setAttachments((prev) => [...prev, ...validItems])
      }
      if (fileInputRef.current) {
        fileInputRef.current.value = ""
      }
      return validItems.length
    },
    [t],
  )

  const handleFileChange = (e) => {
    addSelectedFiles(e.target.files)
  }

  useImperativeHandle(
    ref,
    () => ({
      addFiles: (fileList) => addSelectedFiles(fileList),
    }),
    [addSelectedFiles],
  )

  // ── Clipboard Paste (Ctrl + V) ─────────────────────────
  const handlePaste = useCallback(
    (e) => {
      const clipboardData = e.clipboardData
      if (!clipboardData || !clipboardData.items) return

      const pastedImages = []
      for (let i = 0; i < clipboardData.items.length; i++) {
        const item = clipboardData.items[i]
        if (
          item.type.indexOf("image") !== -1 ||
          (item.kind === "file" && item.type.startsWith("image/"))
        ) {
          const file = item.getAsFile()
          if (file) pastedImages.push(file)
        }
      }

      if (pastedImages.length > 0) {
        e.preventDefault()
        if (addSelectedFiles(pastedImages) > 0) {
          toast.success(t?.chat?.imagePasted || "Image pasted from clipboard")
        }
      }
    },
    [addSelectedFiles, t],
  )

  // ── Drag & Drop ────────────────────────────────────────
  const handleDragOver = useCallback(
    (e) => {
      e.preventDefault()
      e.stopPropagation()
      if (!isDraggingOver) setIsDraggingOver(true)
    },
    [isDraggingOver],
  )

  const handleDragLeave = useCallback((e) => {
    e.preventDefault()
    e.stopPropagation()
    setIsDraggingOver(false)
  }, [])

  const handleDrop = useCallback(
    (e) => {
      e.preventDefault()
      e.stopPropagation()
      setIsDraggingOver(false)
      if (e.dataTransfer?.files?.length) {
        addSelectedFiles(e.dataTransfer.files)
      }
    },
    [addSelectedFiles],
  )

  // ── Standard Send (supports 0, 1, or multiple attachments) ──
  const handleSend = useCallback(async () => {
    if (!hasContent || disabled) return
    await runLocked(async () => {
      stopTypingImmediately()
      try {
        const filePayload =
          attachments.length === 0
            ? null
            : attachments.length === 1
              ? attachments[0].file
              : attachments.map((a) => a.file)

        await onSend(value.trim(), filePayload, { mentionedAccountIds })
        resetMentions()
        clearAllAttachments()
      } catch {
        // Error feedback & retry handled by caller; keep draft intact
      }
    })
  }, [
    hasContent,
    disabled,
    runLocked,
    value,
    attachments,
    onSend,
    mentionedAccountIds,
    resetMentions,
    clearAllAttachments,
    stopTypingImmediately,
  ])

  const handleKeyDown = useCallback(
    (e) => {
      // IME composition: the Enter that commits a Vietnamese/Chinese/Japanese
      // composition must never send the message. `keyCode === 229` covers
      // browsers that do not set `isComposing` on the React synthetic event.
      if (e.nativeEvent?.isComposing || e.isComposing || e.keyCode === 229) {
        return
      }

      if (handleMentionKeyDown(e)) {
        return
      }

      if (e.key === "Enter" && !e.shiftKey) {
        e.preventDefault()
        if (hasContent) {
          handleSend()
        }
      }
    },
    [handleMentionKeyDown, hasContent, handleSend],
  )

  const handleChange = useCallback(
    (e) => {
      const val = e.target.value
      onChange(val)
      checkMentionTrigger(val, e.target.selectionStart || 0)

      if (val.trim().length > 0) {
        handleTypingActivity()
      } else {
        stopTypingImmediately()
      }

      if (!isMultiline) {
        const sh = e.target.scrollHeight
        if (sh > 36 || val.includes("\n")) {
          setIsMultiline(true)
        }
      }
    },
    [
      onChange,
      checkMentionTrigger,
      isMultiline,
      handleTypingActivity,
      stopTypingImmediately,
    ],
  )

  return (
    <div
      onDragOver={disableDropZone ? undefined : handleDragOver}
      onDragLeave={disableDropZone ? undefined : handleDragLeave}
      onDrop={disableDropZone ? undefined : handleDrop}
      className="p-4 bg-transparent flex flex-col gap-4 relative"
    >
      {/* Mention Autocomplete Dropdown */}
      {mentionQuery !== null && (
        <MentionAutocomplete
          items={mentionItems}
          selectedIndex={mentionSelectedIndex}
          onSelect={handleSelectMention}
        />
      )}

      {/* Drag & Drop Overlay (fallback when parent does not provide full-pane drop zone) */}
      {!disableDropZone && isDraggingOver && (
        <div className="absolute inset-x-4 inset-y-2 z-30 bg-primary/10 border-2 border-dashed border-primary rounded-3xl flex items-center justify-center gap-3 backdrop-blur-xs pointer-events-none transition-all">
          <UploadCloud className="text-primary animate-bounce" size={28} />
          <span className="font-semibold text-primary text-sm">
            {t?.chat?.dropFilesPrompt || "Drop file or image here to attach"}
          </span>
        </div>
      )}

      {/* Replying banner */}
      {replyingTo && (
        <RepliedMessage
          senderName={
            replyingTo.sender?.name ||
            replyingTo.sender?.username ||
            t?.chat?.someone ||
            "Someone"
          }
          content={getMessagePreview(replyingTo, t)}
          onCancel={onCancelReply}
        />
      )}

      {/* Selected Attachments horizontal preview strip */}
      <ChatInputPreview
        attachments={attachments}
        onRemove={removeAttachment}
        onAddMore={() => fileInputRef.current?.click()}
        maxAttachments={MAX_ATTACHMENTS}
      />

      {/* Hidden File Input (multi-select enabled) */}
      <input
        type="file"
        multiple
        ref={fileInputRef}
        onChange={handleFileChange}
        className="hidden"
        accept="image/*,video/*,audio/*,.pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.zip"
      />

      {/* ── Main Input Box / Voice Recording Bar ── */}
      {isRecording || isReviewing ? (
        <ChatInputVoiceBar
          isRecording={isRecording}
          isReviewing={isReviewing}
          recordingSeconds={recordingSeconds}
          visualizerBars={visualizerBars}
          reviewBars={reviewBars}
          isPlaying={isPlaying}
          playbackCurrentTime={playbackCurrentTime}
          onStop={stopRecording}
          onCancel={cancelRecording}
          onSend={sendVoiceRecording}
          onTogglePlay={togglePlayPreview}
          onSeek={seekPreview}
        />
      ) : (
        /* Normal Typing Input Mode */
        <div
          onClick={() => textareaRef.current?.focus()}
          onPaste={handlePaste}
          className={`w-full grid grid-cols-[auto_1fr_auto] border border-border dark:border-[#3F3F3F] focus-within:border-cath-red-700 dark:focus-within:border-red-400 transition-colors bg-white dark:bg-[#242424] cursor-text rounded-[28px] ${isMultiline
            ? "pb-[3px] pt-3 min-h-[110px] gap-y-2"
            : "items-center h-14"
            } ${showLeftIcon ? "pl-1" : "pl-6"} ${showRightIcons ? "pr-1" : "pr-6"}`}
        >
          {/* Attachment / Action button */}
          {showLeftIcon &&
            (isCompact ? (
              <Popover
                placement="top-left"
                className={`shrink-0 ${isMultiline
                  ? "col-start-1 row-start-2"
                  : "col-start-1 row-start-1"
                  }`}
                trigger={
                  <IconButton
                    variant="ghost"
                    aria-label={
                      t?.chat?.attachFile || "Add attachment or action"
                    }
                    title={t?.chat?.attachFile || "Add attachment or action"}
                    type="button"
                    disabled={disabled}
                  >
                    <Plus />
                  </IconButton>
                }
                content={(close) => (
                  <MenuList className="w-48 shadow-lg">
                    <MenuItem
                      icon={<Paperclip size={18} />}
                      label={
                        t?.messages?.attach ||
                        t?.chat?.attachFile ||
                        "Attach file"
                      }
                      onClick={() => {
                        close()
                        fileInputRef.current?.click()
                      }}
                    />
                    <MenuItem
                      icon={<Mic size={18} />}
                      label={t?.chat?.voiceMessage || "Voice message"}
                      onClick={() => {
                        close()
                        startRecording()
                      }}
                    />
                  </MenuList>
                )}
              />
            ) : (
              <IconButton
                variant="ghost"
                aria-label={t?.chat?.attachFile || "Attach file"}
                title={t?.chat?.attachFile || "Attach file"}
                onClick={(e) => {
                  e.stopPropagation()
                  fileInputRef.current?.click()
                }}
                disabled={disabled}
                className={`shrink-0 ${isMultiline
                  ? "col-start-1 row-start-2"
                  : "col-start-1 row-start-1"
                  }`}
              >
                <Paperclip />
              </IconButton>
            ))}

          {/* Textarea Wrapper */}
          <div
            className={`h-full ${isMultiline
              ? "col-span-3 col-start-1 row-start-1 px-3"
              : "col-start-2 row-start-1 flex items-center px-1"
              }`}
          >
            <textarea
              ref={textareaRef}
              className={`bg-transparent placeholder-[#606060] dark:placeholder-[#AAAAAA] text-gray-900 dark:text-white resize-none focus:outline-none w-full ${isMultiline
                ? "overflow-y-auto pr-4 pt-1"
                : "overflow-y-hidden py-1"
                }`}
              placeholder={
                t?.chat?.typeMessagePlaceholder || "Type a message..."
              }
              value={value}
              onChange={handleChange}
              onKeyDown={handleKeyDown}
              disabled={disabled}
              rows={isMultiline ? 5 : 1}
              maxLength={maxLength}
            />
          </div>

          {/* Right controls (counter when multiline + action buttons) */}
          <div
            className={`flex items-center h-12 ${isMultiline
              ? "col-start-3 row-start-2"
              : "col-start-3 row-start-1"
              }`}
            onClick={(e) => e.stopPropagation()}
          >
            {isMultiline && (
              <span
                className={`text-[11px] font-mono select-none px-1 ${value.length >= maxLength
                  ? "text-red-500 font-bold"
                  : value.length >= maxLength * 0.8
                    ? "text-amber-600 font-medium"
                    : "text-gray-400 opacity-75"
                  }`}
                title={(
                  t?.chat?.charCount || "{{current}} / {{max}} characters"
                )
                  .replace(/\{\{current\}\}|\{current\}/g, value.length)
                  .replace(/\{\{max\}\}|\{max\}/g, maxLength)}
              >
                {value.length}/{maxLength}
              </span>
            )}

            {showRightIcons && (
              <>
                {/* Emoji button */}
                <Popover
                  placement="top-right"
                  estimatedWidth={320}
                  estimatedHeight={380}
                  trigger={
                    <IconButton
                      variant="ghost"
                      aria-label={t?.chat?.chooseEmoji || "Choose emoji"}
                      title={t?.chat?.chooseEmoji || "Choose emoji"}
                      type="button"
                    >
                      <Smile />
                    </IconButton>
                  }
                  content={() => (
                    <EmojiPickerWrapper
                      onSelect={(emoji) => {
                        insertEmoji(emoji, textareaRef, value, onChange)
                        addRecent(emoji)
                      }}
                    />
                  )}
                />

                {/* Voice Record Button (full mode only; centralized in the + menu for compact mode) */}
                {!isCompact && (
                  <IconButton
                    onClick={startRecording}
                    disabled={disabled}
                    variant="ghost"
                    aria-label={t?.chat?.recordVoiceNote || "Record voice note"}
                    title={t?.chat?.recordVoiceNote || "Record voice note"}
                  >
                    <Mic />
                  </IconButton>
                )}

                {/* Send button */}
                <IconButton
                  onClick={handleSend}
                  disabled={disabled || !hasContent}
                  variant={hasContent ? "primary" : "ghost"}
                  aria-label={t?.chat?.sendMessage || "Send message"}
                  title={t?.chat?.sendMessage || "Send message"}
                >
                  <Send className="-translate-x-[1px] translate-y-[1px]" />
                </IconButton>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  )
})

ChatInput.displayName = "ChatInput"

export default ChatInput

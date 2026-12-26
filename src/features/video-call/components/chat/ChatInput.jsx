import React, { useState, useRef, useCallback } from "react"
import {
  AnimatePresence,
  motion as Motion,
  useReducedMotion,
} from "framer-motion"
import { accordionVariants } from "@/shared/constants/motion"
import {
  Send,
  Smile,
  Sparkles,
  MessageSquareOff,
  Lock,
  Globe,
} from "lucide-react"
import { useLanguage } from "@/shared/context/LanguageContext"
import { useGlobalVideoCall } from "@/features/video-call/context/GlobalVideoCallProvider"
import { IconButton } from "@/shared/components/ui/buttons"
import Popover from "@/shared/components/ui/Popover"
import MenuList from "@/shared/components/ui/MenuList"
import MenuItem from "@/shared/components/ui/MenuItem"
import EmojiPickerWrapper from "@/shared/components/ui/EmojiPickerWrapper"
import useEmojiPicker from "@/shared/hooks/useEmojiPicker"
import RepliedMessage from "@/shared/components/ui/RepliedMessage"
import { toast } from "react-hot-toast"
import { isRoomHost } from "@/features/video-call/utils/roomTypeHelpers"
import { resolveNumericRoomId } from "@/features/video-call/utils/roomId"
import { useAiSend } from "@/features/video-call/hooks/useAiSend"
import { useGetRoomStateQuery } from "@/store/api/roomsApi"
import {
  getRoomSetting,
  ROOM_SETTING_KEYS,
} from "@/features/video-call/utils/roomSettingHelpers"
import MentionPopover from "./MentionPopover"
import { parseMetadata } from "@/features/video-call/hooks/useParticipantList"
import { isNonHumanParticipant } from "@/features/video-call/utils/participantIdentity"

const ChatInput = ({
  onSendMessage,
  isConnected,
  onAiMessageSent,
  isAiInput,
  replyTarget,
  onCancelReply,
  onTypingChange,
}) => {
  const [message, setMessage] = useState("")
  const [isPrivateAi, setIsPrivateAi] = useState(true)
  const [, setIsMultiline] = useState(false)
  const sendingRef = useRef(false)
  const editableRef = useRef(null)
  const savedSelectionRef = useRef(null) // saves caret when editable loses focus
  const { t } = useLanguage()
  const { sendAiMessage, isBlocked: isAiBlocked } = useAiSend()
  const { addRecent } = useEmojiPicker()
  const {
    room,
    apiRoomId: contextApiRoomId,
    id: roomIdFromContext,
    user,
    participants = [],
    isHost: isHostFromContext,
    isChatRestricted,
  } = useGlobalVideoCall()
  // Canonical numeric room id — must match the RTK Query cache key used by
  // every other room-state consumer (technical spec §2.2 #1).
  const apiRoomId =
    resolveNumericRoomId(contextApiRoomId, roomIdFromContext) ??
    resolveNumericRoomId(room?.id)
  const currentRoomId = apiRoomId ?? room?.id ?? roomIdFromContext
  const isHost = isHostFromContext || isRoomHost(room, user?.accountId)

  // Host policy: "Allow members to use Private AI Chat".
  const { data: roomStateData } = useGetRoomStateQuery(apiRoomId, {
    skip: !apiRoomId,
  })
  const allowMemberPrivateAi = (roomStateData?.data ?? roomStateData)?.settings
    ?.allowMemberPrivateAi

  // ── Mention Autocomplete State ──
  const [mentionState, setMentionState] = useState({
    isOpen: false,
    query: "",
    matchIndex: -1,
    selectedIndex: 0,
  })

  // Filter participants for mention matching (exclude local user & non-human agents)
  const availableMentionParticipants = React.useMemo(() => {
    if (!participants) return []
    return participants.filter((p) => {
      if (p.isLocal) return false
      return !isNonHumanParticipant(p)
    })
  }, [participants])

  const allMentionItem = React.useMemo(
    () => ({
      isAll: true,
      name: "All",
      identity: "all",
    }),
    [],
  )

  const filteredMentions = React.useMemo(() => {
    if (!mentionState.isOpen) return []
    const q = mentionState.query.toLowerCase().trim()

    const matchesAll =
      !q ||
      "all".includes(q) ||
      "tất cả".includes(q) ||
      "tat ca".includes(q) ||
      "everyone".includes(q)

    const list = availableMentionParticipants.filter((p) => {
      const meta = parseMetadata(p.metadata)
      const name = (
        p.name ||
        meta.fullName ||
        meta.username ||
        p.identity ||
        ""
      ).toLowerCase()
      const email = (meta.email || "").toLowerCase()
      return name.includes(q) || email.includes(q)
    })

    return matchesAll ? [allMentionItem, ...list] : list
  }, [
    mentionState.isOpen,
    mentionState.query,
    availableMentionParticipants,
    allMentionItem,
  ])

  const justSelectedMentionRef = useRef(false)

  const isOffsetInMentionSpan = (offset) => {
    const el = editableRef.current
    if (!el) return false
    const spans = el.querySelectorAll(
      '[data-mention], [contenteditable="false"]',
    )
    if (spans.length === 0) return false
    let currentPos = 0
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT)
    let node = walker.nextNode()
    while (node) {
      const len = node.textContent.length
      const isInsideSpan = Array.from(spans).some((span) => span.contains(node))
      if (isInsideSpan && offset >= currentPos && offset <= currentPos + len) {
        return true
      }
      currentPos += len
      node = walker.nextNode()
    }
    return false
  }

  // Detect @ mention trigger at current input position
  const updateMentionTrigger = (text, caretPos) => {
    if (justSelectedMentionRef.current) {
      justSelectedMentionRef.current = false
      setMentionState((prev) => ({ ...prev, isOpen: false }))
      return
    }

    if (!text || caretPos <= 0 || isAiInput) {
      setMentionState((prev) => ({ ...prev, isOpen: false }))
      return
    }

    const textBeforeCaret = text.slice(0, caretPos)
    const match = /(?:^|\s)@([a-zA-Z0-9_\-À-ỹ]*)$/.exec(textBeforeCaret)

    if (match) {
      const query = match[1]
      const matchIndex = caretPos - query.length - 1

      if (isOffsetInMentionSpan(matchIndex)) {
        setMentionState((prev) => ({ ...prev, isOpen: false }))
        return
      }

      setMentionState((prev) => ({
        isOpen: true,
        query,
        matchIndex,
        selectedIndex: prev.query === query ? prev.selectedIndex : 0,
      }))
    } else {
      setMentionState((prev) => ({ ...prev, isOpen: false }))
    }
  }

  // ── Contenteditable helpers ──
  /** Save current selection (called on blur so emoji picker doesn't lose caret) */
  const saveSelection = () => {
    const sel = window.getSelection()
    if (sel && sel.rangeCount > 0) {
      savedSelectionRef.current = sel.getRangeAt(0).cloneRange()
    }
  }

  /** Restore previously saved selection */
  const restoreSelection = () => {
    const sel = window.getSelection()
    if (sel && savedSelectionRef.current) {
      sel.removeAllRanges()
      sel.addRange(savedSelectionRef.current)
    }
  }

  /** Get plain text from the contenteditable div */
  const getPlainText = () =>
    editableRef.current?.innerText?.replace(/\n$/, "") || ""

  /** Get caret offset (character index) within the contenteditable's innerText */
  const getCaretOffset = () => {
    const el = editableRef.current
    if (!el) return 0
    const sel = window.getSelection()
    if (!sel || sel.rangeCount === 0) return 0
    try {
      const range = sel.getRangeAt(0)
      const treeWalker = document.createTreeWalker(
        el,
        NodeFilter.SHOW_TEXT,
        null,
        false,
      )
      let caretOffset = 0
      let currentNode = treeWalker.nextNode()

      while (currentNode) {
        if (currentNode === range.endContainer) {
          caretOffset += range.endOffset
          return caretOffset
        }
        caretOffset += currentNode.textContent.length
        currentNode = treeWalker.nextNode()
      }

      if (range.endContainer === el) {
        return range.endOffset
      }

      return caretOffset
    } catch {
      return el.innerText?.replace(/\n$/, "").length || 0
    }
  }

  const handleContentInput = () => {
    const newText = getPlainText()
    setMessage(newText)
    updateMentionTrigger(newText, getCaretOffset())
  }

  const handleSelectMention = (participant) => {
    if (!participant || mentionState.matchIndex < 0) return
    let displayName = "All"
    if (!participant.isAll) {
      const meta = parseMetadata(participant.metadata)
      displayName =
        participant.name ||
        meta.fullName ||
        meta.username ||
        participant.identity ||
        t.rooms?.videoCall?.participantList?.membersTab ||
        "Thành viên"
    }

    const el = editableRef.current
    if (!el) return

    const startChar = mentionState.matchIndex // position of the '@' character
    const endChar = getCaretOffset() // current caret (end of @query)

    // Build a Range covering exactly the "@query" text in the DOM
    const buildRange = (start, end) => {
      const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT)
      const r = document.createRange()
      let pos = 0
      let startSet = false
      let node = walker.nextNode()
      while (node) {
        const len = node.textContent.length
        if (!startSet && pos + len >= start) {
          r.setStart(node, start - pos)
          startSet = true
        }
        if (startSet && pos + len >= end) {
          r.setEnd(node, end - pos)
          break
        }
        pos += len
        node = walker.nextNode()
      }
      return r
    }

    // Delete the "@query" text
    const queryRange = buildRange(startChar, endChar)
    queryRange.deleteContents()

    // Create red mention span as atomic non-editable unit
    const span = document.createElement("span")
    span.textContent = `@${displayName}`
    span.contentEditable = "false"
    span.className =
      "text-cath-red-700 dark:text-red-400 font-bold inline mr-0.5"
    span.dataset.mention = displayName
    queryRange.insertNode(span)

    // Insert a trailing space after the span and move caret there
    const spaceNode = document.createTextNode(" ")
    span.after(spaceNode)
    const newRange = document.createRange()
    newRange.setStartAfter(spaceNode)
    newRange.collapse(true)
    const sel = window.getSelection()
    sel.removeAllRanges()
    sel.addRange(newRange)

    const newText = getPlainText()
    setMessage(newText)
    setIsMultiline(newText.includes("\n"))
    justSelectedMentionRef.current = true
    setMentionState({
      isOpen: false,
      query: "",
      matchIndex: -1,
      selectedIndex: 0,
    })
    el.focus()
  }

  // Legacy in-session policy store: kept only as a pre-load fallback until the
  // host-side toggle is fully server-authoritative.
  const [legacyMemberPrivateAiAllowed, setLegacyMemberPrivateAiAllowed] =
    React.useState(() =>
      getRoomSetting(currentRoomId, ROOM_SETTING_KEYS.MEMBER_PRIVATE_AI),
    )

  React.useEffect(() => {
    const applyLegacyPolicy = () => {
      const allowed = getRoomSetting(
        currentRoomId,
        ROOM_SETTING_KEYS.MEMBER_PRIVATE_AI,
      )
      setLegacyMemberPrivateAiAllowed(allowed)
      if (!isHost && !allowed) {
        setIsPrivateAi(false)
      }
    }
    applyLegacyPolicy()
    window.addEventListener(
      "catspeak_member_private_ai_allowed_changed",
      applyLegacyPolicy,
    )
    return () => {
      window.removeEventListener(
        "catspeak_member_private_ai_allowed_changed",
        applyLegacyPolicy,
      )
    }
  }, [isHost, currentRoomId])

  // Server-authoritative policy wins: members are fail-closed the moment the
  // host disables Private AI; hosts/creators always keep access.
  const isMemberPrivateAiAllowed = isHost
    ? true
    : allowMemberPrivateAi === false
      ? false
      : allowMemberPrivateAi === true
        ? true
        : legacyMemberPrivateAiAllowed !== false

  React.useEffect(() => {
    if (!isHost && allowMemberPrivateAi === false) {
      setIsPrivateAi(false)
    }
  }, [isHost, allowMemberPrivateAi])

  const currentInputText = (message || "").replace(/\u00a0/g, " ").trim()
  const hasContent = currentInputText.length > 0

  const handleSend = useCallback(async () => {
    const text = (message || editableRef.current?.innerText || "")
      .replace(/\u00a0/g, " ")
      .trim()
    if (sendingRef.current || !text) return

    sendingRef.current = true

    if (isAiInput) {
      if (isAiBlocked) {
        sendingRef.current = false
        return
      }

      if (!isHost && isPrivateAi && !isMemberPrivateAiAllowed) {
        toast.error(
          t.rooms?.videoCall?.general?.privateAiDisabledByHost ||
            "Host đã tắt quyền sử dụng AI Chat riêng tư đối với thành viên.",
        )
        sendingRef.current = false
        return
      }

      setMessage("")
      setIsMultiline(false)
      if (editableRef.current) editableRef.current.innerHTML = ""
      if (onCancelReply) onCancelReply()
      if (onAiMessageSent) onAiMessageSent()

      await sendAiMessage(text, { isPrivateAi, replyTarget })

      requestAnimationFrame(() => {
        sendingRef.current = false
      })
      return
    }

    // Normal chat message
    try {
      await onSendMessage(text)
    } catch (err) {
      console.error("Failed to send message:", err)
    }
    setMessage("")
    setIsMultiline(false)
    // Clear the contenteditable div
    if (editableRef.current) editableRef.current.innerHTML = ""

    requestAnimationFrame(() => {
      sendingRef.current = false
    })
  }, [
    message,
    onSendMessage,
    sendAiMessage,
    isAiBlocked,
    onAiMessageSent,
    onCancelReply,
    isAiInput,
    isPrivateAi,
    replyTarget,
    isHost,
    isMemberPrivateAiAllowed,
    t,
  ])

  const handleKeyDown = (e) => {
    if (e.nativeEvent?.isComposing || e.keyCode === 229) return

    if (mentionState.isOpen && filteredMentions.length > 0) {
      if (e.key === "ArrowDown") {
        e.preventDefault()
        setMentionState((prev) => ({
          ...prev,
          selectedIndex: (prev.selectedIndex + 1) % filteredMentions.length,
        }))
        return
      }
      if (e.key === "ArrowUp") {
        e.preventDefault()
        setMentionState((prev) => ({
          ...prev,
          selectedIndex:
            (prev.selectedIndex - 1 + filteredMentions.length) %
            filteredMentions.length,
        }))
        return
      }
      if (e.key === "Enter" || e.key === "Tab") {
        e.preventDefault()
        const selected = filteredMentions[mentionState.selectedIndex]
        if (selected) handleSelectMention(selected)
        return
      }
      if (e.key === "Escape") {
        e.preventDefault()
        setMentionState((prev) => ({ ...prev, isOpen: false }))
        return
      }
    }

    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault()
      if (hasContent && !isInputDisabled) {
        handleSend()
      }
    }
  }

  React.useEffect(() => {
    onTypingChange?.(hasContent)
  }, [hasContent, onTypingChange])

  // `t.rooms.languages` is keyed by the display name ("English", "Japanese", …),
  // not by ISO code — reading `t.rooms.languages.en` was always undefined and
  // leaked a hard-coded Vietnamese label into every locale.
  const LANGUAGE_LABEL_KEYS = {
    en: "English",
    zh: "Chinese",
    ja: "Japanese",
    vi: "Vietnamese",
  }
  const normalizeLanguageKey = (value) => {
    const lower = String(value || "")
      .trim()
      .toLowerCase()
    if (lower === "en" || lower === "english") return "en"
    if (lower === "zh" || lower === "chinese" || lower === "cn") return "zh"
    if (lower === "ja" || lower === "japanese") return "ja"
    if (lower === "vi" || lower === "vietnamese") return "vi"
    return null
  }
  const roomLanguageKey = normalizeLanguageKey(
    room?.languageType || room?.language,
  )
  const langDisplayName =
    (roomLanguageKey &&
      t.rooms?.languages?.[LANGUAGE_LABEL_KEYS[roomLanguageKey]]) ||
    LANGUAGE_LABEL_KEYS[roomLanguageKey] ||
    "English"

  const aiDynamicPlaceholder =
    t.rooms?.chatBox?.aiPlaceholderDynamic?.replace(
      "{language}",
      langDisplayName,
    ) || `Ask about ${langDisplayName}...`

  // Private AI chat goes over HTTP API (not LiveKit DataChannel), so a brief
  // LiveKit signal reconnect should not lock private AI queries. Room chat and
  // Public AI (which broadcasts via LiveKit data packets) require connection.
  const requiresLiveKitConnection = !isAiInput || !isPrivateAi

  const placeholderText =
    requiresLiveKitConnection && !isConnected
      ? t.rooms?.chatBox?.connectingPlaceholder || "Connecting..."
      : isAiInput
        ? isAiBlocked
          ? t.rooms?.chatBox?.aiGeneratingPlaceholder ||
            t.rooms?.chatBox?.aiTypingResponse ||
            "AI đang soạn câu trả lời..."
          : replyTarget?.from?.isSystem
            ? t.rooms?.chatBox?.replyToSystemPlaceholder || "Reply to system..."
            : aiDynamicPlaceholder
        : isChatRestricted === true
          ? t.rooms?.chatBox?.chatRestrictedPlaceholder ||
            "You are restricted from chatting"
          : t.rooms?.chatBox?.inputPlaceholder || "Type a message..."

  const isInputDisabled =
    (requiresLiveKitConnection && !isConnected) ||
    (isAiInput && isAiBlocked) ||
    (!isAiInput && isChatRestricted === true)
  const shouldReduceMotion = useReducedMotion()

  return (
    <div className="px-4 pt-0.5 pb-4 bg-white dark:bg-[#1A1A1A] flex flex-col gap-2 relative shrink-0">
      {/* Mention Autocomplete Popover */}
      {mentionState.isOpen && (
        <MentionPopover
          participants={filteredMentions}
          selectedIndex={mentionState.selectedIndex}
          onSelect={handleSelectMention}
        />
      )}

      {/* Replying banner */}
      <AnimatePresence initial={false}>
        {replyTarget && (
          <Motion.div
            key="reply-banner"
            variants={shouldReduceMotion ? undefined : accordionVariants}
            initial={shouldReduceMotion ? false : "initial"}
            animate="animate"
            exit={shouldReduceMotion ? undefined : "exit"}
            className="overflow-hidden"
          >
            <RepliedMessage
              senderName={replyTarget.from?.name || "Cat Speak"}
              content={replyTarget.message}
              onCancel={onCancelReply}
            />
          </Motion.div>
        )}
      </AnimatePresence>

      {/* Ticket 02: chat restriction reason — visible to the restricted user. */}
      {!isAiInput && isChatRestricted === true && (
        <div className="flex items-center gap-2 rounded-xl border border-amber-200 dark:border-amber-800/40 bg-amber-50 dark:bg-amber-950/40 px-3 py-2 text-xs font-medium text-amber-800 dark:text-amber-300">
          <MessageSquareOff size={14} className="shrink-0" />
          <span>
            {t.rooms?.chatBox?.chatRestrictedReason ||
              "Host đã hạn chế quyền gửi tin nhắn chat của bạn."}
          </span>
        </div>
      )}

      {/* Unified Input Box (Permanent 2-Row Composer Card) */}
      <div
        onClick={() => editableRef.current?.focus()}
        className={`w-full flex flex-col justify-between rounded-2xl border focus-within:border-cath-red-700 transition-colors cursor-text min-h-[92px] gap-2 ${
          isAiInput
            ? "border-border dark:border-[#3F3F3F] bg-gray-50/60 dark:bg-[#272727] shadow-2xs"
            : "border-border dark:border-[#3F3F3F] bg-gray-50/60 dark:bg-[#272727]"
        }`}
      >
        {/* Row 1: Full-Width Text Input Area */}
        <div className="w-full min-w-0 pt-4">
          <div
            ref={editableRef}
            contentEditable={!isInputDisabled}
            suppressContentEditableWarning
            onInput={handleContentInput}
            onKeyUp={handleContentInput}
            onCompositionEnd={handleContentInput}
            onKeyDown={handleKeyDown}
            onBlur={saveSelection}
            data-placeholder={placeholderText}
            className={`px-4 w-full text-base text-foreground dark:text-white focus:outline-none bg-transparent leading-normal ${
              isInputDisabled ? "opacity-50 cursor-not-allowed" : ""
            } empty:before:content-[attr(data-placeholder)] empty:before:text-[#606060] dark:empty:before:text-[#AAAAAA] empty:before:pointer-events-none`}
            style={{
              minHeight: "1.5rem",
              maxHeight: "120px",
              overflowY: "auto",
              whiteSpace: "pre-wrap",
              wordBreak: "break-word",
            }}
          />
        </div>

        {/* Row 2: Bottom Utility Toolbar */}
        <div
          className="flex items-center justify-between w-full px-1 pb-1"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Left Toolbar Items: AI Visibility Mode */}
          <div className="flex items-center shrink-0">
            {isAiInput && (
              <Popover
                placement="top-left"
                className="shrink-0"
                triggerClassName="inline-flex items-center justify-center"
                trigger={
                  <IconButton
                    variant="ghost"
                    aria-label={
                      isPrivateAi
                        ? t.rooms?.chatBox?.privateModeLabel || "Riêng tư"
                        : t.rooms?.chatBox?.publicModeLabel || "Công khai"
                    }
                    type="button"
                    disabled={isInputDisabled}
                    title={
                      isPrivateAi
                        ? t.rooms?.chatBox?.privateAiTooltip ||
                          "Riêng tư (Chỉ bạn nhìn thấy)"
                        : t.rooms?.chatBox?.publicAiTooltip ||
                          "Công khai (Cả phòng nhìn thấy)"
                    }
                    className="text-gray-500 hover:text-gray-800 dark:text-[#AAAAAA] dark:hover:text-white"
                  >
                    {isPrivateAi ? <Lock size={20} /> : <Globe size={20} />}
                  </IconButton>
                }
                content={(close) => (
                  <MenuList>
                    <MenuItem
                      icon={<Lock size={20} />}
                      label={t.rooms?.chatBox?.privateModeLabel || "Riêng tư"}
                      isSelected={isPrivateAi}
                      disabled={!isHost && !isMemberPrivateAiAllowed}
                      onClick={() => {
                        if (!isHost && !isMemberPrivateAiAllowed) {
                          toast.error(
                            t.rooms?.videoCall?.general
                              ?.privateAiDisabledByHost ||
                              "Host đã tắt quyền sử dụng AI Chat riêng tư đối với thành viên.",
                          )
                          return
                        }
                        setIsPrivateAi(true)
                        close?.()
                      }}
                    />
                    <MenuItem
                      icon={<Globe size={20} />}
                      label={t.rooms?.chatBox?.publicModeLabel || "Công khai"}
                      isSelected={!isPrivateAi}
                      onClick={() => {
                        setIsPrivateAi(false)
                        close?.()
                      }}
                    />
                  </MenuList>
                )}
              />
            )}
          </div>

          {/* Right Toolbar Items: Character Counter + Emoji + Send */}
          <div className="flex items-center gap-2 shrink-0 ml-auto">
            {message.length > 0 && (
              <span
                className={`text-xs select-none ${
                  message.length >= 500
                    ? "text-red-500 dark:text-red-400"
                    : message.length >= 400
                      ? "text-amber-600 dark:text-amber-400"
                      : "text-gray-400 dark:text-[#AAAAAA] opacity-75"
                }`}
                title={`${message.length} / 500 ${
                  t.rooms?.chatBox?.characters || "characters"
                }`}
              >
                {message.length}/500
              </span>
            )}

            {!isAiInput && (
              <Popover
                placement="top-right"
                className="shrink-0"
                triggerClassName="inline-flex items-center justify-center"
                trigger={
                  <IconButton
                    variant="ghost"
                    aria-label={t.rooms?.chatBox?.emoji || "Emoji"}
                    type="button"
                    disabled={isInputDisabled}
                    className="text-gray-500 hover:text-gray-800 dark:text-[#AAAAAA] dark:hover:text-white"
                  >
                    <Smile />
                  </IconButton>
                }
                content={() => (
                  <EmojiPickerWrapper
                    onSelect={(emoji) => {
                      addRecent(emoji)
                      const el = editableRef.current
                      if (!el) return
                      el.focus()
                      restoreSelection()
                      document.execCommand("insertText", false, emoji)
                      const newTxt = el.innerText?.replace(/\n$/, "") || ""
                      setMessage(newTxt)
                      saveSelection()
                    }}
                  />
                )}
              />
            )}

            <IconButton
              onClick={handleSend}
              onTouchEnd={(e) => {
                if (!isInputDisabled && hasContent) {
                  e.preventDefault()
                  handleSend()
                }
              }}
              disabled={isInputDisabled || !hasContent}
              variant={hasContent ? "primary" : "ghost"}
              aria-label={t.rooms?.chatBox?.sendMessage || "Send message"}
              title={t.rooms?.chatBox?.sendMessage || "Send message"}
              className={
                !hasContent
                  ? "text-gray-400 hover:text-gray-600 dark:text-[#AAAAAA] dark:hover:text-white"
                  : ""
              }
            >
              <Send className="-translate-x-[1px] translate-y-[1px]" />
            </IconButton>
          </div>
        </div>
      </div>
    </div>
  )
}

export default ChatInput

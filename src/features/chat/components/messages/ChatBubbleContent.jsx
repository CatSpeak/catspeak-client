import { Forward, UserRound } from "lucide-react"
import { useNavigate } from "react-router-dom"
import Avatar from "@/shared/components/ui/Avatar"
import RepliedMessage from "@/shared/components/ui/RepliedMessage"
import MediaAttachment from "./MediaAttachment"
import { FormattedText, findUrlsInText } from "@/shared/utils/linkUtils"
import YouTubeEmbed from "./YouTubeEmbed"
import LinkPreviewCard from "./LinkPreviewCard"
import { useLanguage } from "@/shared/context/LanguageContext"
import { getMessagePreview } from "../../utils/messagePreviewUtils"
import { getProfilePath } from "@/shared/utils/navigation"
import { getParticipantTheme } from "@/features/video-call/utils/participantTheme"
import PollMessageCard from "./PollMessageCard"
import ReminderMessageCard from "./ReminderMessageCard"

const isEmojiOnly = (text) => {
  if (!text || typeof text !== "string") return false
  const clean = text.trim()
  if (!clean) return false
  try {
    const withoutEmojis = clean
      .replace(/\s+/g, "")
      .replace(/[\uFE00-\uFE0F\u200D]/gu, "")
      .replace(/\p{Emoji_Modifier}/gu, "")
      .replace(/\p{Extended_Pictographic}/gu, "")
      .replace(/\p{Emoji_Presentation}/gu, "")
    return withoutEmojis.length === 0
  } catch {
    return false
  }
}

const splitEmojis = (str) => {
  if (!str) return []
  const clean = str.trim().replace(/\s+/g, "")
  if (typeof Intl !== "undefined" && Intl.Segmenter) {
    const segmenter = new Intl.Segmenter(undefined, { granularity: "grapheme" })
    return Array.from(segmenter.segment(clean), (s) => s.segment)
  }
  return Array.from(clean)
}

/**
 * ChatBubbleContent — renders message content payload (quotes, recalled state, media, link previews, text, forwarded header, inline editor).
 */
const ChatBubbleContent = ({
  message,
  isOwn,
  currentUserName = "",
  isEditing = false,
  editValue = "",
  onEditChange,
  onSaveEdit,
  onCancelEdit,
  isSavingEdit = false,
  knownNames = [],
  onJumpToMessage,
}) => {
  const { t } = useLanguage()
  const navigate = useNavigate()

  const isRecalled =
    message?.isRecalled ||
    message?.messageType === "Recalled" ||
    message?.content === "[Message Recalled]" ||
    message?.messageContent === "Tin nhắn đã bị thu hồi"

  const parentMsg = message?.parentMessage || message?.replyToMessage
  const rawParentSenderName =
    parentMsg?.sender?.username ||
    parentMsg?.sender?.name ||
    parentMsg?.senderName ||
    message?.parentSenderName ||
    ""
  const isParentOwn =
    Boolean(currentUserName) &&
    (rawParentSenderName === currentUserName ||
      String(parentMsg?.senderId) === String(message?.currentUserId))
  const parentSenderName = isParentOwn
    ? t?.chat?.you || "You"
    : rawParentSenderName || t?.chat?.someone || "Someone"

  const parentContent =
    getMessagePreview(parentMsg, t) ||
    message?.parentMessageContent ||
    t?.chat?.message ||
    "Message"

  const parentMsgId =
    parentMsg?.id ||
    parentMsg?.messageId ||
    message?.parentMessageId ||
    message?.parentMessage?.id

  const mediaUrl =
    message?.mediaUrl || message?.fileUrl || message?.attachmentUrl
  const textContent = message?.content || message?.messageContent || ""

  const isEmoji = !isRecalled && isEmojiOnly(textContent)
  const hasMedia = !isRecalled && Boolean(mediaUrl)
  const urlDetailsList =
    !isRecalled && textContent ? findUrlsInText(textContent) : []
  const hasLinkPreview = !isRecalled && !hasMedia && urlDetailsList.length > 0
  const hasReply = !isRecalled && Boolean(parentMsg || message?.parentMessageId)
  const hasForward = !isRecalled && Boolean(message?.forwardedFromSenderName)
  const hasHeader = hasReply || hasForward

  const msgTypeLower = String(message?.messageType || "").toLowerCase()
  let parsedContact = null
  if (
    !isRecalled &&
    (msgTypeLower === "contact" ||
      msgTypeLower === "8" ||
      (typeof textContent === "string" &&
        textContent.trim().startsWith("{") &&
        textContent.includes('"type":"contact"')))
  ) {
    try {
      const candidate = JSON.parse(textContent)
      if (candidate && (candidate.accountId || candidate.username)) {
        parsedContact = candidate
      }
    } catch {
      parsedContact = null
    }
  }
  const isContactCard = Boolean(parsedContact)

  let parsedPoll = null
  if (
    !isRecalled &&
    (msgTypeLower === "poll" ||
      msgTypeLower === "9" ||
      (typeof textContent === "string" &&
        textContent.trim().startsWith("{") &&
        textContent.includes('"type":"poll"')))
  ) {
    try {
      const candidate = JSON.parse(textContent)
      if (candidate && candidate.question && Array.isArray(candidate.options)) {
        parsedPoll = candidate
      }
    } catch {
      parsedPoll = null
    }
  }

  let parsedReminder = null
  if (
    !isRecalled &&
    (msgTypeLower === "reminder" ||
      msgTypeLower === "10" ||
      (typeof textContent === "string" &&
        textContent.trim().startsWith("{") &&
        textContent.includes('"type":"reminder"')))
  ) {
    try {
      const candidate = JSON.parse(textContent)
      if (candidate && candidate.title && candidate.remindAtUtc) {
        parsedReminder = candidate
      }
    } catch {
      parsedReminder = null
    }
  }

  const isPollCard = Boolean(parsedPoll)
  const isReminderCard = Boolean(parsedReminder)
  const isAudio =
    Boolean(mediaUrl) &&
    (["audio", "voice", "4"].includes(msgTypeLower) ||
      message?.audioDuration != null ||
      Boolean(mediaUrl.match(/\.(weba|mp3|wav|m4a|aac|oga|opus)(\?.*)?$/i)) ||
      (Boolean(mediaUrl.match(/\.webm(\?.*)?$/i)) &&
        (msgTypeLower === "audio" || !mediaUrl.match(/video/i))))

  const isBubbleCard =
    !isRecalled &&
    !isEmoji &&
    ((!hasMedia && !hasLinkPreview) || hasHeader || isAudio)

  const bubbleClasses = isEmoji
    ? "bg-transparent text-4xl min-h-0 min-w-0"
    : isRecalled
      ? `rounded-2xl border border-border dark:border-[#3F3F3F] px-3 py-2 text-base select-none inline-flex items-center gap-1 ${
          isOwn
            ? "bg-neutral-100/90 dark:bg-[#272727] text-neutral-500 dark:text-[#AAAAAA]"
            : "bg-primaryBg dark:bg-[#272727] text-neutral-500 dark:text-[#AAAAAA]"
        }`
      : isPollCard || isReminderCard
        ? "rounded-2xl border border-gray-200 dark:border-[#3F3F3F] bg-white dark:bg-[#242424] text-gray-900 dark:text-white px-4 py-3.5 shadow-xs block w-full"
        : isBubbleCard
        ? `text-base ${
            isOwn
              ? "rounded-2xl bg-[#990011] dark:bg-cath-red-700 text-white"
              : "rounded-2xl bg-primaryBg dark:bg-[#272727] text-neutral-900 dark:text-white"
          } ${
            hasMedia || hasLinkPreview
              ? isAudio
                ? "p-0 overflow-hidden inline-flex flex-col w-fit max-w-[340px]"
                : "p-0 overflow-hidden flex flex-col w-full max-w-[360px]"
              : "px-3 py-2 min-h-[40px] min-w-[60px] inline-block max-w-full"
          }`
        : `bg-transparent p-0 min-h-0 min-w-0 flex flex-col ${
            isOwn ? "items-end" : "items-start"
          } w-full max-w-[360px]`

  return (
    <div className={bubbleClasses}>
      {/* Quoted Replied Message (if any) */}
      {hasReply && (
        <div className={hasMedia || hasLinkPreview ? "px-3 pt-3" : ""}>
          <RepliedMessage
            senderName={parentSenderName}
            content={parentContent}
            isOwn={isOwn}
            standalone={false}
            onClick={
              parentMsgId && onJumpToMessage
                ? () => onJumpToMessage(parentMsgId)
                : undefined
            }
          />
        </div>
      )}

      {/* Forwarded Header */}
      {hasForward && (
        <div
          className={`flex items-center gap-1 text-xs select-none font-medium ${
            hasMedia || hasLinkPreview ? "px-4 pt-3" : "mb-1"
          } ${isOwn ? "text-white" : "text-secondary dark:text-[#AAAAAA]"}`}
        >
          <Forward size={14} className="shrink-0" />
          <span>
            {t?.chat?.forwardedFrom || "Forwarded from"}{" "}
            <strong className="font-semibold text-inherit">
              {message.forwardedFromSenderName}
            </strong>
          </span>
        </div>
      )}

      {/* Recalled State */}
      {isRecalled ? (
        <div className="flex items-center">
          <span className="italic select-none">
            {t?.chat?.recalledMessage || "Tin nhắn đã bị thu hồi"}
          </span>
        </div>
      ) : isEditing ? (
        /* Inline Edit Mode */
        <div
          className="flex flex-col gap-2 min-w-[220px] max-w-full text-left"
          onClick={(e) => e.stopPropagation()}
        >
          <textarea
            value={editValue}
            onChange={(e) => onEditChange?.(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault()
                onSaveEdit?.()
              } else if (e.key === "Escape") {
                e.preventDefault()
                onCancelEdit?.()
              }
            }}
            rows={2}
            autoFocus
            className="w-full bg-white dark:bg-[#1A1A1A] text-neutral-900 dark:text-white text-sm p-2 rounded-lg border border-primary/50 dark:border-[#3F3F3F] focus:border-primary focus:outline-hidden resize-none shadow-xs"
          />
          <div className="flex items-center justify-end gap-1.5 select-none">
            <button
              type="button"
              onClick={onCancelEdit}
              disabled={isSavingEdit}
              className="px-2 py-1 text-xs rounded-md bg-neutral-200/80 hover:bg-neutral-300/80 dark:bg-[#272727] dark:hover:bg-[#3D3D3D] text-neutral-800 dark:text-neutral-200 transition-colors"
            >
              {t?.chat?.cancel || "Cancel"} (Esc)
            </button>
            <button
              type="button"
              onClick={onSaveEdit}
              disabled={isSavingEdit || !editValue?.trim()}
              className="px-2.5 py-1 text-xs font-semibold rounded-md bg-primary text-white hover:bg-primary/90 transition-colors disabled:opacity-50"
            >
              {isSavingEdit
                ? t?.chat?.saving || "Saving..."
                : t?.chat?.save || "Save"}{" "}
              (Enter)
            </button>
          </div>
        </div>
      ) : isContactCard ? (
        <div
          onClick={(e) => e.stopPropagation()}
          className={`flex flex-col gap-2.5 min-w-[220px] max-w-[280px] text-left py-1 ${
            isOwn ? "text-white" : "text-gray-900 dark:text-white"
          }`}
        >
          <div className="flex items-center gap-3">
            <Avatar
              size={44}
              name={parsedContact.nickname || parsedContact.username || "User"}
              src={parsedContact.avatarImageUrl}
              accountId={parsedContact.accountId}
              className={
                getParticipantTheme(
                  parsedContact.accountId || parsedContact.username || "",
                ).avatarClass
              }
            />
            <div className="min-w-0 flex-1">
              <p className="font-semibold text-sm truncate">
                {parsedContact.nickname || parsedContact.username}
              </p>
              <p
                className={`text-xs flex items-center gap-1 ${
                  isOwn
                    ? "text-white/80"
                    : "text-secondary dark:text-[#AAAAAA]"
                }`}
              >
                <UserRound size={12} className="shrink-0" />
                <span className="truncate">
                  {t?.chat?.contactCardLabel || "Danh thiếp liên hệ"}
                </span>
              </p>
            </div>
          </div>
          {parsedContact.accountId && (
            <button
              type="button"
              onClick={() => navigate(getProfilePath(parsedContact.accountId))}
              className={`w-full rounded-lg py-1.5 px-3 text-xs font-semibold transition-colors cursor-pointer ${
                isOwn
                  ? "bg-white/15 hover:bg-white/25 text-white"
                  : "bg-[#990011]/10 hover:bg-[#990011]/15 dark:bg-white/10 dark:hover:bg-white/20 text-[#990011] dark:text-white"
              }`}
            >
              {t?.chat?.userPanel?.viewProfile || "Xem trang cá nhân"}
            </button>
          )}
        </div>
      ) : isPollCard ? (
        <PollMessageCard
          poll={parsedPoll}
          conversationId={message?.conversationId}
          messageId={message?.id || message?.messageId}
          currentUserId={message?.currentUserId}
          isOwn={isOwn}
        />
      ) : isReminderCard ? (
        <ReminderMessageCard
          reminder={parsedReminder}
          conversationId={message?.conversationId}
          messageId={message?.id || message?.messageId}
          currentUserId={message?.currentUserId}
          isOwn={isOwn}
        />
      ) : hasMedia ? (
        <div
          className={`flex flex-col w-full max-w-[360px] ${isOwn ? "items-end" : "items-start"}`}
        >
          <MediaAttachment
            mediaUrl={mediaUrl}
            messageType={message?.messageType}
            fileName={message?.fileName}
            fileSize={message?.fileSize}
            message={message}
            isOwn={isOwn}
            hasCaption={Boolean(textContent)}
            hasHeader={hasHeader}
          />
          {textContent && (
            <div
              className={`w-full ${
                isOwn ? "bg-[#990011] dark:bg-cath-red-700 text-white" : "bg-primaryBg dark:bg-[#272727] text-gray-900 dark:text-white"
              } px-3 py-2 text-base rounded-b-2xl rounded-t-none text-left`}
            >
              <FormattedText
                text={textContent}
                isOwn={isOwn}
                currentUserName={currentUserName}
                knownNames={knownNames}
                className="whitespace-pre-wrap break-words m-0 inline-block"
              />
              {message?.isEdited && (
                <span
                  className={`text-[10px] ml-1.5 select-none opacity-75 ${
                    isOwn ? "text-white/80" : "text-neutral-500 dark:text-[#AAAAAA]"
                  }`}
                  title={
                    message?.lastEdited
                      ? new Date(message.lastEdited).toLocaleString()
                      : ""
                  }
                >
                  ({t?.chat?.edited || "edited"})
                </span>
              )}
            </div>
          )}
        </div>
      ) : hasLinkPreview ? (
        <div
          className={`flex flex-col w-full max-w-[360px] ${isOwn ? "items-end" : "items-start"}`}
        >
          {urlDetailsList.map((urlDetails, idx) => {
            if (urlDetails.type === "youtube") {
              return (
                <YouTubeEmbed
                  key={idx}
                  videoId={urlDetails.youtube.videoId}
                  timestamp={urlDetails.youtube.timestamp}
                  originalUrl={urlDetails.originalUrl}
                  isOwn={isOwn}
                  hasCaption={Boolean(textContent)}
                />
              )
            }
            return (
              <LinkPreviewCard
                key={idx}
                urlDetails={urlDetails}
                isOwn={isOwn}
                hasCaption={Boolean(textContent)}
              />
            )
          })}
          {textContent && (
            <div
              className={`w-full ${
                isOwn
                  ? "bg-[#990011] dark:bg-cath-red-700 text-white"
                  : "bg-primaryBg dark:bg-[#272727] text-gray-900 dark:text-white shadow-xs"
              } px-3 py-2 text-base rounded-b-2xl rounded-t-none text-left`}
            >
              <FormattedText
                text={textContent}
                isOwn={isOwn}
                currentUserName={currentUserName}
                knownNames={knownNames}
                className="whitespace-pre-wrap break-words m-0 inline-block"
              />
              {message?.isEdited && (
                <span
                  className={`text-[10px] ml-1.5 select-none opacity-75 ${
                    isOwn ? "text-white/80" : "text-neutral-500 dark:text-[#AAAAAA]"
                  }`}
                  title={
                    message?.lastEdited
                      ? new Date(message.lastEdited).toLocaleString()
                      : ""
                  }
                >
                  ({t?.chat?.edited || "edited"})
                </span>
              )}
            </div>
          )}
        </div>
      ) : isEmoji ? (
        <span className="inline-flex flex-wrap items-center -space-x-2 md:-space-x-2.5 text-3xl md:text-4xl leading-none select-text">
          {splitEmojis(textContent).map((emoji, idx) => (
            <span key={idx} className="inline-block">
              {emoji}
            </span>
          ))}
        </span>
      ) : (
        /* Text only message */
        textContent && (
          <div className="inline-block max-w-full">
            <FormattedText
              text={textContent}
              isOwn={isOwn}
              currentUserName={currentUserName}
              knownNames={knownNames}
              className="whitespace-pre-wrap break-words m-0 inline-block max-w-full"
            />
            {message?.isEdited && (
              <span
                className={`text-[10px] ml-1.5 select-none opacity-75 ${
                  isOwn ? "text-white/80" : "text-neutral-500 dark:text-[#AAAAAA]"
                }`}
                title={
                  message?.lastEdited
                    ? new Date(message.lastEdited).toLocaleString()
                    : ""
                }
              >
                ({t?.chat?.edited || "edited"})
              </span>
            )}
          </div>
        )
      )}
    </div>
  )
}

export default ChatBubbleContent

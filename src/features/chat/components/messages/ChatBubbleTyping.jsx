import Avatar from "@/shared/components/ui/Avatar"
import { getParticipantTheme } from "@/features/video-call/utils/participantTheme"
import { useLanguage } from "@/shared/context/LanguageContext"

/**
 * TypingIndicatorBar — compact, fixed-position typing indicator bar pinned directly
 * above ChatInput so multiple group typists never stack giant bubbles or shift scroll.
 */
export const TypingIndicatorBar = ({ typingUsers = [], conversation }) => {
  const { t } = useLanguage()
  if (!Array.isArray(typingUsers) || typingUsers.length === 0) return null

  const resolvedTypers = typingUsers.map((u) => {
    const participant = conversation?.participants?.find(
      (p) => Number(p.accountId || p.id) === Number(u.userId),
    )
    const avatar =
      participant?.avatarImageUrl ||
      participant?.avatar ||
      (conversation?.friend?.accountId === u.userId
        ? conversation.friend.avatarImageUrl
        : null)
    const name =
      u.username ||
      participant?.username ||
      participant?.name ||
      conversation?.friend?.username ||
      t?.chat?.someone ||
      "Someone"
    return {
      userId: u.userId,
      name,
      avatar,
    }
  })

  let label = ""
  if (resolvedTypers.length === 1) {
    label = (t?.chat?.typingSingle || "{{name}} đang soạn tin...").replace(
      "{{name}}",
      resolvedTypers[0].name,
    )
  } else if (resolvedTypers.length === 2) {
    label = (
      t?.chat?.typingTwo || "{{name1}} và {{name2}} đang soạn tin..."
    )
      .replace("{{name1}}", resolvedTypers[0].name)
      .replace("{{name2}}", resolvedTypers[1].name)
  } else {
    const othersCount = resolvedTypers.length - 2
    label = (
      t?.chat?.typingMany ||
      "{{name1}}, {{name2}} và {{count}} người khác đang soạn tin..."
    )
      .replace("{{name1}}", resolvedTypers[0].name)
      .replace("{{name2}}", resolvedTypers[1].name)
      .replace("{{count}}", String(othersCount))
  }

  return (
    <div
      role="status"
      aria-live="polite"
      className="px-4 pt-1 pb-0.5 flex items-center gap-2 text-xs text-[#606060] dark:text-[#AAAAAA] shrink-0 select-none"
    >
      <div className="flex items-center -space-x-1.5 shrink-0">
        {resolvedTypers.slice(0, 3).map((typer) => (
          <div
            key={typer.userId || typer.name}
            className="rounded-full ring-2 ring-white dark:ring-[#1A1A1A]"
          >
            <Avatar
              size={20}
              name={typer.name}
              src={typer.avatar}
              clickable={false}
              className={
                getParticipantTheme(typer.userId || typer.name || "")
                  .avatarClass
              }
            />
          </div>
        ))}
      </div>

      <span className="inline-flex items-center gap-0.5 shrink-0">
        <span className="w-1.5 h-1.5 bg-[#990011] dark:bg-red-400 rounded-full animate-bounce [animation-delay:-0.3s]" />
        <span className="w-1.5 h-1.5 bg-[#990011] dark:bg-red-400 rounded-full animate-bounce [animation-delay:-0.15s]" />
        <span className="w-1.5 h-1.5 bg-[#990011] dark:bg-red-400 rounded-full animate-bounce" />
      </span>

      <span className="truncate font-medium">{label}</span>
    </div>
  )
}

/**
 * ChatBubbleTyping — legacy bubble-style typing indicator retained for compatibility.
 */
const ChatBubbleTyping = ({ sender }) => {
  const avatarSrc = sender?.avatar || sender?.avatarImageUrl
  const name = sender?.username || sender?.name || "Someone"

  return (
    <div className="mt-3 flex flex-col gap-1 items-start">
      <div className="flex items-baseline gap-1 text-sm pl-[48px]">
        <span className="font-semibold">{name}</span>
      </div>
      <div className="flex items-end gap-2 w-full justify-start">
        <div className="w-10 shrink-0">
          <Avatar
            size={40}
            name={name}
            src={avatarSrc}
            className={
              getParticipantTheme(sender?.id || sender?.accountId || name)
                .avatarClass
            }
          />
        </div>
        <div className="rounded-2xl bg-primaryBg dark:bg-zinc-800 px-3 py-2 min-h-[40px] flex items-center gap-1 shadow-xs">
          <span className="w-[6px] h-[6px] bg-[#606060] rounded-full animate-bounce [animation-delay:-0.3s]" />
          <span className="w-[6px] h-[6px] bg-[#606060] rounded-full animate-bounce [animation-delay:-0.15s]" />
          <span className="w-[6px] h-[6px] bg-[#606060] rounded-full animate-bounce" />
        </div>
      </div>
    </div>
  )
}

export default ChatBubbleTyping

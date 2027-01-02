import { memo } from "react"
import { AlarmClock } from "lucide-react"
import { useLanguage } from "@/shared/context/LanguageContext"

const REMINDER_PREFIX = "Đã đến giờ nhắc hẹn:"

const parseReminderDueAlert = (text) => {
  if (text.startsWith("{")) {
    try {
      const parsed = JSON.parse(text)
      if (
        parsed?.type === "reminderdue" ||
        parsed?.type === "reminder_due" ||
        (parsed?.reminderId != null && parsed?.title)
      ) {
        return {
          title: String(parsed.title || "").trim(),
          note: parsed.note ? String(parsed.note).trim() : "",
        }
      }
    } catch {
      // Not JSON; fall through to legacy prefix check
    }
  }

  if (text.startsWith(REMINDER_PREFIX)) {
    const body = text.slice(REMINDER_PREFIX.length).trim()
    const [titlePart, notePart] = body.split(" — ")
    return {
      title: (titlePart || body).trim(),
      note: notePart ? notePart.trim() : "",
    }
  }

  return null
}

/**
 * SystemMessage — centered notification text for system events,
 * or a prominent Zalo-style alert card when a scheduled reminder fires.
 */
const SystemMessage = memo(({ content }) => {
  const { t } = useLanguage()
  const text = String(content || "").trim()
  const dueAlert = parseReminderDueAlert(text)

  if (dueAlert) {
    const label = t?.chat?.reminder?.dueCardPrefix || "Nhắc hẹn"

    return (
      <div className="flex justify-center py-2 px-2 w-full">
        <div className="w-full sm:w-[80%] max-w-[520px] rounded-2xl border border-amber-200/80 dark:border-amber-500/30 bg-white dark:bg-[#242424] px-5 py-4 text-center shadow-xs space-y-1.5">
          <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-full bg-amber-50 dark:bg-amber-500/15 text-[#990011] dark:text-amber-300">
            <AlarmClock size={20} />
          </div>
          <p className="text-sm font-bold text-gray-900 dark:text-white break-words">
            {dueAlert.title ? `${label}: ${dueAlert.title}` : label}
          </p>
          {dueAlert.note && (
            <p className="text-xs text-gray-500 dark:text-neutral-300 break-words">
              {dueAlert.note}
            </p>
          )}
        </div>
      </div>
    )
  }

  return (
    <div className="flex justify-center items-center h-8">
      <span className="text-[#606060] dark:text-[#AAAAAA] text-xs text-center break-words">
        {content}
      </span>
    </div>
  )
})

SystemMessage.displayName = "SystemMessage"

export default SystemMessage

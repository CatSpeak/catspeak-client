import React, { useEffect, useMemo, useState } from "react"
import { Ban, Clock, Pencil } from "lucide-react"
import toast from "react-hot-toast"
import { useCancelReminderMutation } from "@/store/api/social/conversationsApi"
import { useLanguage } from "@/shared/context/LanguageContext"
import CreateReminderModal from "../modals/CreateReminderModal"

const resolveLocaleTag = (lang) => {
  const code = String(lang || "vi").toLowerCase()
  if (code.startsWith("en")) return "en-US"
  if (code.startsWith("zh")) return "zh-CN"
  if (code.startsWith("ja")) return "ja-JP"
  return "vi-VN"
}

const formatCalendarParts = (isoString, language, atWord = "lúc") => {
  if (!isoString) return null
  const d = new Date(isoString)
  if (Number.isNaN(d.getTime())) return null

  const locale = resolveLocaleTag(language)
  const weekday = d.toLocaleDateString(locale, {
    weekday: locale === "vi-VN" ? "long" : "short",
  })
  const day = String(d.getDate()).padStart(2, "0")
  const monthLabel = d
    .toLocaleDateString(locale, { month: locale === "vi-VN" ? "long" : "short" })
    .toUpperCase()
  const timeStr = d.toLocaleTimeString(locale, {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  })
  const dateLong = d.toLocaleDateString(locale, {
    weekday: "long",
    day: "numeric",
    month: "long",
  })
  const sep = atWord && atWord.trim() ? ` ${atWord.trim()} ` : " "
  const fullLabel = `${dateLong}${sep}${timeStr}`

  return {
    weekdayUpper: weekday.toUpperCase(),
    day,
    monthLabel,
    fullLabel,
  }
}

/**
 * ReminderMessageCard — Prominent Zalo-style calendar tile card for reminders.
 */
const ReminderMessageCard = ({
  reminder,
  conversationId,
  messageId,
  currentUserId,
  isOwn = false,
}) => {
  const { t, language } = useLanguage()
  const [isEditOpen, setIsEditOpen] = useState(false)
  const [cancelReminder, { isLoading: isCancelling }] =
    useCancelReminderMutation()

  const isCancelled = Boolean(reminder?.isCancelled)
  const myId = Number(currentUserId)
  const isCreator =
    isOwn ||
    (Number.isFinite(myId) && myId > 0 && Number(reminder?.createdById) === myId)

  const remindAtUtc = reminder?.remindAtUtc
  const atWord = t?.chat?.reminder?.atTime ?? "lúc"
  const cal = useMemo(
    () => formatCalendarParts(remindAtUtc, language, atWord),
    [remindAtUtc, language, atWord],
  )

  const [nowTs, setNowTs] = useState(() => Date.now())
  useEffect(() => {
    const id = setInterval(() => setNowTs(Date.now()), 60_000)
    return () => clearInterval(id)
  }, [])

  const statusMeta = useMemo(() => {
    if (isCancelled) {
      return {
        label: t?.chat?.reminder?.cancelled || "Đã hủy",
        tone: "bg-gray-200 dark:bg-white/10 text-gray-500 dark:text-neutral-400",
      }
    }
    const target = remindAtUtc ? new Date(remindAtUtc) : null
    if (target && !Number.isNaN(target.getTime()) && target.getTime() <= nowTs) {
      return {
        label: t?.chat?.reminder?.due || "Đã đến giờ",
        tone: "bg-amber-100 text-amber-700 dark:bg-amber-500/20 dark:text-amber-300",
      }
    }
    return {
      label: t?.chat?.reminder?.upcoming || "Sắp tới",
      tone: "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300",
    }
  }, [isCancelled, nowTs, remindAtUtc, t])

  const handleCancel = async () => {
    if (isCancelled || isCancelling || !conversationId || !messageId) return
    try {
      await cancelReminder({ conversationId, messageId }).unwrap()
      toast.success(t?.chat?.reminder?.cancelledSuccess || "Đã hủy nhắc hẹn")
    } catch (err) {
      console.error("Failed to cancel reminder:", err)
      toast.error(
        err?.data?.message ||
          t?.chat?.reminder?.cancelFailed ||
          "Không thể hủy nhắc hẹn",
      )
    }
  }

  const creatorLabel = isOwn
    ? t?.chat?.you || "Bạn"
    : reminder?.createdByName || t?.chat?.someone || "Ai đó"

  return (
    <div
      className={`w-full space-y-2.5 text-left ${
        isCancelled ? "opacity-70" : ""
      }`}
      onClick={(e) => e.stopPropagation()}
    >
      {/* Header */}
      <div className="flex items-center justify-between gap-2 pb-2 border-b border-gray-200 dark:border-[#3F3F3F]">
        <span className="truncate text-xs text-gray-500 dark:text-neutral-300">
          <strong className="font-semibold text-gray-800 dark:text-white">
            {creatorLabel}
          </strong>{" "}
          {t?.chat?.reminder?.createdLabel || "tạo nhắc hẹn"}
        </span>
        <span className={`shrink-0 px-1.5 py-0.5 rounded text-[10px] font-semibold ${statusMeta.tone}`}>
          {statusMeta.label}
        </span>
      </div>

      {/* Calendar Tile + Info */}
      <div className="flex items-start gap-3">
        <div className="w-[64px] shrink-0 overflow-hidden rounded-xl border border-gray-200 dark:border-[#3F3F3F] bg-gray-50 dark:bg-[#1B1B1B] text-center shadow-xs">
          <div className="bg-[#990011] px-1 py-0.5 text-[9px] font-bold tracking-wide text-white truncate">
            {cal?.weekdayUpper || "LỊCH"}
          </div>
          <div className="pt-1 text-2xl font-bold leading-tight text-gray-900 dark:text-white tabular-nums">
            {cal?.day || "--"}
          </div>
          <div className="pb-1 text-[9px] font-semibold text-gray-500 dark:text-neutral-400">
            {cal?.monthLabel || ""}
          </div>
        </div>

        <div className="min-w-0 flex-1 space-y-1">
          <p
            className={`text-[15px] font-bold leading-snug break-words text-gray-900 dark:text-white ${
              isCancelled ? "line-through" : ""
            }`}
          >
            {reminder?.title}
          </p>
          {cal?.fullLabel && (
            <p className="inline-flex items-center gap-1.5 text-xs text-gray-600 dark:text-neutral-300">
              <Clock size={12} className="shrink-0 opacity-80" />
              <span className="break-words">{cal.fullLabel}</span>
            </p>
          )}
          {reminder?.note && (
            <p className="text-xs text-gray-500 dark:text-neutral-400 break-words">
              {reminder.note}
            </p>
          )}
        </div>
      </div>

      {/* Actions */}
      {!isCancelled && isCreator && (
        <div className="flex items-center gap-2 pt-1">
          <button
            type="button"
            onClick={() => setIsEditOpen(true)}
            className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg border border-gray-200 dark:border-[#3F3F3F] py-1.5 text-xs font-semibold text-gray-800 dark:text-neutral-100 hover:bg-gray-50 dark:hover:bg-[#303030] transition-colors cursor-pointer"
          >
            <Pencil size={12} />
            {t?.chat?.reminder?.editAction || "Sửa"}
          </button>
          <button
            type="button"
            disabled={isCancelling}
            onClick={handleCancel}
            className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#990011]/40 dark:border-red-400/40 py-1.5 text-xs font-semibold text-[#990011] dark:text-red-400 hover:bg-[#990011]/5 dark:hover:bg-red-500/10 transition-colors cursor-pointer disabled:opacity-50"
          >
            <Ban size={12} />
            {t?.chat?.reminder?.cancelAction || "Hủy"}
          </button>
        </div>
      )}

      {isEditOpen && (
        <CreateReminderModal
          open={isEditOpen}
          onClose={() => setIsEditOpen(false)}
          conversationId={conversationId}
          mode="edit"
          messageId={messageId}
          initialReminder={reminder}
        />
      )}
    </div>
  )
}

export default ReminderMessageCard

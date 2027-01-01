import React, { useState } from "react"
import { createPortal } from "react-dom"
import { AlarmClock, X } from "lucide-react"
import toast from "react-hot-toast"
import { PillButton } from "@/shared/components/ui/buttons"
import {
  useCreateReminderMutation,
  useUpdateReminderMutation,
} from "@/store/api/social/conversationsApi"
import { useLanguage } from "@/shared/context/LanguageContext"

const toLocalDateTimeInput = (date) => {
  const pad = (n) => String(n).padStart(2, "0")
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`
}

const getDefaultReminderInput = (initialReminder) => {
  if (initialReminder?.remindAtUtc) {
    const parsed = new Date(initialReminder.remindAtUtc)
    if (!Number.isNaN(parsed.getTime())) {
      return toLocalDateTimeInput(parsed)
    }
  }
  const d = new Date(Date.now() + 60 * 60 * 1000)
  d.setSeconds(0, 0)
  return toLocalDateTimeInput(d)
}

const CreateReminderModal = ({
  open,
  onClose,
  onSuccess,
  conversationId,
  mode = "create",
  messageId = null,
  initialReminder = null,
}) => {
  const { t } = useLanguage()
  const isEdit = mode === "edit" && Boolean(messageId)

  const [title, setTitle] = useState(initialReminder?.title || "")
  const [note, setNote] = useState(initialReminder?.note || "")
  const [dateTimeLocal, setDateTimeLocal] = useState(() =>
    getDefaultReminderInput(initialReminder),
  )
  const [prevOpen, setPrevOpen] = useState(open)

  if (open && !prevOpen) {
    setPrevOpen(true)
    setTitle(initialReminder?.title || "")
    setNote(initialReminder?.note || "")
    setDateTimeLocal(getDefaultReminderInput(initialReminder))
  } else if (!open && prevOpen) {
    setPrevOpen(false)
  }

  const [createReminder, { isLoading: isCreating }] =
    useCreateReminderMutation()
  const [updateReminder, { isLoading: isUpdating }] =
    useUpdateReminderMutation()
  const isLoading = isCreating || isUpdating

  if (!open) return null

  const resetAndClose = () => {
    if (!isEdit) {
      setTitle("")
      setNote("")
      setDateTimeLocal(getDefaultReminderInput(null))
    }
    onClose?.()
  }

  const applyQuickPreset = (preset) => {
    const now = new Date()
    const d = new Date(now)
    if (preset === "1h") {
      d.setHours(d.getHours() + 1)
    } else if (preset === "tonight") {
      d.setHours(20, 0, 0, 0)
      if (d.getTime() <= now.getTime()) {
        d.setDate(d.getDate() + 1)
      }
    } else if (preset === "tomorrow") {
      d.setDate(d.getDate() + 1)
      d.setHours(9, 0, 0, 0)
    }
    d.setSeconds(0, 0)
    setDateTimeLocal(toLocalDateTimeInput(d))
  }

  const canSubmit =
    title.trim().length > 0 && Boolean(dateTimeLocal) && !isLoading

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (!canSubmit || !conversationId) return

    const parsedDate = new Date(dateTimeLocal)
    if (
      Number.isNaN(parsedDate.getTime()) ||
      parsedDate.getTime() < Date.now() - 60_000
    ) {
      toast.error(
        t?.chat?.reminder?.futureTimeRequired ||
          "Vui lòng chọn thời gian trong tương lai",
      )
      return
    }

    try {
      if (isEdit) {
        await updateReminder({
          conversationId,
          messageId,
          title: title.trim(),
          note: note.trim() || undefined,
          remindAtUtc: parsedDate.toISOString(),
        }).unwrap()
        toast.success(
          t?.chat?.reminder?.updatedSuccess || "Đã cập nhật nhắc hẹn",
        )
      } else {
        await createReminder({
          conversationId,
          title: title.trim(),
          note: note.trim() || undefined,
          remindAtUtc: parsedDate.toISOString(),
        }).unwrap()
        toast.success(t?.chat?.reminder?.createdSuccess || "Đã tạo nhắc hẹn")
      }
      resetAndClose()
      onSuccess?.()
    } catch (err) {
      console.error("Failed to save reminder:", err)
      toast.error(
        err?.data?.message ||
          (isEdit
            ? t?.chat?.reminder?.updateFailed || "Không thể cập nhật nhắc hẹn"
            : t?.chat?.reminder?.createFailed || "Không thể tạo nhắc hẹn"),
      )
    }
  }

  return createPortal(
    <div
      className="fixed inset-0 z-[1200] flex items-end sm:items-center justify-center bg-black/50 sm:p-4"
      onClick={resetAndClose}
    >
      <form
        onSubmit={handleSubmit}
        className="w-full h-[100dvh] sm:h-auto sm:max-w-md sm:max-h-[90dvh] flex flex-col rounded-none sm:rounded-2xl bg-white dark:bg-[#212121] border-0 sm:border border-border dark:border-[#3F3F3F] shadow-xl p-5 gap-4 overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-100 text-amber-700 dark:bg-amber-500/20 dark:text-amber-300">
              <AlarmClock size={16} />
            </div>
            <h3 className="text-base font-semibold text-gray-900 dark:text-white">
              {isEdit
                ? t?.chat?.reminder?.editTitle || "Chỉnh sửa nhắc hẹn"
                : t?.chat?.reminder?.createTitle || "Tạo nhắc hẹn"}
            </h3>
          </div>
          <button
            type="button"
            onClick={resetAndClose}
            className="p-1 rounded-full text-gray-400 hover:bg-gray-100 dark:hover:bg-[#2F2F2F] cursor-pointer"
          >
            <X size={18} />
          </button>
        </div>

        <div className="space-y-1.5">
          <label className="text-xs font-medium text-gray-600 dark:text-neutral-300">
            {t?.chat?.reminder?.titleLabel || "Nội dung nhắc hẹn"}
          </label>
          <input
            type="text"
            value={title}
            maxLength={200}
            onChange={(e) => setTitle(e.target.value)}
            placeholder={
              t?.chat?.reminder?.titlePlaceholder ||
              "Ví dụ: Nộp bài tập Speaking tuần 3"
            }
            className="w-full rounded-xl bg-gray-100 dark:bg-[#272727] px-3 py-2.5 text-sm text-gray-900 dark:text-white placeholder:text-gray-400 focus:outline-none focus:ring-1 focus:ring-[#990011]/50"
            autoFocus
          />
        </div>

        <div className="space-y-1.5">
          <label className="text-xs font-medium text-gray-600 dark:text-neutral-300">
            {t?.chat?.reminder?.timeLabel || "Thời gian nhắc"}
          </label>
          <input
            type="datetime-local"
            value={dateTimeLocal}
            onChange={(e) => setDateTimeLocal(e.target.value)}
            className="w-full rounded-xl bg-gray-100 dark:bg-[#272727] px-3 py-2 text-sm text-gray-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-[#990011]/50"
          />
          <div className="flex flex-wrap gap-1.5 pt-1">
            {[
              { id: "1h", label: t?.chat?.reminder?.preset1h || "+1 giờ" },
              {
                id: "tonight",
                label: t?.chat?.reminder?.presetTonight || "Tối nay 20:00",
              },
              {
                id: "tomorrow",
                label: t?.chat?.reminder?.presetTomorrow || "Ngày mai 09:00",
              },
            ].map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => applyQuickPreset(p.id)}
                className="rounded-full bg-gray-100 dark:bg-[#2A2A2A] hover:bg-gray-200 dark:hover:bg-[#363636] px-2.5 py-1 text-[11px] font-medium text-gray-700 dark:text-neutral-200 cursor-pointer"
              >
                {p.label}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-1.5">
          <label className="text-xs font-medium text-gray-600 dark:text-neutral-300">
            {t?.chat?.reminder?.noteLabel || "Ghi chú (không bắt buộc)"}
          </label>
          <textarea
            value={note}
            maxLength={500}
            rows={2}
            onChange={(e) => setNote(e.target.value)}
            placeholder={
              t?.chat?.reminder?.notePlaceholder || "Thêm chi tiết nếu cần..."
            }
            className="w-full rounded-xl bg-gray-100 dark:bg-[#272727] px-3 py-2 text-sm text-gray-900 dark:text-white placeholder:text-gray-400 focus:outline-none focus:ring-1 focus:ring-[#990011]/50 resize-none"
          />
        </div>

        <div className="mt-auto sm:mt-0 flex items-center justify-end gap-2 pt-2 shrink-0">
          <PillButton
            type="button"
            variant="outline"
            onClick={resetAndClose}
            className="flex-1 sm:flex-none"
          >
            {t?.chat?.cancel || "Hủy"}
          </PillButton>
          <PillButton
            type="submit"
            disabled={!canSubmit}
            loading={isLoading}
            className="flex-1 sm:flex-none"
          >
            {isEdit
              ? t?.chat?.save || "Lưu"
              : t?.chat?.reminder?.submit || "Tạo nhắc hẹn"}
          </PillButton>
        </div>
      </form>
    </div>,
    document.body,
  )
}

export default CreateReminderModal

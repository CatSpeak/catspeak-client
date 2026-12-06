import React, { useState } from "react"
import { toast } from "react-hot-toast"
import Modal from "@/shared/components/ui/Modal"
import { useLanguage } from "@/shared/context/LanguageContext"
import { useCancelClassSessionMutation } from "@/store/api/coursesApi"
import { normalizeSession } from "./sessionModalUtils"

const CancelClassSessionModal = ({ open, onClose, classId, session }) => {
  const { t } = useLanguage()
  const labels = t?.courses?.classSession || {}
  const [cancelSession, { isLoading }] = useCancelClassSessionMutation()

  const normalized = normalizeSession(session)
  const reasonKey = open ? String(normalized.id ?? "session") : "closed"
  const [reasonFormKey, setReasonFormKey] = useState(reasonKey)
  const [reason, setReason] = useState("")

  if (reasonKey !== reasonFormKey) {
    setReasonFormKey(reasonKey)
    if (open) setReason("")
  }

  const handleCancel = async () => {
    try {
      await cancelSession({
        classId,
        sessionId: normalized.id,
        reason: reason.trim(),
      }).unwrap()
      toast.success(labels.cancelSuccess || "Đã hủy buổi học.")
      onClose?.()
    } catch {
      toast.error(labels.cancelError || "Không thể hủy buổi học. Vui lòng thử lại.")
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={labels.cancelTitle || "Hủy buổi học"}
      className="md:max-w-md"
      footer={
        <div className="flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl text-sm font-semibold text-slate-600 dark:text-neutral-300 hover:bg-slate-100 dark:hover:bg-neutral-800 transition-colors"
          >
            {labels.keepSession || "Giữ buổi học"}
          </button>
          <button
            type="button"
            onClick={handleCancel}
            disabled={isLoading}
            className="px-4 py-2 rounded-xl text-sm font-bold bg-red-600 text-white hover:bg-red-700 transition-colors disabled:opacity-60 disabled:cursor-not-allowed"
          >
            {isLoading
              ? labels.cancelling || "Đang hủy..."
              : labels.confirmCancel || "Hủy buổi"}
          </button>
        </div>
      }
    >
      <div className="flex flex-col gap-4 pb-2">
        <p className="text-sm font-semibold text-slate-700 dark:text-neutral-200">
          {labels.classLabel || "Lớp"}: {normalized.className || "—"}
        </p>
        <p className="text-xs text-slate-500 dark:text-neutral-400">
          {normalized.date || "—"} · {normalized.startTime || "--:--"} -{" "}
          {normalized.endTime || "--:--"}
        </p>

        <div className="rounded-xl bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900/50 p-3">
          <p className="text-xs text-red-700 dark:text-red-300 leading-relaxed">
            {labels.cancelConfirm ||
              "Chỉ buổi học này sẽ bị hủy. Chuỗi buổi học lặp lại, điểm danh và tài liệu của lớp vẫn được giữ nguyên."}
          </p>
        </div>

        <label className="flex flex-col gap-1.5 text-xs font-bold text-slate-600 dark:text-neutral-300">
          {labels.reasonLabel || "Lý do hủy (Tùy chọn)"}
          <textarea
            value={reason}
            onChange={(event) => setReason(event.target.value)}
            rows={3}
            maxLength={500}
            placeholder={
              labels.reasonPlaceholder ||
              "Ví dụ: Giảng viên có việc bận, đổi phòng học..."
            }
            className="w-full px-3 py-2 rounded-xl border border-border dark:border-[#3F3F3F] bg-white dark:bg-[#222222] text-sm text-gray-800 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-[#990011]/30 resize-none"
          />
        </label>
      </div>
    </Modal>
  )
}

export default CancelClassSessionModal

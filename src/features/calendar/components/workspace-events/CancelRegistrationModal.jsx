import React, { useId, useState } from "react"
import { useLanguage } from "@/shared/context/LanguageContext"
import Modal from "@/shared/components/ui/Modal"
import PillButton from "@/shared/components/ui/buttons/PillButton"
import { useCancelRegistrationMutation } from "@/store/api/eventsApi"
import { toast } from "react-hot-toast"
import { AlertTriangle } from "lucide-react"

/**
 * Cancels a single occurrence registration or an entire recurring series.
 *
 * Entire series (isRecurringGroup === true) must NOT send `occurrenceId`;
 * single occurrences always send the occurrence id plus the event id.
 */
const CancelRegistrationModal = ({ open, event, cal, onClose, onCancelled }) => {
  const { t } = useLanguage()
  const copy = cal || t.calendar || {}
  const [reason, setReason] = useState("")
  const [cancelRegistration, { isLoading }] =
    useCancelRegistrationMutation()
  const reasonId = useId()

  const isSeries = event?.isRecurringGroup === true
  const occurrenceId = event?.occurrenceId ?? event?.id

  const handleClose = () => {
    setReason("")
    onClose?.()
  }

  const handleConfirm = async () => {
    if (!event) return
    const eventId = event.eventId ?? event.recurringEventId ?? event.id

    const payload = {
      eventId,
      cancellationReason: reason.trim(),
    }
    if (!isSeries && occurrenceId != null) {
      payload.occurrenceId = occurrenceId
    }

    try {
      await cancelRegistration(payload).unwrap()
      toast.success(
        copy.workspaceCancelSuccess || "Đã hủy đăng ký.",
      )
      onCancelled?.()
      handleClose()
    } catch (err) {
      toast.error(
        err?.data?.message ||
          copy.workspaceCancelError ||
          "Không thể hủy đăng ký. Vui lòng thử lại.",
      )
    }
  }

  return (
    <Modal
      open={open}
      onClose={handleClose}
      title={
        isSeries
          ? copy.workspaceCancelSeriesTitle || "Hủy toàn bộ chuỗi?"
          : copy.workspaceCancelRegistrationTitle || "Hủy đăng ký sự kiện?"
      }
      className="w-[90vw] max-w-md"
      footer={
        <div className="flex flex-col-reverse gap-2 pt-2 pb-2 sm:flex-row sm:justify-end">
          <PillButton
            variant="secondary"
            onClick={handleClose}
            disabled={isLoading}
            className="w-full sm:w-auto"
          >
            {copy.workspaceKeepRegistration || "Giữ đăng ký"}
          </PillButton>
          <PillButton
            onClick={handleConfirm}
            loading={isLoading}
            loadingText={
              copy.workspaceDeleting || copy.processing || "Đang xử lý..."
            }
            className="w-full bg-red-600 hover:bg-red-700 sm:w-auto"
          >
            {copy.workspaceCancelConfirm || "Hủy đăng ký"}
          </PillButton>
        </div>
      }
    >
      <div className="flex flex-col gap-4">
        <div className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-200">
          <AlertTriangle
            size={18}
            className="mt-0.5 shrink-0"
            aria-hidden="true"
          />
          <p>
            {isSeries
              ? copy.workspaceCancelSeriesDesc ||
                "Bạn sẽ hủy đăng ký tất cả các buổi trong chuỗi sự kiện này."
              : copy.workspaceCancelSingleDesc ||
                "Bạn sẽ hủy đăng ký buổi này. Bạn có thể đăng ký lại sau."}
          </p>
        </div>

        {event?.title ? (
          <p className="text-sm font-semibold text-gray-800 dark:text-white">
            {event.title}
          </p>
        ) : null}

        <div className="flex flex-col gap-1.5">
          <label
            htmlFor={reasonId}
            className="text-xs font-semibold text-gray-600 dark:text-neutral-300"
          >
            {copy.workspaceCancellationReason || "Lý do hủy (không bắt buộc)"}
          </label>
          <textarea
            id={reasonId}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            rows={3}
            placeholder={
              copy.workspaceCancellationReasonPlaceholder ||
              "Chia sẻ lý do của bạn..."
            }
            className="w-full resize-none rounded-xl border border-border bg-white px-3 py-2 text-sm text-gray-800 placeholder:text-gray-400 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#990011] dark:border-[#3F3F3F] dark:bg-[#242424] dark:text-white dark:placeholder:text-neutral-500 dark:focus-visible:ring-[#FF6B6B] motion-reduce:transition-none"
          />
        </div>
      </div>
    </Modal>
  )
}

export default CancelRegistrationModal

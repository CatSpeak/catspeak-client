import React, { useState } from "react"
import { Ban, Calendar, Clock, Pencil } from "lucide-react"
import Modal from "@/shared/components/ui/Modal"
import { useLanguage } from "@/shared/context/LanguageContext"
import EditClassSessionModal from "./EditClassSessionModal"
import CancelClassSessionModal from "./CancelClassSessionModal"
import { isPastSession, normalizeSession } from "./sessionModalUtils"

const ClassSessionDetailModal = ({
  open,
  onClose,
  classId,
  session,
  canManage = true,
  timeZone,
}) => {
  const { t } = useLanguage()
  const labels = t?.courses?.classSession || {}
  const [mode, setMode] = useState(null)
  const normalized = normalizeSession(session, timeZone)
  const detailKey = open
    ? `${normalized.id ?? "session"}:${normalized.timeZone}`
    : "closed"
  const [detailFormKey, setDetailFormKey] = useState(detailKey)

  if (detailKey !== detailFormKey) {
    setDetailFormKey(detailKey)
    if (open) setMode(null)
  }

  const past = isPastSession(normalized, timeZone)
  const canEdit = Boolean(
    canManage && normalized.id && !normalized.isCancelled && !past,
  )

  if (mode === "edit") {
    return (
      <EditClassSessionModal
        open
        onClose={() => {
          setMode(null)
          onClose?.()
        }}
        classId={classId}
        session={normalized}
      />
    )
  }

  if (mode === "cancel") {
    return (
      <CancelClassSessionModal
        open
        onClose={() => {
          setMode(null)
          onClose?.()
        }}
        classId={classId}
        session={normalized}
      />
    )
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={labels.detailTitle || "Chi tiết buổi học"}
      className="md:max-w-md"
      footer={
        canEdit ? (
          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => setMode("cancel")}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-sm font-bold text-red-600 dark:text-red-400 border border-red-200 dark:border-red-900/50 hover:bg-red-50 dark:hover:bg-red-950/30 transition-colors"
            >
              <Ban className="w-4 h-4" />
              {labels.cancelAction || "Hủy buổi"}
            </button>
            <button
              type="button"
              onClick={() => setMode("edit")}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-sm font-bold bg-cath-red-700 dark:bg-cath-red-600 text-white hover:bg-cath-red-800 dark:hover:bg-cath-red-700 transition-colors"
            >
              <Pencil className="w-4 h-4" />
              {labels.editAction || "Chỉnh sửa"}
            </button>
          </div>
        ) : null
      }
    >
      <div
        data-testid="class-session-detail"
        className="flex flex-col gap-3 pb-2"
      >
        <div className="flex items-start justify-between gap-2">
          <p className="text-sm font-bold text-slate-800 dark:text-neutral-100 break-words">
            {normalized.className || labels.noClassName || "Không có tên lớp"}
          </p>
          {normalized.isCancelled ? (
            <span className="shrink-0 rounded-full bg-red-100 dark:bg-red-950/50 text-red-700 dark:text-red-300 px-2 py-0.5 text-[10px] font-bold">
              {labels.cancelledBadge || "Đã hủy"}
            </span>
          ) : null}
        </div>

        <div className="flex items-center gap-2 text-sm text-slate-600 dark:text-neutral-300">
          <Calendar className="w-4 h-4 text-slate-400 shrink-0" />
          <span>{normalized.date || "—"}</span>
        </div>
        <div className="flex items-center gap-2 text-sm text-slate-600 dark:text-neutral-300">
          <Clock className="w-4 h-4 text-slate-400 shrink-0" />
          <span>
            {normalized.startTime || "--:--"} - {normalized.endTime || "--:--"}
          </span>
        </div>

        {!canEdit ? (
          <p className="text-xs text-slate-500 dark:text-neutral-400">
            {normalized.isCancelled
              ? labels.viewOnlyCancelled ||
                "Buổi học đã hủy nên chỉ có thể xem."
              : past
                ? labels.viewOnlyPast ||
                  "Buổi học đã diễn ra nên chỉ có thể xem."
                : !normalized.id
                  ? labels.viewOnlyMissingId ||
                    "Không tìm thấy mã buổi học để chỉnh sửa."
                  : labels.viewOnly ||
                    "Bạn chỉ có quyền xem buổi học này."}
          </p>
        ) : null}
      </div>
    </Modal>
  )
}

export default ClassSessionDetailModal

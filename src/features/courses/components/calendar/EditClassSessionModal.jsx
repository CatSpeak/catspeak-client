import React, { useState } from "react"
import { AlertTriangle } from "lucide-react"
import { toast } from "react-hot-toast"
import Modal from "@/shared/components/ui/Modal"
import { useLanguage } from "@/shared/context/LanguageContext"
import { useUpdateClassSessionMutation } from "@/store/api/coursesApi"
import {
  SESSION_SCOPE,
  extractConflictDetails,
  extractConflictMessage,
  localSessionToUtcPayload,
  normalizeSession,
} from "./sessionModalUtils"

const inputClass =
  "w-full h-11 px-3 rounded-xl border border-border dark:border-[#3F3F3F] bg-white dark:bg-[#222222] text-sm font-semibold text-gray-800 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-[#990011]/30"

const EditClassSessionModal = ({ open, onClose, classId, session }) => {
  const { t } = useLanguage()
  const labels = t?.courses?.classSession || {}
  const [updateSession, { isLoading }] = useUpdateClassSessionMutation()

  const normalized = normalizeSession(session)
  const sessionKey = open
    ? `${normalized.id ?? "session"}:${normalized.date}:${normalized.startTime}:${normalized.endTime}`
    : "closed"

  const [formKey, setFormKey] = useState(sessionKey)
  const [date, setDate] = useState(normalized.date)
  const [startTime, setStartTime] = useState(normalized.startTime)
  const [endTime, setEndTime] = useState(normalized.endTime)
  const [scope, setScope] = useState(SESSION_SCOPE.ONLY_THIS)
  const [error, setError] = useState("")
  const [conflict, setConflict] = useState(null)

  // Reset the form during render when a different session/modal opens.
  if (sessionKey !== formKey) {
    setFormKey(sessionKey)
    if (open) {
      setDate(normalized.date)
      setStartTime(normalized.startTime)
      setEndTime(normalized.endTime)
      setScope(SESSION_SCOPE.ONLY_THIS)
      setError("")
      setConflict(null)
    }
  }

  const validate = () => {
    if (!date || !startTime || !endTime) {
      return labels.requiredFields || "Vui lòng chọn ngày và khung giờ."
    }
    if (startTime >= endTime) {
      return labels.timeInvalid || "Giờ kết thúc phải sau giờ bắt đầu."
    }
    return ""
  }

  const handleSubmit = async () => {
    const nextError = validate()
    if (nextError) {
      setError(nextError)
      return
    }
    setError("")
    setConflict(null)
    try {
      const utcPayload = localSessionToUtcPayload(
        date,
        startTime,
        endTime,
        normalized.timeZone,
      )
      await updateSession({
        classId,
        sessionId: normalized.id,
        ...utcPayload,
        scope,
      }).unwrap()
      toast.success(labels.editSuccess || "Cập nhật buổi học thành công!")
      onClose?.()
    } catch (err) {
      if (err?.status === 409) {
        setConflict({
          message: extractConflictMessage(err),
          details: extractConflictDetails(err),
        })
        return
      }
      toast.error(labels.editError || "Không thể cập nhật buổi học. Vui lòng thử lại.")
    }
  }

  const scopeOptions = [
    {
      value: SESSION_SCOPE.ONLY_THIS,
      label: labels.scopeOnlyThis || "Chỉ buổi này",
    },
    {
      value: SESSION_SCOPE.THIS_AND_FOLLOWING,
      label: labels.scopeThisAndFollowing || "Buổi này và các buổi tiếp theo",
    },
    {
      value: SESSION_SCOPE.ALL_FUTURE,
      label: labels.scopeAllFuture || "Toàn bộ các buổi chưa diễn ra",
    },
  ]

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={labels.editTitle || "Chỉnh sửa buổi học"}
      className="md:max-w-lg"
      footer={
        <div className="flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl text-sm font-semibold text-slate-600 dark:text-neutral-300 hover:bg-slate-100 dark:hover:bg-neutral-800 transition-colors"
          >
            {labels.cancel || "Hủy"}
          </button>
          <button
            type="button"
            onClick={handleSubmit}
            disabled={isLoading}
            className="px-4 py-2 rounded-xl text-sm font-bold bg-cath-red-700 dark:bg-cath-red-600 text-white hover:bg-cath-red-800 dark:hover:bg-cath-red-700 transition-colors disabled:opacity-60 disabled:cursor-not-allowed"
          >
            {isLoading ? labels.saving || "Đang lưu..." : labels.save || "Lưu thay đổi"}
          </button>
        </div>
      }
    >
      <div className="flex flex-col gap-4 pb-2">
        <p className="text-sm font-semibold text-slate-700 dark:text-neutral-200">
          {labels.classLabel || "Lớp"}: {normalized.className || "—"}
        </p>

        <p className="text-xs text-slate-500 dark:text-neutral-400">
          {labels.currentSession || "Buổi hiện tại"}:{" "}
          {normalized.date || "—"} · {normalized.startTime || "--:--"} -{" "}
          {normalized.endTime || "--:--"}
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <label className="flex flex-col gap-1.5 text-xs font-bold text-slate-600 dark:text-neutral-300">
            {labels.dateLabel || "Ngày"}
            <input
              type="date"
              value={date}
              onChange={(event) => setDate(event.target.value)}
              className={inputClass}
            />
          </label>
          <label className="flex flex-col gap-1.5 text-xs font-bold text-slate-600 dark:text-neutral-300">
            {labels.startTimeLabel || "Giờ bắt đầu"}
            <input
              type="time"
              value={startTime}
              onChange={(event) => setStartTime(event.target.value)}
              className={inputClass}
            />
          </label>
          <label className="flex flex-col gap-1.5 text-xs font-bold text-slate-600 dark:text-neutral-300">
            {labels.endTimeLabel || "Giờ kết thúc"}
            <input
              type="time"
              value={endTime}
              onChange={(event) => setEndTime(event.target.value)}
              className={inputClass}
            />
          </label>
        </div>

        {error ? (
          <p role="alert" className="text-xs font-semibold text-red-600 dark:text-red-400">
            {error}
          </p>
        ) : null}

        <div className="rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900/50 p-3">
          <p className="text-xs text-amber-800 dark:text-amber-300 leading-relaxed">
            {labels.editWarning ||
              "Thay đổi lịch học có thể ảnh hưởng đến học viên đã đăng ký. Vui lòng kiểm tra kỹ trước khi lưu."}
          </p>
        </div>

        <fieldset className="flex flex-col gap-2">
          <legend className="text-xs font-bold text-slate-600 dark:text-neutral-300 mb-1">
            {labels.scopeLabel || "Phạm vi áp dụng"}
          </legend>
          {scopeOptions.map((option) => (
            <label
              key={option.value}
              className="flex items-center gap-2.5 cursor-pointer select-none"
            >
              <input
                type="radio"
                name="class-session-scope"
                value={option.value}
                checked={scope === option.value}
                onChange={() => setScope(option.value)}
                className="accent-[#990011]"
              />
              <span className="text-sm text-slate-700 dark:text-neutral-300">
                {option.label}
              </span>
            </label>
          ))}
        </fieldset>

        {conflict ? (
          <div
            role="alert"
            data-testid="session-conflict-alert"
            className="rounded-xl border border-red-200 dark:border-red-900/50 bg-red-50 dark:bg-red-950/30 p-3 flex flex-col gap-2"
          >
            <div className="flex items-center gap-2 text-red-700 dark:text-red-300">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span className="text-xs font-bold">
                {labels.conflictTitle || "Lịch học bị trùng"}
              </span>
            </div>
            {conflict.message ? (
              <p className="text-xs text-red-700 dark:text-red-300">
                {conflict.message}
              </p>
            ) : null}
            {conflict.details.length > 0 ? (
              <ul className="flex flex-col gap-1">
                {conflict.details.map((item, index) => (
                  <li
                    key={`${item.className}-${index}`}
                    className="text-xs text-red-700 dark:text-red-300"
                  >
                    {[item.className, item.start, item.end]
                      .filter(Boolean)
                      .join(" · ")}
                  </li>
                ))}
              </ul>
            ) : null}
          </div>
        ) : null}
      </div>
    </Modal>
  )
}

export default EditClassSessionModal

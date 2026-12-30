import React, { useMemo, useState } from "react"
import Modal from "@/shared/components/ui/Modal"
import PillButton from "@/shared/components/ui/buttons/PillButton"
import { useSaveClassRecordingMutation } from "@/store/api/social/teacherRecordingApi"
import { useLanguage } from "@/shared/context/LanguageContext"
import { toLocalDateString } from "@/shared/utils/dateUtils"
import { toast } from "react-hot-toast"
import { AlertCircle, Calendar, FileText, Send } from "lucide-react"

const DATE_LOCALES = {
  vi: "vi-VN",
  en: "en-US",
  ja: "ja-JP",
  zh: "zh-CN",
}

const resolveSessionId = (session) => {
  const id =
    session?.id ?? session?.Id ?? session?.classSessionId ?? session?.sessionId
  return id != null ? String(id) : ""
}

const resolveSessionDateStr = (session) => {
  const raw =
    session?.date || session?.Date || session?.dateOnly || session?.startTime
  if (!raw) return ""
  const str = String(raw).trim()
  if (/^\d{4}-\d{2}-\d{2}$/.test(str)) return str
  return toLocalDateString(raw) || str.split("T")[0]
}

const getInitialSessionSelection = (recording, sessions) => {
  if (recording?.classSessionId != null && recording.classSessionId !== "") {
    return String(recording.classSessionId)
  }
  if (!recording?.createdAt || !Array.isArray(sessions) || sessions.length === 0) {
    return ""
  }
  const recLocalDate = toLocalDateString(recording.createdAt)
  const recIsoDate = String(recording.createdAt).split("T")[0]
  const localMatches = recLocalDate
    ? sessions.filter((s) => resolveSessionDateStr(s) === recLocalDate)
    : []
  if (localMatches.length === 1) {
    return resolveSessionId(localMatches[0])
  }
  if (localMatches.length === 0 && recIsoDate) {
    const isoMatches = sessions.filter(
      (s) => resolveSessionDateStr(s) === recIsoDate,
    )
    if (isoMatches.length === 1) {
      return resolveSessionId(isoMatches[0])
    }
  }
  return ""
}

const getInitialTitle = (recording, preselectedSessionId, sessions, pm) => {
  if (recording?.title && String(recording.title).trim()) {
    return String(recording.title).trim()
  }
  if (preselectedSessionId) {
    const matched = sessions.find(
      (s) => resolveSessionId(s) === preselectedSessionId,
    )
    if (matched?.sessionNumber != null) {
      return (
        pm.defaultTitleWithSession || "Video bài giảng buổi {{number}}"
      ).replace("{{number}}", String(matched.sessionNumber))
    }
  }
  const dateStr = recording?.createdAt
    ? toLocalDateString(recording.createdAt) ||
      String(recording.createdAt).split("T")[0]
    : ""
  if (dateStr) {
    return (pm.defaultTitleWithDate || "Video bài giảng {{date}}").replace(
      "{{date}}",
      dateStr,
    )
  }
  return pm.defaultTitleFallback || "Video bài giảng"
}

const PublishModalBody = ({
  classId,
  recording,
  sessions,
  onClose,
  onPublished,
  pm,
  language,
}) => {
  const [saveClassRecording, { isLoading }] = useSaveClassRecordingMutation()

  const initialSessionId = useMemo(
    () => getInitialSessionSelection(recording, sessions),
    [recording, sessions],
  )
  const [selectedSessionId, setSelectedSessionId] = useState(initialSessionId)
  const [title, setTitle] = useState(() =>
    getInitialTitle(recording, initialSessionId, sessions, pm),
  )
  const [errorMsg, setErrorMsg] = useState("")

  const formatSessionLabel = (session) => {
    const num = session?.sessionNumber
    const rawDate =
      session?.date || session?.Date || session?.dateOnly || session?.startTime
    let dateLabel = ""
    if (rawDate) {
      const parsed = new Date(rawDate)
      dateLabel = !Number.isNaN(parsed.getTime())
        ? parsed.toLocaleDateString(DATE_LOCALES[language] || "vi-VN", {
            day: "2-digit",
            month: "2-digit",
            year: "numeric",
          })
        : String(rawDate).split("T")[0]
    }
    if (num != null && dateLabel) {
      return (pm.sessionOption || "Buổi {{number}} — {{date}}")
        .replace("{{number}}", String(num))
        .replace("{{date}}", dateLabel)
    }
    if (num != null) {
      return (pm.sessionOptionNoDate || "Buổi {{number}}").replace(
        "{{number}}",
        String(num),
      )
    }
    return dateLabel || `#${resolveSessionId(session)}`
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (!classId || recording?.recordingId == null) {
      const msg =
        pm.missingRecordingError ||
        "Không tìm thấy thông tin bản ghi để đăng."
      setErrorMsg(msg)
      toast.error(msg)
      return
    }

    setErrorMsg("")
    const parsedSessionId = selectedSessionId ? Number(selectedSessionId) : null

    try {
      await saveClassRecording({
        classId,
        recordingId: recording.recordingId,
        title: title.trim() || null,
        classSessionId:
          parsedSessionId != null && Number.isFinite(parsedSessionId)
            ? parsedSessionId
            : null,
      }).unwrap()

      toast.success(
        pm.publishSuccess || "Đã đăng video bài giảng cho lớp học!",
      )
      onPublished?.()
      onClose?.()
    } catch (err) {
      const status = err?.status ?? err?.originalStatus
      const serverMsg =
        typeof err?.data?.message === "string" && err.data.message.trim()
          ? err.data.message.trim()
          : null
      const msg =
        status === 409
          ? pm.conflictError ||
            "Bản ghi này đã được đăng cho lớp học rồi."
          : serverMsg ||
            pm.publishError ||
            "Không thể đăng video bài giảng. Vui lòng thử lại."
      setErrorMsg(msg)
      toast.error(msg)
    }
  }

  return (
    <form
      id="publish-class-recording-form"
      onSubmit={handleSubmit}
      className="flex flex-col gap-4"
    >
      <p className="text-xs sm:text-sm text-neutral-600 dark:text-neutral-300">
        {pm.subtitle ||
          "Chọn tiêu đề và buổi học tương ứng (nếu có) để công bố video cho học viên của lớp."}
      </p>

      {errorMsg && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs sm:text-sm text-red-800 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-300"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      <div>
        <label
          htmlFor="publish-recording-title"
          className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-neutral-700 dark:text-neutral-200"
        >
          <FileText className="h-3.5 w-3.5 text-neutral-400" />
          <span>{pm.titleLabel || "Tiêu đề bài giảng"}</span>
        </label>
        <input
          id="publish-recording-title"
          type="text"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder={
            pm.titlePlaceholder || "Nhập tiêu đề cho video bài giảng"
          }
          disabled={isLoading}
          maxLength={200}
          className="min-h-[44px] w-full rounded-xl border border-neutral-200 bg-white px-3.5 py-2.5 text-sm text-neutral-900 transition-all focus:border-[#990011] focus:outline-none focus:ring-2 focus:ring-[#990011]/20 dark:border-[#3F3F3F] dark:bg-[#1A1A1A] dark:text-neutral-100"
        />
      </div>

      <div>
        <label
          htmlFor="publish-recording-session"
          className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-neutral-700 dark:text-neutral-200"
        >
          <Calendar className="h-3.5 w-3.5 text-neutral-400" />
          <span>{pm.sessionLabel || "Buổi học (Tùy chọn)"}</span>
        </label>
        <select
          id="publish-recording-session"
          value={selectedSessionId}
          onChange={(e) => setSelectedSessionId(e.target.value)}
          disabled={isLoading}
          className="min-h-[44px] w-full rounded-xl border border-neutral-200 bg-white px-3.5 py-2.5 text-sm text-neutral-900 transition-all focus:border-[#990011] focus:outline-none focus:ring-2 focus:ring-[#990011]/20 dark:border-[#3F3F3F] dark:bg-[#1A1A1A] dark:text-neutral-100"
        >
          <option value="">
            {pm.sessionUnassigned || "Không gắn buổi học (bù / ngoài lịch)"}
          </option>
          {sessions.map((session) => {
            const sid = resolveSessionId(session)
            if (!sid) return null
            return (
              <option key={sid} value={sid}>
                {formatSessionLabel(session)}
              </option>
            )
          })}
        </select>
      </div>

      <div className="mt-2 flex flex-wrap items-center justify-end gap-2.5 border-t border-neutral-100 pt-4 dark:border-[#3F3F3F]">
        <PillButton
          type="button"
          variant="ghost"
          onClick={onClose}
          disabled={isLoading}
          className="min-h-[44px] text-neutral-600 hover:text-neutral-900 dark:text-neutral-300 dark:hover:text-white"
        >
          {pm.cancel || "Hủy"}
        </PillButton>
        <PillButton
          type="submit"
          variant="primary"
          bgColor="#990011"
          icon={<Send className="h-4 w-4" />}
          loading={isLoading}
          className="min-h-[44px] shadow-sm"
        >
          {isLoading ? pm.publishing || "Đang đăng..." : pm.publish || "Đăng"}
        </PillButton>
      </div>
    </form>
  )
}

/**
 * SaveOrPublishRecordingModal — 1-step publish modal linking a completed class
 * room recording to a class (with editable title + optional ClassSession).
 */
const SaveOrPublishRecordingModal = ({
  open,
  onClose,
  classId,
  recording = null,
  sessions = [],
  onPublished,
  onSuccess,
}) => {
  const { t, language } = useLanguage() || {}
  const pm = t?.recordings?.publishModal || {}

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={pm.title || "Đăng video bài giảng"}
      className="md:max-w-lg"
      bodyClassName="px-4 sm:px-6 py-4"
    >
      {open && recording && (
        <PublishModalBody
          key={String(recording?.recordingId ?? "open")}
          classId={classId}
          recording={recording}
          sessions={sessions}
          onClose={onClose}
          onPublished={onPublished ?? onSuccess}
          pm={pm}
          language={language}
        />
      )}
    </Modal>
  )
}

export default SaveOrPublishRecordingModal

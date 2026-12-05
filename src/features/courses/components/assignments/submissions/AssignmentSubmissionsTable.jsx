import React, { useState } from "react"
import { Clock, Eye } from "lucide-react"
import { IconButton } from "@/shared/components/ui/buttons"
import { useTimezone } from "@/shared/hooks/useTimezone"
import { useGetPublicProfileQuery } from "@/store/api/userApi"
import TableColumnFilter from "@/features/courses/components/grading/TableColumnFilter"
import { getSafeMediaUrl } from "@/features/courses/utils/courseUtils"

const interpolate = (template, values) =>
  Object.entries(values).reduce(
    (message, [key, value]) => message.replace(`{{${key}}}`, String(value)),
    template || ""
  )

const getInitials = (name, fallback = "HV") => {
  if (!name || typeof name !== "string") return fallback
  const parts = name.trim().split(/\s+/)
  if (parts.length >= 2) {
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase()
  }
  return name.slice(0, 2).toUpperCase()
}

const StudentAvatar = ({ student, size = "md", fallbackInitials = "HV" }) => {
  const targetId =
    student?.studentId ||
    (typeof student?.id === "number" ||
    (typeof student?.id === "string" && !student?.id.startsWith("submission-"))
      ? student.id
      : null)

  const { data: profileResponse } = useGetPublicProfileQuery(targetId, {
    skip: Boolean(student?.avatar) || !targetId,
  })
  const profile = profileResponse?.data || profileResponse
  const rawAvatarUrl =
    student?.avatar ||
    profile?.avatarUrl ||
    profile?.avatar ||
    profile?.meetingAvatarUrl
  const avatarUrl = getSafeMediaUrl(rawAvatarUrl)
  const [failedAvatarUrl, setFailedAvatarUrl] = useState(null)
  const hasError = Boolean(avatarUrl) && failedAvatarUrl === avatarUrl

  const studentName =
    student?.name || profile?.fullName || profile?.name || fallbackInitials
  const initials = getInitials(studentName, fallbackInitials)

  const sizeClasses =
    size === "sm" ? "w-10 h-10 text-xs" : "w-12 h-12 text-sm"

  if (avatarUrl && !hasError) {
    return (
      <img
        src={avatarUrl}
        alt={studentName}
        onError={() => setFailedAvatarUrl(avatarUrl)}
        className={`${sizeClasses} rounded-full object-cover shrink-0 border border-border dark:border-[#3F3F3F]`}
      />
    )
  }

  return (
    <div
      className={`${sizeClasses} rounded-full bg-[#990011] text-white font-bold flex items-center justify-center shrink-0 shadow-sm`}
    >
      {initials}
    </div>
  )
}

const getSubmissionStatusBadge = (student, qg) => {
  const status = String(student.status || "").toLowerCase()
  if (status.includes("late") || status.includes("muộn")) {
    return { label: qg.submissionLate || "Nộp muộn", style: "bg-red-50 dark:bg-red-950/30 text-red-700 dark:text-red-300 border border-red-200 dark:border-red-900/40" }
  }
  if (status.includes("not") || status.includes("chưa") || status === "not_submitted") {
    return { label: qg.submissionNotSubmitted || "Chưa nộp", style: "bg-amber-50 dark:bg-amber-950/30 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-900/40" }
  }
  return { label: qg.submissionSubmitted || "Đã nộp", style: "bg-emerald-50 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-900/40" }
}

const GRADING_PILL_STYLES = {
  neutral:
    "bg-gray-100 dark:bg-[#2A2A2A] text-gray-700 dark:text-gray-300 border border-gray-200 dark:border-[#3F3F3F]",
  amber:
    "bg-amber-50 dark:bg-amber-950/30 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-900/40",
  blue:
    "bg-blue-50 dark:bg-blue-950/30 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-900/40",
  emerald:
    "bg-emerald-50 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-900/40",
}
const getGradingStatusBadge = (student, qg) => {
  const gradingRaw = String(student.gradingStatus || "")
    .trim()
    .toLowerCase()
    .replace(/[\s_-]+/g, "")

  if (gradingRaw === "notsubmitted") {
    return {
      label: qg.submissionNotSubmitted || qg.gradingNotGraded || "Chưa nộp",
      style: GRADING_PILL_STYLES.neutral,
    }
  }
  if (gradingRaw === "pendingmanualgrading") {
    return {
      label: qg.gradingPendingManual || "Chờ chấm tự luận",
      style: GRADING_PILL_STYLES.amber,
    }
  }
  if (gradingRaw === "pendingrelease") {
    return {
      label: qg.gradingPendingRelease || qg.notPublishedLabel || "Chưa công bố",
      style: GRADING_PILL_STYLES.blue,
    }
  }
  if (gradingRaw === "graded") {
    return { label: qg.gradingGraded || "Đã chấm", style: GRADING_PILL_STYLES.emerald }
  }

  // Legacy fallback for rows without the server gradingStatus field.
  const status = String(student.status || "").toLowerCase()
  if (status === "graded" || status === "returned") {
    return { label: qg.gradingGraded || "Đã chấm", style: GRADING_PILL_STYLES.emerald }
  }
  return { label: qg.gradingNotGraded || "Chưa chấm", style: GRADING_PILL_STYLES.amber }
}

const AssignmentSubmissionsTable = ({
  students = [],
  qg = {},
  submissionStatusFilter = "all",
  onSelectSubmissionStatus,
  submittedTimeFilter = "all",
  onSelectSubmittedTime,
  gradingStatusFilter = "all",
  onSelectGradingStatus,
  scoreFilter = "all",
  onSelectScore,
  submissionStatusOptions = [],
  submittedTimeOptions = [],
  gradingStatusOptions = [],
  scoreOptions = [],
  openColumnFilter = null,
  setOpenColumnFilter,
  onSelectStudent,
}) => {
  const { formatDate, formatTime, formatRelative } = useTimezone()

  const formatSubmissionDateTime = (dateVal, fallbackTimeStr) => {
    const target = dateVal || fallbackTimeStr
    if (!target || target === "—") return null

    const d = new Date(target)
    if (!Number.isNaN(d.getTime())) {
      return {
        date: formatDate(target),
        time: formatTime(target),
      }
    }

    if (typeof target === "string" && target.trim() && target !== "—") {
      const parts = target.trim().split(/\s*[-–,]\s*|\s+/)
      if (parts.length >= 2) {
        return { date: parts[0], time: parts[1] }
      }
      return { date: target, time: "" }
    }

    return null
  }

  const getTimeAgo = (st) => {
    const target = st.submittedAt || st.updatedAt || (st.time !== "—" ? st.time : null)
    if (!target) return qg.timeUnknown || "Không rõ thời gian"
    return formatRelative(target) || qg.timeUnknown || "Không rõ thời gian"
  }

  return (
    <div className="pb-24">
      {/* Mobile Card List View (hidden md:block) */}
      <div className="space-y-3 md:hidden">
        {students.length > 0 ? (
          students.map((st, idx) => {
            const subStatus = getSubmissionStatusBadge(st, qg)
            const gradStatus = getGradingStatusBadge(st, qg)
            const hasSubmitted = subStatus.label !== (qg.submissionNotSubmitted || "Chưa nộp")
            const studentName = st.name || `Học viên ${idx + 1}`
            const timeAgo = getTimeAgo(st)
            const submittedDT = formatSubmissionDateTime(st.submittedAt, st.time)
            const displayScore =
              st.score !== null && st.score !== undefined && st.score !== ""
                ? st.score
                : "–"

            return (
              <div
                key={st.id || idx}
                className="bg-white dark:bg-[#1A1A1A] rounded-2xl p-3.5 border border-border dark:border-[#3F3F3F] shadow-sm space-y-2.5 hover:border-gray-300 dark:hover:border-gray-600 transition-colors"
              >
                {/* Top Row: Avatar, Name, Time & Eye Action Button */}
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <StudentAvatar
                      student={st}
                      size="sm"
                      fallbackInitials={qg.studentInitials || "HV"}
                    />
                    <div className="min-w-0">
                      <h5 className="font-bold text-gray-900 dark:text-white text-sm truncate">
                        {studentName}
                      </h5>
                      <div className="text-[11px] text-gray-400 font-medium flex items-center gap-1 mt-0.5">
                        <Clock className="w-3 h-3 text-gray-400 shrink-0" />
                        <span className="truncate">
                          {interpolate(qg.lastUpdateAt || "Cập nhật lần cuối: {{time}}", { time: timeAgo })}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Eye Action Button */}
                  <IconButton
                    size="xs"
                    variant="transparent"
                    disabled={!hasSubmitted}
                    onClick={() => {
                      if (!hasSubmitted) return
                      onSelectStudent?.(st)
                    }}
                    className="hover:!bg-red-50 dark:hover:!bg-red-950/30 !text-[#990011] dark:!text-[#FF6B6B] shrink-0 disabled:opacity-30 disabled:cursor-not-allowed disabled:hover:!bg-transparent"
                    title={hasSubmitted ? (qg.viewAttempt || "Xem bài nộp") : (qg.studentHasNotSubmitted || "Học viên chưa nộp bài")}
                    aria-label={hasSubmitted ? (qg.viewAttempt || "Xem bài nộp") : (qg.studentHasNotSubmitted || "Học viên chưa nộp bài")}
                  >
                    <Eye className="w-4 h-4 text-[#990011] dark:text-[#FF6B6B]" />
                  </IconButton>
                </div>

                {/* Middle Row: Submitted Date Time */}
                {submittedDT && (
                  <div className="text-xs text-gray-500 dark:text-gray-400 font-medium flex items-center gap-1.5 pt-1">
                    <span className="text-gray-400">{qg.submittedAt || "Thời gian nộp"}:</span>
                    <span className="font-semibold text-gray-800 dark:text-gray-200">{submittedDT.date} {submittedDT.time}</span>
                  </div>
                )}

                {/* Bottom Row: Status Badges & Score */}
                <div className="pt-2 border-t border-gray-100 dark:border-[#3F3F3F] flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span
                      className={`text-[11px] font-semibold px-2.5 py-0.5 rounded-full inline-block ${subStatus.style}`}
                    >
                      {subStatus.label}
                    </span>
                    <span
                      className={`text-[11px] font-semibold px-2.5 py-0.5 rounded-full inline-block ${gradStatus.style}`}
                    >
                      {gradStatus.label}
                    </span>
                  </div>

                  {/* Score Badge */}
                  <div className="flex items-center gap-1 text-xs font-semibold text-gray-700 dark:text-gray-300 bg-gray-50 dark:bg-[#222222] px-2 py-0.5 rounded-lg border border-border/60 dark:border-[#3F3F3F]">
                    <span className="text-gray-400 text-[11px]">{qg.score || "Điểm"}:</span>
                    <span className="font-bold text-gray-900 dark:text-white">{displayScore}</span>
                  </div>
                </div>
              </div>
            )
          })
        ) : (
          <div className="py-12 text-center text-gray-400 text-xs font-medium bg-gray-50/50 dark:bg-[#1A1A1A] rounded-2xl border border-dashed border-border dark:border-[#3F3F3F]">
            {qg.noMatchingStudents || "Không tìm thấy học viên nào."}
          </div>
        )}
      </div>

      {/* Desktop Table View (hidden on mobile, visible md and up) */}
      <div className="hidden md:block overflow-x-auto rounded-2xl border border-border dark:border-[#3F3F3F] shadow-sm">
        <table className="w-full min-w-[820px] text-left border-collapse text-xs">
          <thead>
            <tr className="border-b border-border dark:border-[#3F3F3F] bg-gray-50/80 dark:bg-[#222222] text-gray-600 dark:text-gray-300 font-bold text-[11px] uppercase tracking-wider">
              {/* Col 1: Student info */}
              <th className="py-3 px-3.5 border-r border-border dark:border-[#3F3F3F] min-w-[170px]">
                <span>{qg.thStudentInfo || qg.studentInformation || "Thông tin học viên"}</span>
              </th>

              {/* Col 2: Submission status */}
              <th className="py-3 px-3.5 border-r border-border dark:border-[#3F3F3F] text-center min-w-[120px]">
                <TableColumnFilter
                  title={qg.thSubmissionStatus || qg.submissionStatus || "Trạng thái nộp"}
                  filterTitle={qg.filterSubmissionStatus || qg.submissionStatus || "Lọc trạng thái nộp"}
                  activeValue={submissionStatusFilter}
                  options={submissionStatusOptions}
                  onSelect={onSelectSubmissionStatus}
                  isOpen={openColumnFilter === "submission"}
                  onToggle={() =>
                    setOpenColumnFilter((prev) => (prev === "submission" ? null : "submission"))
                  }
                  onClose={() => setOpenColumnFilter(null)}
                />
              </th>

              {/* Col 3: Submitted Time (Thời gian nộp) */}
              <th className="py-3 px-3.5 border-r border-border dark:border-[#3F3F3F] text-center min-w-[120px]">
                <TableColumnFilter
                  title={qg.thSubmittedTime || qg.submittedTime || "Thời gian nộp"}
                  filterTitle={qg.filterSubmittedTime || "Sắp xếp thời gian nộp"}
                  activeValue={submittedTimeFilter}
                  options={submittedTimeOptions}
                  onSelect={onSelectSubmittedTime}
                  isOpen={openColumnFilter === "time"}
                  onToggle={() =>
                    setOpenColumnFilter((prev) => (prev === "time" ? null : "time"))
                  }
                  onClose={() => setOpenColumnFilter(null)}
                />
              </th>

              {/* Col 4: Grading status */}
              <th className="py-3 px-3.5 border-r border-border dark:border-[#3F3F3F] text-center min-w-[120px]">
                <TableColumnFilter
                  title={qg.thGradingStatus || qg.gradingStatus || "Trạng thái chấm"}
                  filterTitle={qg.filterGradingStatus || qg.gradingStatus || "Lọc trạng thái chấm"}
                  activeValue={gradingStatusFilter}
                  options={gradingStatusOptions}
                  onSelect={onSelectGradingStatus}
                  isOpen={openColumnFilter === "grading"}
                  onToggle={() =>
                    setOpenColumnFilter((prev) => (prev === "grading" ? null : "grading"))
                  }
                  onClose={() => setOpenColumnFilter(null)}
                />
              </th>

              {/* Col 5: Score */}
              <th className="py-3 px-3.5 border-r border-border dark:border-[#3F3F3F] text-center min-w-[90px]">
                <TableColumnFilter
                  title={qg.thScore || qg.score || "Điểm"}
                  filterTitle={qg.sortScore || "Sắp xếp / Lọc điểm"}
                  activeValue={scoreFilter}
                  options={scoreOptions}
                  onSelect={onSelectScore}
                  isOpen={openColumnFilter === "score"}
                  onToggle={() =>
                    setOpenColumnFilter((prev) => (prev === "score" ? null : "score"))
                  }
                  onClose={() => setOpenColumnFilter(null)}
                />
              </th>

              {/* Col 6: Actions */}
              <th className="sticky right-0 z-20 py-3 pl-3.5 pr-12 text-center min-w-[128px] bg-gray-50 dark:bg-[#222222] border-l border-border dark:border-[#3F3F3F] shadow-[-4px_0_8px_-4px_rgba(0,0,0,0.18)]">
                <span>{qg.thAction || qg.actions || "Hành động"}</span>
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100 dark:divide-[#2A2A2A] bg-white dark:bg-[#1A1A1A]">
            {students.length > 0 ? (
              students.map((st, idx) => {
                const subStatus = getSubmissionStatusBadge(st, qg)
                const gradStatus = getGradingStatusBadge(st, qg)
                const hasSubmitted = subStatus.label !== (qg.submissionNotSubmitted || "Chưa nộp")
                const studentName = st.name || `Học viên ${idx + 1}`
                const timeAgo = getTimeAgo(st)
                const submittedDT = formatSubmissionDateTime(st.submittedAt, st.time)
                const displayScore =
                  st.score !== null && st.score !== undefined && st.score !== ""
                    ? st.score
                    : "–"

                return (
                  <tr
                    key={st.id || idx}
                    className="group hover:bg-gray-50/60 dark:hover:bg-[#222222] transition-colors"
                  >
                    {/* Col 1: Student info */}
                    <td className="py-3.5 px-3.5 border-r border-border dark:border-[#3F3F3F]">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <StudentAvatar
                          student={st}
                          size="md"
                          fallbackInitials={qg.studentInitials || "HV"}
                        />
                        <div className="min-w-0">
                          <h5 className="font-bold text-gray-900 dark:text-white text-sm truncate max-w-[160px]" title={studentName}>
                            {studentName}
                          </h5>
                          <div className="text-xs text-gray-400 font-medium flex items-center gap-1 mt-0.5">
                            <Clock className="w-3.5 h-3.5 text-gray-400 shrink-0" />
                            <span className="truncate">
                              {interpolate(qg.lastUpdateAt || "Cập nhật lần cuối: {{time}}", { time: timeAgo })}
                            </span>
                          </div>
                        </div>
                      </div>
                    </td>

                    {/* Col 2: Submission status */}
                    <td className="py-3.5 px-3.5 border-r border-border dark:border-[#3F3F3F] text-center whitespace-nowrap">
                      <span
                        className={`text-xs font-semibold px-3 py-1 rounded-full inline-block whitespace-nowrap ${subStatus.style}`}
                      >
                        {subStatus.label}
                      </span>
                    </td>

                    {/* Col 3: Submitted Time (Thời gian nộp) */}
                    <td className="py-3.5 px-3.5 border-r border-border dark:border-[#3F3F3F] text-center whitespace-nowrap">
                      {submittedDT ? (
                        <div className="flex flex-col items-center justify-center">
                          <span className="font-bold text-gray-900 dark:text-white text-xs sm:text-sm">
                            {submittedDT.date}
                          </span>
                          {submittedDT.time && (
                            <span className="text-[11px] text-gray-400 font-medium mt-0.5">
                              {submittedDT.time}
                            </span>
                          )}
                        </div>
                      ) : (
                        <span className="text-gray-400 font-medium text-xs">—</span>
                      )}
                    </td>

                    {/* Col 4: Grading status */}
                    <td className="py-3.5 px-3.5 border-r border-border dark:border-[#3F3F3F] text-center whitespace-nowrap">
                      <span
                        className={`text-xs font-semibold px-3 py-1 rounded-full inline-block whitespace-nowrap ${gradStatus.style}`}
                      >
                        {gradStatus.label}
                      </span>
                    </td>

                    {/* Col 5: Score */}
                    <td className="py-3.5 px-3.5 border-r border-border dark:border-[#3F3F3F] text-center text-sm font-semibold text-gray-800 dark:text-gray-200 whitespace-nowrap">
                      {displayScore}
                    </td>

                    {/* Col 6: Action */}
                    <td className="sticky right-0 z-10 py-3.5 pl-3.5 pr-12 text-center whitespace-nowrap min-w-[128px] bg-white dark:bg-[#1A1A1A] group-hover:bg-gray-50 dark:group-hover:bg-[#222222] border-l border-border dark:border-[#3F3F3F] shadow-[-4px_0_8px_-4px_rgba(0,0,0,0.18)]">
                      <IconButton
                        size="xs"
                        variant="transparent"
                        disabled={!hasSubmitted}
                        onClick={() => {
                          if (!hasSubmitted) return
                          onSelectStudent?.(st)
                        }}
                        className="hover:!bg-red-50 dark:hover:!bg-red-950/30 !text-[#990011] dark:!text-[#FF6B6B] disabled:opacity-30 disabled:cursor-not-allowed disabled:hover:!bg-transparent"
                        title={hasSubmitted ? (qg.viewAttempt || "Xem bài nộp") : (qg.studentHasNotSubmitted || "Học viên chưa nộp bài")}
                        aria-label={hasSubmitted ? (qg.viewAttempt || "Xem bài nộp") : (qg.studentHasNotSubmitted || "Học viên chưa nộp bài")}
                      >
                        <Eye className="w-4 h-4 text-[#990011] dark:text-[#FF6B6B]" />
                      </IconButton>
                    </td>
                  </tr>
                )
              })
            ) : (
              <tr>
                <td
                  colSpan={6}
                  className="py-12 text-center text-gray-400 text-xs font-medium"
                >
                  {qg.noMatchingStudents || "Không tìm thấy học viên nào."}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  )
}

export default AssignmentSubmissionsTable

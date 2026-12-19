import React from "react"
import { ChevronRight } from "lucide-react"
import { useLanguage } from "@/shared/context/LanguageContext"

const ClassAnalyticsStudentTable = ({ students = [], onSelectStudent, thresholdRate = 25, totalStudents = 0 }) => {
  const { t } = useLanguage()
  const c = t.courses || {}
  const cd = c.analytics?.classDetail || {}

  const getSessionsCountText = (count) => {
    return cd.sessionsCount ? cd.sessionsCount.replace("{{count}}", count) : `${count} buổi`
  }

  const getTrendDisplay = (trend) => {
    switch (trend) {
      case "improving":
        return {
          icon: "↗",
          text: cd.trendImproving || "Cải thiện",
          colorClass: "text-[#16a34a] dark:text-emerald-400",
        }
      case "stable":
        return {
          icon: "→",
          text: cd.trendStable || "Ổn định",
          colorClass: "text-[#4b5563] dark:text-gray-400",
        }
      case "declining":
      default:
        return {
          icon: "↘",
          text: cd.trendDeclining || "Giảm dần",
          colorClass: "text-[#dc2626] dark:text-[#FF6B6B]",
        }
    }
  }

  const getStatusBadge = (status) => {
    switch (status) {
      case "normal":
        return (
          <span className="inline-flex items-center justify-center px-3 py-1 rounded-full text-xs font-semibold whitespace-nowrap shrink-0 bg-[#e6f7ef] dark:bg-emerald-950/40 text-[#107c41] dark:text-emerald-400">
            {cd.statusNormal || "Bình thường"}
          </span>
        )
      case "attention":
        return (
          <span className="inline-flex items-center justify-center px-3 py-1 rounded-full text-xs font-semibold whitespace-nowrap shrink-0 bg-[#fef3c7] dark:bg-amber-950/40 text-[#92400E] dark:text-amber-300">
            {cd.statusAttention || "Cần chú ý"}
          </span>
        )
      case "warning":
      default:
        return (
          <span className="inline-flex items-center justify-center px-3 py-1 rounded-full text-xs font-semibold whitespace-nowrap shrink-0 bg-[#ffe4e6] dark:bg-rose-950/40 text-[#be123c] dark:text-[#FF6B6B]">
            {cd.statusWarning || "Cảnh báo"}
          </span>
        )
    }
  }

  const hasStudents = Number(totalStudents) > 0
  const thresholdHintText = hasStudents
    ? cd.expectedThresholdHint
      ? cd.expectedThresholdHint
          .replace("{{rate}}", thresholdRate)
          .replace("{{total}}", totalStudents)
      : `Ngưỡng kỳ vọng: mỗi học viên phát biểu ≥ ${thresholdRate}% thời gian (kỳ vọng cân bằng 1/${totalStudents} học viên)`
    : cd.expectedThresholdHintNoStudents
      ? cd.expectedThresholdHintNoStudents.replace("{{rate}}", thresholdRate)
      : `Ngưỡng kỳ vọng: mỗi học viên phát biểu ≥ ${thresholdRate}% thời gian`

  return (
    <div className="w-full flex flex-col bg-white dark:bg-[#1A1A1A]">
      {/* Responsive Table Container */}
      <div className="w-full overflow-x-auto">
        <table className="w-full text-left text-sm border-collapse min-w-[640px]">
          <thead>
            <tr className="bg-[#f4f6f8] dark:bg-[#222222] text-gray-600 dark:text-gray-300 text-xs font-semibold">
              <th className="py-3 px-3 font-semibold whitespace-nowrap">{cd.colStudent || "Học viên"}</th>
              <th className="py-3 px-3 font-semibold whitespace-nowrap text-blue-600 dark:text-blue-400">{cd.colAvgPercent || "% TB"}</th>
              <th className="py-3 px-3 font-semibold whitespace-nowrap">{cd.colSessionsMet || "Buổi đạt"}</th>
              <th className="py-3 px-3 font-semibold whitespace-nowrap">{cd.colSessionsUnmet || "Buổi chưa đạt"}</th>
              <th className="py-3 px-3 font-semibold whitespace-nowrap">{cd.colTrend || "Xu hướng"}</th>
              <th className="py-3 px-3 font-semibold whitespace-nowrap">{cd.colStatus || "Trạng thái"}</th>
              <th className="py-3 px-2 text-right w-8"></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100 dark:divide-[#333333]">
            {students.map((student) => {
              const trendObj = getTrendDisplay(student.trend)
              return (
                <tr
                  key={student.id || student.name}
                  onClick={() => onSelectStudent && onSelectStudent(student)}
                  className="hover:bg-gray-50/70 dark:hover:bg-[#222222]/60 transition-colors cursor-pointer group"
                >
                  {/* Học viên */}
                  <td className="py-3 px-3">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="w-8 h-8 rounded-full bg-gray-100 dark:bg-[#2A2A2A] border border-gray-200 dark:border-[#3F3F3F] text-gray-700 dark:text-gray-300 font-bold text-xs flex items-center justify-center shrink-0">
                        {student.initial || student.name?.charAt(0) || "U"}
                      </div>
                      <span
                        title={student.name}
                        className="min-w-0 max-w-[180px] truncate font-semibold text-gray-900 dark:text-white text-sm group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors"
                      >
                        {student.name}
                      </span>
                    </div>
                  </td>

                  {/* % TB Progress bar & level */}
                  <td className="py-3 px-3">
                    <div className="flex items-center gap-2 max-w-[125px]">
                      <div className="h-3 rounded-full bg-gray-200/80 dark:bg-[#2A2A2A] overflow-hidden flex-1">
                        <div
                          className={`h-full rounded-full transition-all duration-500 ${student.barColor || "bg-[#16a34a]"}`}
                          style={{ width: student.barTrackWidth || `${student.avgStbPercent * 2}%` }}
                        />
                      </div>
                      <span className="text-xs font-semibold text-gray-700 dark:text-gray-300 w-4 text-right">
                        {student.barLevel ?? Math.round(student.avgStbPercent / 10)}
                      </span>
                    </div>
                  </td>

                  {/* Buổi đạt */}
                  <td className="py-3 px-3 font-medium whitespace-nowrap text-[#16a34a] dark:text-emerald-400">
                    {getSessionsCountText(student.sessionsMet)}
                  </td>

                  {/* Buổi chưa đạt */}
                  <td className="py-3 px-3 font-medium whitespace-nowrap text-[#dc2626] dark:text-[#FF6B6B]">
                    {getSessionsCountText(student.sessionsUnmet)}
                  </td>

                  {/* Xu hướng */}
                  <td className={`py-3 px-3 font-medium whitespace-nowrap ${trendObj.colorClass}`}>
                    <span className="inline-flex items-center gap-1">
                      <span className="text-base leading-none">{trendObj.icon}</span>
                      <span>{trendObj.text}</span>
                    </span>
                  </td>

                  {/* Trạng thái */}
                  <td className="py-3 px-3 whitespace-nowrap">
                    {getStatusBadge(student.status)}
                  </td>

                  {/* Action Chevron */}
                  <td className="py-3 px-2 text-right">
                    <span className="text-blue-500 dark:text-blue-400 font-bold text-base group-hover:translate-x-0.5 transition-transform inline-block">
                      <ChevronRight size={18} />
                    </span>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>

      {/* Footer Note */}
      <div className="pt-4">
        <p className="text-xs text-gray-500 dark:text-gray-400">
          {thresholdHintText}
        </p>
      </div>
    </div>
  )
}

export default ClassAnalyticsStudentTable

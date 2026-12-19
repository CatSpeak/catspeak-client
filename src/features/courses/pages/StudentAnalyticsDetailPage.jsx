import React from "react"
import { useNavigate, useParams } from "react-router-dom"
import { useGetStudentSpeakingHistoryQuery } from "@/store/api/roomsApi"
import { useGetClassDetailQuery } from "@/store/api/coursesApi"
import { LoadingSpinner } from "@/shared/components/ui/indicators"
import { useLanguage } from "@/shared/context/LanguageContext"
import {
  StudentDetailHeader,
  StudentDetailKpis,
  StudentDetailNotice,
  StudentSessionHistoryTable,
} from "../components/analytics/student-detail"

const StudentAnalyticsDetailPage = () => {
  const navigate = useNavigate()
  const { classId, studentId } = useParams()
  const { t } = useLanguage()
  const sd = t.courses?.analytics?.studentDetail || {}

  // Fetch official class metadata from Main API Service (catspeak-api)
  const { data: mainClassDetail } = useGetClassDetailQuery(classId || "", {
    skip: !classId,
  })

  // Fetch real speaking history for this student from AI API Service (catspeak-ai)
  const { data: apiData, isLoading, isError, refetch } = useGetStudentSpeakingHistoryQuery(
    { classId: classId || "", studentId: studentId || "" },
    { skip: !classId || !studentId }
  )

  // Find student in official enrolled roster
  const mainStudent = (
    mainClassDetail?.students ||
    mainClassDetail?.members ||
    mainClassDetail?.enrolledStudents ||
    []
  ).find(
    (s) =>
      String(s.accountId ?? s.id ?? s.userId) === String(studentId),
  )

  const resolvedStudentName =
    mainStudent?.name ||
    mainStudent?.fullName ||
    mainStudent?.studentName ||
    apiData?.studentName ||
    `Học viên ${studentId || ""}`

  const totalDurationSeconds = (apiData?.sessions || []).reduce(
    (sum, s) => sum + (s.durationSeconds || (s.durationMinutes ? s.durationMinutes * 60 : 0)),
    0,
  )
  const avgDurationPerSession =
    (apiData?.totalSessions || apiData?.sessions?.length || 0) > 0
      ? Math.round(totalDurationSeconds / (apiData?.totalSessions || apiData?.sessions?.length || 1))
      : 0

  // Combined data object
  const studentData = {
    studentId: studentId || "",
    studentName: resolvedStudentName,
    avatar: mainStudent?.avatar ?? mainStudent?.avatarUrl ?? mainStudent?.avatarImageUrl,
    email: mainStudent?.email,
    classId: classId || "",
    className:
      mainClassDetail?.className ||
      mainClassDetail?.name ||
      apiData?.className ||
      classId ||
      "Lớp học",
    totalSessions: apiData?.totalSessions ?? 0,
    classExpectedRate: apiData?.classExpectedRate ?? 25,
    avgSpeechPercent: apiData?.avgSpeechPercent ?? 0,
    metRecentCount: apiData?.metRecentCount ?? 0,
    recentTotal: apiData?.recentTotal ?? 0,
    totalDurationSeconds,
    avgDurationPerSession,
    trend: apiData?.trend ?? "stable",
    trendText: apiData?.trendText ?? "Ổn định",
    recentSessionNumber: apiData?.recentSessionNumber ?? 0,
    recentSessionPercent: apiData?.recentSessionPercent ?? 0,
    warningMessage: apiData?.warningMessage ?? null,
    sessions: apiData?.sessions || [],
    isError,
  }

  if (isLoading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[400px] w-full gap-3">
        <LoadingSpinner />
        <p className="text-sm font-medium text-gray-500 dark:text-gray-400">Đang tải lịch sử phát biểu học viên...</p>
      </div>
    )
  }

  if (isError) {
    return (
      <div role="alert" className="flex flex-col items-center justify-center min-h-[400px] w-full gap-3 text-center">
        <h2 className="text-lg font-bold text-gray-900 dark:text-white">
          {sd.loadFailedTitle || "Không thể tải lịch sử phát biểu học viên"}
        </h2>
        <p className="max-w-md text-sm text-gray-500 dark:text-gray-400">
          {sd.loadFailed || "Đã xảy ra lỗi khi kết nối máy chủ. Vui lòng thử lại."}
        </p>
        <button
          type="button"
          onClick={() => refetch()}
          className="mt-1 rounded-full bg-[#990011] dark:bg-cath-red-700 px-6 py-2.5 text-sm font-semibold text-white hover:brightness-95"
        >
          {sd.retry || "Thử lại"}
        </button>
      </div>
    )
  }

  const handleSessionClick = (sess) => {
    const targetSessionId = sess?.sessionId || sess?.session_id
    if (targetSessionId && classId) {
      navigate(`/workspace/analytics/class/${encodeURIComponent(classId)}/session/${encodeURIComponent(targetSessionId)}`)
    }
  }

  return (
    <div className="flex flex-col gap-6 text-[#2e2e2e] dark:text-gray-100 min-h-full pb-14 max-w-7xl mx-auto w-full">
      {/* 1. Header with Breadcrumbs, Title and Subtitle */}
      <StudentDetailHeader data={studentData} />

      {/* 2. Top Summary Metrics (4 Cards) */}
      <StudentDetailKpis data={studentData} />

      {/* 3. Attention Notice Warning Banner */}
      <StudentDetailNotice
        message={studentData.warningMessage}
        unmet={studentData.recentTotal - studentData.metRecentCount}
        total={studentData.recentTotal}
      />

      {/* 4. Session-by-Session History Table */}
      <div className="flex flex-col bg-white dark:bg-[#1A1A1A] border border-gray-100 dark:border-[#3F3F3F] rounded-2xl p-5 sm:p-6 shadow-sm">
        <StudentSessionHistoryTable
          sessions={studentData.sessions}
          onSessionClick={handleSessionClick}
        />
      </div>
    </div>
  )
}

export default StudentAnalyticsDetailPage

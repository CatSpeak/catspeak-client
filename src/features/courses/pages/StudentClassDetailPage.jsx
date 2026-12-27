import React, { lazy, Suspense, useEffect, useRef, useState } from "react"
import { useParams, useNavigate, useSearchParams } from "react-router-dom"
import { useLanguage } from "@/shared/context/LanguageContext"
import { useTimezone } from "@/shared/hooks/useTimezone"
import { toast } from "react-hot-toast"
import ConfirmationModal from "@/shared/components/ui/ConfirmationModal"
import { MessageSquare, Video } from "lucide-react"

import Breadcrumb from "@/shared/components/ui/navigation/Breadcrumb"
import {
  useGetStudentClassDetailQuery,
  useEnrollInCourseMutation
} from "@/store/api/coursesApi"
import {
  formatCurrency,
  getClassEnrollmentIssue,
  getClassEnrollmentIssueLabel,
  getClassEnrollmentIssueMessage,
  getSafeMediaUrl,
} from "../utils/courseUtils"
import { LoadingSpinner } from "@/shared/components/ui/indicators"
import { getClassLanguageCode } from "@/shared/utils/navigation"
import { useRoleOverride } from "../components/RoleSwitcher"
import useOpenClassChat from "@/features/chat/hooks/useOpenClassChat"
import {
  isCatspeakDesktop,
  openDesktopClassroom,
} from "@/features/video-call/utils/desktopBridge"
import { useDesktopClassroomState } from "@/features/video-call/hooks/useDesktopClassroomState"
import {
  buildDesktopPaymentReturnUrls,
  extractOrderCode,
  launchPayOsCheckout,
} from "@/features/billing/utils/desktopPayment"
import DesktopPaymentWaitingModal from "@/features/billing/components/DesktopPaymentWaitingModal"

import ClassDetailTabs from "../components/ClassDetailTabs"
import StudentClassOverviewTab from "../components/overview/StudentClassOverviewTab"
import StudentClassOverview from "./StudentClassOverview"

const ClassLectureHallPage = lazy(() => import("../components/lecture-hall/pages/ClassLectureHallPage"))
const StudentGradingTab = lazy(() => import("../components/grading/StudentGradingTab"))
const ClassMembersTab = lazy(() => import("../components/members/ClassMembersTab"))
const StudentClassRecordingsTab = lazy(
  () => import("../components/recordings/StudentClassRecordingsTab"),
)

const TabLoadingFallback = () => (
  <LoadingSpinner className="flex justify-center items-center min-h-[240px]" />
)

const GRADING_DETAIL_PARAM_KEYS = [
  "assignmentId",
  "quizId",
  "studentId",
  "submissionId",
]
const VALID_TABS = ["overview", "members", "lecture-hall", "feed", "grading", "recordings"]
const ENROLLED_ONLY_TABS = new Set(["members", "lecture-hall", "feed", "grading", "recordings"])

const StudentClassDetailPage = () => {
  const { id } = useParams()
  const navigate = useNavigate()
  const { isStudent } = useRoleOverride()
  const { language, t } = useLanguage()
  const openClassChat = useOpenClassChat()
  const { formatWeeklySchedule } = useTimezone()
  const c = t.courses || {}
  const cd = c.classDetail || {}
  const scd = c.studentCourseDetail || {}
  const ui = c.workspaceUi || {}
  const [searchParams, setSearchParams] = useSearchParams()
  const assignmentId = searchParams.get("assignmentId")
  const quizId = searchParams.get("quizId")
  const hasGradingDeepLink = Boolean(assignmentId || quizId)

  const urlTab = searchParams.get("tab")
  const requestedTab = (urlTab && VALID_TABS.includes(urlTab))
    ? urlTab
    : (isStudent ? "lecture-hall" : "overview")
  const hasLockedTabDeepLink = ENROLLED_ONLY_TABS.has(requestedTab)

  const handleTabChange = (tab) => {
    const nextParams = new URLSearchParams(searchParams)
    nextParams.set("tab", tab)
    GRADING_DETAIL_PARAM_KEYS.forEach((key) => nextParams.delete(key))
    setSearchParams(nextParams)
  }

  // Fetch Class Details conditionally via RTK Query
  const {
    currentData: detailResponse,
    isLoading: isDetailLoading,
    isFetching: isDetailFetching,
    error: detailError,
    refetch: refetchDetail,
  } = useGetStudentClassDetailQuery(id, {
    skip: !id,
    refetchOnMountOrArgChange: true,
  })
  const [enrollInCourse, { isLoading: isEnrolling }] = useEnrollInCourseMutation()

  // Process data for rendering
  const classData = (
    detailResponse
    && typeof detailResponse === "object"
    && !Array.isArray(detailResponse)
    && detailResponse.id
  )
    ? detailResponse
    : null
  const isEnrolled = classData?.isEnrolled === true
  const isOwner = classData?.isOwner === true
  // Owners (teachers previewing their own class) may open every classroom tab
  // even before/without a student enrollment row.
  const canAccessClassroom = isEnrolled || isOwner
  const enrollmentIssue = isEnrolled
    ? null
    : getClassEnrollmentIssue({ classData })

  useEffect(() => {
    if (isOwner && id && !isStudent) {
      navigate(`/workspace/courses/class/${id}${window.location.search}`, { replace: true })
    }
  }, [isOwner, id, navigate, isStudent])

  // Enrollment Status
  const activeTab = canAccessClassroom
    ? (hasGradingDeepLink ? "grading" : requestedTab)
    : (isStudent ? "lecture-hall" : "overview")

  useEffect(() => {
    if (
      isDetailLoading ||
      isDetailFetching ||
      detailError ||
      !classData ||
      canAccessClassroom ||
      (!hasGradingDeepLink && !hasLockedTabDeepLink)
    ) {
      return
    }

    const nextParams = new URLSearchParams(searchParams)
    nextParams.set("tab", isStudent ? "lecture-hall" : "overview")
    GRADING_DETAIL_PARAM_KEYS.forEach((key) => nextParams.delete(key))
    setSearchParams(nextParams, { replace: true })
  }, [
    classData,
    detailError,
    hasGradingDeepLink,
    hasLockedTabDeepLink,
    isDetailFetching,
    isDetailLoading,
    canAccessClassroom,
    searchParams,
    setSearchParams,
    isStudent
  ])

  // State Management for UI Actions
  const [showEnrollConfirm, setShowEnrollConfirm] = useState(false)
  const [desktopPaymentState, setDesktopPaymentState] = useState(null)
  const enrollmentGuardRef = useRef(false)

  const {
    canPopOutClassroom,
    isClassroomOpenForRoom,
    focusClassroom,
    refreshState: refreshClassroomState,
  } = useDesktopClassroomState(id ? `class-${id}` : "")

  const handleJoinClassRoom = () => {
    if (!id) return
    const langCode = getClassLanguageCode(classData?.language) || "en"
    void openDesktopClassroom({
      roomId: `class-${id}`,
      langCode,
      navigate,
    }).then(() => {
      if (canPopOutClassroom) void refreshClassroomState()
    })
  }

  // Enroll in class handler
  const handleEnroll = async () => {
    if (enrollmentGuardRef.current || isEnrolling || !classData?.id) return
    if (isOwner) {
      toast.error(c.student?.cannotEnrollOwn || "You cannot enroll in your own course or class.")
      return
    }
    if (enrollmentIssue) {
      toast.error(getClassEnrollmentIssueMessage(enrollmentIssue, c.student))
      return
    }
    enrollmentGuardRef.current = true
    try {
      const isAppClient = searchParams.get("client") === "app"
      const isDesktopPayment = isCatspeakDesktop() && !isAppClient
      const desktopReturnUrls = isDesktopPayment
        ? buildDesktopPaymentReturnUrls({
            origin: window.location.origin,
            returnTo: `/workspace/learning/class/${id}`,
          })
        : null

      const result = await enrollInCourse({
        classId: id,
        courseId: classData.courseId,
        ...(desktopReturnUrls
          ? {
              returnUrl: desktopReturnUrls.returnUrl,
              cancelUrl: desktopReturnUrls.cancelUrl,
            }
          : {}),
      }).unwrap()
      const resultPayload = (
        result
        && typeof result === "object"
        && !Array.isArray(result)
        && Object.prototype.hasOwnProperty.call(result, "data")
      )
        ? result.data
        : result
      if (!resultPayload || typeof resultPayload !== "object" || Array.isArray(resultPayload)) {
        throw new Error("Unexpected enrollment response")
      }
      if (resultPayload.checkoutUrl) {
        const checkoutUrl = getSafeMediaUrl(resultPayload.checkoutUrl)
        if (!checkoutUrl) throw new Error("Invalid checkout URL")
        toast.success(
          cd.toastRedirectingToPayment || "Redirecting to payment..."
        )
        await launchPayOsCheckout({
          checkoutUrl,
          orderCode: extractOrderCode(resultPayload),
          isAppClient,
          onDesktopPending: setDesktopPaymentState,
        })
      } else if (resultPayload.classId || resultPayload.enrollmentId) {
        toast.success(
          cd.toastEnrollSuccess
            ? cd.toastEnrollSuccess.replaceAll("{{title}}", () => classData.title || "")
            : `Successfully enrolled in ${classData.title || ""}!`
        )
        refetchDetail()
      } else {
        throw new Error("Missing enrollment confirmation")
      }
    } catch {
      toast.error(scd.enrollFailed || "Enrollment could not be completed. Please try again.")
    } finally {
      enrollmentGuardRef.current = false
      setShowEnrollConfirm(false)
    }
  }

  const handleLockedTabSelect = (tab) => {
    if (isOwner) return
    const messages = {
      members: c.student?.toastEnrollToViewClassmates || "Please enroll and pay tuition to view classmates!",
      "lecture-hall": scd.toastEnrollToViewLectureHall || c.student?.toastEnrollToViewFeed || "Please enroll and pay tuition to view lecture hall!",
      grading: c.student?.toastEnrollToViewGrades || "Please enroll and pay tuition to view grades!",
      recordings: c.student?.toastEnrollToViewRecordings || "Vui lòng đăng ký và thanh toán học phí để xem video bài giảng!",
    }
    toast.error(messages[tab], { id: `class-access-${id}` })
  }

  const tabs = [
    ...(!isStudent ? [{ value: "overview", label: c.student?.overview || "Overview" }] : []),
    ...(!isStudent ? [{ value: "members", label: c.student?.classmates || "Classmates", locked: !canAccessClassroom }] : []),
    { value: "lecture-hall", label: c.student?.lectureHall || "Lecture Hall", locked: !canAccessClassroom },
    { value: "grading", label: c.student?.myGrades || "My Grades", locked: !canAccessClassroom },
    { value: "recordings", label: cd.recordings || "Video bài giảng", locked: !canAccessClassroom },
  ]

  const getWeeklyScheduleText = () => formatWeeklySchedule(classData || {}, ui.tba)

  if (
    isDetailLoading
    || (isDetailFetching && detailResponse === undefined)
  ) {
    return <LoadingSpinner className="flex justify-center items-center min-h-[400px]" />
  }

  if (detailError || !id || !classData) {
    return (
      <div role="alert" className="bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900/60 text-red-700 dark:text-red-300 p-4 rounded-xl text-sm font-semibold flex flex-col items-start gap-3">
        <span>{scd.classLoadFailed || "This class could not be loaded. Please try again."}</span>
        {id && (
          <button type="button" onClick={refetchDetail} className="rounded-xl bg-[#990011] hover:bg-[#b20a1c] dark:bg-[#B20514] dark:hover:bg-[#990011] px-4 py-2 text-xs font-bold text-white transition-colors cursor-pointer">
            {scd.retry || "Try again"}
          </button>
        )}
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-6 text-[#2e2e2e] dark:text-gray-100">
      {isDetailFetching && (
        <span role="status" className="sr-only">
          {scd.refreshingClass || "Refreshing class details"}
        </span>
      )}

      {/* ─── Breadcrumb ─── */}
      <Breadcrumb
        items={[
          { label: c.student?.dashboardTitle || "Lớp học của tôi", onClick: () => navigate("/workspace/learning") },
          ...(classData.courseId
            ? [
              {
                label: classData.courseName || classData.courseTitle || c.student?.courseDetails || "Course Details",
                onClick: () => navigate(`/workspace/learning/details/${encodeURIComponent(String(classData.courseId))}`),
              },
            ]
            : []),
          {
            label:
              classData.name ||
              classData.title ||
              c.student?.classDetails ||
              "Chi tiết lớp học",
          },
        ]}
      />

      {/* ─── Page Heading & Header Actions ─── */}
      {isStudent ? (
        <StudentClassOverview
          classData={classData}
          onJoinRoom={handleJoinClassRoom}
          isClassroomOpenForRoom={isClassroomOpenForRoom}
          onFocusClassroom={focusClassroom}
          onChat={() =>
            openClassChat({
              classId: id,
              chatGroupId: classData?.chatGroupId,
              isTeacher: false,
            })
          }
        />
      ) : (
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <h1 className="text-3xl font-black text-gray-950 dark:text-white tracking-tight">
            {c.student?.classDetails || "Class Details"}
          </h1>

          <div className="flex items-center gap-3">
            {!isEnrolled ? (
              <button
                type="button"
                onClick={handleEnroll}
                disabled={
                  isEnrolling
                  || isOwner
                  || Boolean(enrollmentIssue)
                }
                title={
                  isOwner
                    ? (
                      c.student?.cannotEnrollOwn
                      || "You cannot enroll in your own course or class."
                    )
                    : (
                      enrollmentIssue
                        ? getClassEnrollmentIssueMessage(
                          enrollmentIssue,
                          c.student,
                        )
                        : undefined
                    )
                }
                className="h-10 px-6 bg-gradient-to-r from-green-600 to-green-700 hover:from-green-700 hover:to-green-800 text-white font-extrabold text-xs rounded-full flex items-center gap-2 transition-all active:scale-95 shadow-sm disabled:opacity-50 cursor-pointer"
              >
                <span>
                  {enrollmentIssue
                    ? getClassEnrollmentIssueLabel(
                      enrollmentIssue,
                      c.student,
                    )
                    : (c.student?.enrollAndPay || "Enroll & Pay Tuition")}
                </span>
              </button>
            ) : (
              <div className="flex flex-wrap items-center gap-3">
                {isClassroomOpenForRoom ? (
                  <button
                    type="button"
                    onClick={focusClassroom}
                    title={
                      cd.popOutClassroomTooltip ||
                      "Opens classroom in a separate window"
                    }
                    className="h-10 px-5 bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-xs rounded-full flex items-center gap-2 transition-all active:scale-95 shadow-sm cursor-pointer"
                  >
                    <Video size={14} className="fill-white" />
                    <span>
                      {cd.returnToActiveClassroom || "Return to active classroom"}
                    </span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={handleJoinClassRoom}
                    title={
                      canPopOutClassroom ? cd.popOutClassroomTooltip : undefined
                    }
                    className="h-10 px-5 bg-[#990011] hover:bg-[#80000e] dark:bg-[#B20514] dark:hover:bg-[#990011] text-white font-extrabold text-xs rounded-full flex items-center gap-2 transition-all active:scale-95 shadow-sm cursor-pointer"
                  >
                    <Video size={14} className="fill-white" />
                    <span>{c.student?.joinRoom || c.joinRoom || "Vào phòng học"}</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() =>
                    openClassChat({
                      classId: id,
                      chatGroupId: classData?.chatGroupId,
                      isTeacher: false,
                    })
                  }
                  className="h-10 px-5 bg-white dark:bg-[#1A1A1A] border border-[#990011] dark:border-[#FF6B6B] text-[#990011] dark:text-[#FF6B6B] hover:bg-red-50/50 dark:hover:bg-red-950/30 font-extrabold text-xs rounded-full flex items-center gap-2 transition-all active:scale-95 shadow-sm cursor-pointer"
                >
                  <MessageSquare size={14} className="fill-[#990011] dark:fill-[#FF6B6B]" />
                  <span>{c.student?.chat || "Chat"}</span>
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ─── Navigation Tabs ─── */}
      {isOwner && !isEnrolled && (
        <div
          role="status"
          className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm font-medium text-amber-800 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-200"
        >
          <span className="mt-0.5 h-2 w-2 shrink-0 rounded-full bg-amber-500" />
          <span>
            {c.student?.teacherPreviewNotice ||
              "Bạn đang xem trước lớp với tư cách giảng viên. Một số thao tác của học viên có thể bị hạn chế."}
          </span>
        </div>
      )}

      <ClassDetailTabs
        tabs={tabs}
        activeTab={activeTab}
        onChange={handleTabChange}
        onLockedSelect={handleLockedTabSelect}
      />

      {/* ─── Tab Contents ─── */}
      {!canAccessClassroom && ENROLLED_ONLY_TABS.has(activeTab) && (
        <div role="status" className="flex flex-col items-start gap-3 rounded-xl border border-border dark:border-[#3F3F3F] bg-white dark:bg-[#1A1A1A] p-6 text-sm text-slate-800 dark:text-gray-200">
          <p>{scd.enrollmentAccessNotice}</p>
          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={refetchDetail}
              disabled={isDetailFetching}
              className="rounded-full bg-cath-red-700 hover:bg-[#80000e] dark:bg-[#B20514] dark:hover:bg-[#990011] px-4 py-2 font-semibold text-white disabled:opacity-50 cursor-pointer"
            >
              {isDetailFetching ? scd.refreshingClass : scd.recheckEnrollment}
            </button>
            <button
              type="button"
              onClick={() => navigate(`/workspace/explore-courses/class/${encodeURIComponent(id)}`)}
              className="rounded-full border border-border dark:border-[#3F3F3F] px-4 py-2 font-semibold text-slate-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-[#2A2A2A] cursor-pointer"
            >
              {scd.viewEnrollmentDetails}
            </button>
          </div>
        </div>
      )}
      <Suspense fallback={<TabLoadingFallback />}>
        {activeTab === "overview" && (
          <StudentClassOverviewTab
            classData={classData}
            isEnrolled={isEnrolled}
            language={language}
            formatCurrency={formatCurrency}
            getWeeklyScheduleText={getWeeklyScheduleText}
            upcomingSessionLabel={scd.upcomingSession || "Upcoming Session"}
            joinRoomLabel={c.joinRoom || "Join Room"}
            noUpcomingLabel={c.student?.noUpcomingSessions || "No upcoming sessions"}
            onJoinRoom={handleJoinClassRoom}
          />
        )}

        {activeTab === "members" && (isEnrolled || isOwner) && (
          <ClassMembersTab
            classData={classData}
            isStudent={true}
          />
        )}

        {activeTab === "lecture-hall" && (isEnrolled || isOwner) && (
          <ClassLectureHallPage
            id={id}
            isStudent={true}
          />
        )}

        {activeTab === "grading" && (isEnrolled || isOwner) && (
          <StudentGradingTab
            id={id}
          />
        )}

        {activeTab === "recordings" && (isEnrolled || isOwner) && (
          <StudentClassRecordingsTab
            classId={id}
            classData={classData}
          />
        )}
      </Suspense>

      {/* Confirmation Modals */}
      <ConfirmationModal
        open={showEnrollConfirm}
        onClose={() => {
          if (!isEnrolling) setShowEnrollConfirm(false)
        }}
        onConfirm={handleEnroll}
        isPending={isEnrolling}
        title={c.student?.confirmEnrollment || "Confirm Class Enrollment"}
        message={
          c.student?.enrollmentConfirmRedirectMsg
            ? c.student.enrollmentConfirmRedirectMsg.replaceAll("{{className}}", () => classData.title || "")
            : `Are you sure you want to enroll in ${classData.title || ""}? You will be redirected to the tuition payment gateway.`
        }
        confirmText={c.student?.payAndEnroll || "Pay & Enroll"}
        cancelText={c.student?.cancel || "Cancel"}
      />

      {desktopPaymentState && (
        <DesktopPaymentWaitingModal
          open
          checkoutUrl={desktopPaymentState.checkoutUrl}
          orderCode={desktopPaymentState.orderCode}
          onClose={() => setDesktopPaymentState(null)}
          onPaid={() => {
            setDesktopPaymentState(null)
            toast.success(
              cd.toastEnrollSuccess
                ? cd.toastEnrollSuccess.replaceAll("{{title}}", () => classData.title || "")
                : `Successfully enrolled in ${classData.title || ""}!`,
            )
            refetchDetail()
          }}
          onManualVerify={() => {
            setDesktopPaymentState(null)
            refetchDetail()
          }}
        />
      )}
    </div>
  )
}

export default StudentClassDetailPage

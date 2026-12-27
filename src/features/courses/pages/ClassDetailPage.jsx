import React, { lazy, Suspense, useRef, useState } from "react"
import { useParams, useNavigate, useSearchParams } from "react-router-dom"
import { useLanguage } from "@/shared/context/LanguageContext"
import { useTimezone } from "@/shared/hooks/useTimezone"
import { toast } from "react-hot-toast"
import ConfirmationModal from "@/shared/components/ui/ConfirmationModal"
import { MessageSquare, MessageSquareText, Plus, Video } from "lucide-react"

import {
  useGetClassDetailQuery,
  useUpdateClassMutation,
  useDeleteClassMutation,
  useGetClassCoHostQuery,
  useAssignClassCoHostMutation,
  useUpdateClassCoHostMutation,
  useRevokeClassCoHostMutation,
} from "@/store/api/coursesApi"
import {
  formatCurrency,
  getMemberDisplayName,
  getMemberEmail,
  getMemberId,
} from "../utils/courseUtils"
import { getClassLanguageCode } from "@/shared/utils/navigation"
import { openDesktopClassroom } from "@/features/video-call/utils/desktopBridge"
import { useDesktopClassroomState } from "@/features/video-call/hooks/useDesktopClassroomState"
import { LoadingSpinner } from "@/shared/components/ui/indicators"
import Breadcrumb from "@/shared/components/ui/navigation/Breadcrumb"

import { Tabs } from "@/shared/components/ui/navigation"
import ClassOverviewTab from "../components/overview/ClassOverviewTab"
import CreatePostTypeModal from "../components/CreatePostTypeModal"
import ClassSessionDetailModal from "../components/calendar/ClassSessionDetailModal"

import { useAuth } from "@/features/auth"
import { useRoleOverride } from "../components/RoleSwitcher"
import { normalizeCoHost } from "@/features/co-host/constants"
import useOpenClassChat from "@/features/chat/hooks/useOpenClassChat"

const ClassLectureHallPage = lazy(
  () => import("../components/lecture-hall/pages/ClassLectureHallPage"),
)
const ClassGradingTab = lazy(
  () => import("../components/grading/ClassGradingTab"),
)
const ClassMembersTab = lazy(
  () => import("../components/members/ClassMembersTab"),
)
const ClassInviteFriendsTab = lazy(
  () => import("../components/members/ClassInviteFriendsTab"),
)
const VouchersTab = lazy(
  () => import("@/features/vouchers/components/VouchersTab"),
)
const ClassRecordingsTab = lazy(
  () => import("../components/recordings/ClassRecordingsTab"),
)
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

const ClassDetailPage = () => {
  const { id } = useParams()
  const navigate = useNavigate()
  const { language, t } = useLanguage()
  const openClassChat = useOpenClassChat()
  const { formatWeeklySchedule } = useTimezone()
  const c = t.courses || {}
  const cd = c.classDetail || {}
  const ui = c.workspaceUi || {}

  const { user } = useAuth()
  const { isTeacher } = useRoleOverride()

  const [searchParams, setSearchParams] = useSearchParams()
  const assignmentId = searchParams.get("assignmentId")
  const quizId = searchParams.get("quizId")
  const hasGradingDeepLink = Boolean(assignmentId || quizId)

  const urlTab = searchParams.get("tab")
  const VALID_TABS = [
    "overview",
    "members",
    "lecture-hall",
    "feed",
    "grading",
    "invite-friends",
    "vouchers",
    "recordings",
  ]
  const initialTab = urlTab && VALID_TABS.includes(urlTab) ? urlTab : "overview"
  const activeTab = hasGradingDeepLink ? "grading" : initialTab

  const handleTabChange = (tab) => {
    const nextSearchParams = new URLSearchParams(searchParams)
    nextSearchParams.set("tab", tab)
    GRADING_DETAIL_PARAM_KEYS.forEach((key) => nextSearchParams.delete(key))
    setSearchParams(nextSearchParams)
  }

  // Fetch Class Details via RTK Query
  const {
    currentData: detailResponse,
    isLoading: isDetailLoading,
    isFetching: isDetailFetching,
    error: detailError,
    refetch: refetchDetail,
  } = useGetClassDetailQuery(id, { skip: !id })
  const [updateClass, { isLoading: isCompletingClass }] =
    useUpdateClassMutation()
  const [deleteClass, { isLoading: isCancellingClass }] =
    useDeleteClassMutation()

  // Process data for rendering
  const classData =
    detailResponse &&
      typeof detailResponse === "object" &&
      !Array.isArray(detailResponse) &&
      detailResponse.id
      ? detailResponse
      : null

  // State Management for UI Actions
  const [showActionsDropdown, setShowActionsDropdown] = useState(false)
  const [showCancelClassModal, setShowCancelClassModal] = useState(false)
  const [showCreatePostModal, setShowCreatePostModal] = useState(false)
  const [activeSession, setActiveSession] = useState(null)
  const classActionGuardRef = useRef(false)

  const openNextSession = () => {
    const ns = classData?.nextSession
    if (!ns) return
    setActiveSession({
      id: ns.id ?? ns.sessionId,
      classId: classData?.id ?? id,
      className: classData?.name || classData?.title,
      date: ns.date || ns.rawStartTime || ns.startTime,
      startTime: ns.rawStartTime || ns.startTime,
      endTime: ns.rawEndTime || ns.endTime,
      isCancelled: ns.isCancelled === true,
    })
  }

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

  // Cancel class handler
  const handleCancelClass = async () => {
    if (
      classActionGuardRef.current ||
      isCancellingClass ||
      isCompletingClass ||
      !id
    )
      return
    classActionGuardRef.current = true
    try {
      await deleteClass({ id, courseId: classData?.courseId }).unwrap()
      toast.success(cd.toastCancelSuccess || "Class cancelled successfully")
      navigate("/workspace/classes")
    } catch {
      toast.error(cd.toastCancelFailed || "Failed to cancel class")
    } finally {
      classActionGuardRef.current = false
      setShowCancelClassModal(false)
    }
  }

  // Complete class handler
  const handleCompleteClass = async () => {
    if (
      classActionGuardRef.current ||
      isCompletingClass ||
      isCancellingClass ||
      !id
    )
      return
    classActionGuardRef.current = true
    setShowActionsDropdown(false)
    try {
      await updateClass({
        id,
        courseId: classData?.courseId,
        data: { status: "COMPLETED" },
      }).unwrap()
      toast.success(cd.toastCompleteSuccess || "Marked class as complete")
    } catch {
      toast.error(cd.toastCompleteFailed || "Failed to complete class")
    } finally {
      classActionGuardRef.current = false
    }
  }

  const isClassTeacher = Boolean(
    isTeacher ||
    user?.isTeacher ||
    (user?.accountId &&
      [
        classData?.teacherId,
        classData?.instructorId,
        classData?.teacher?.id,
        classData?.teacher?.accountId,
      ].some((tid) => tid != null && String(tid) === String(user.accountId))),
  )

  const tabs = [
    { value: "overview", label: cd.overview || "Overview" },
    { value: "members", label: cd.members || "Members" },
    { value: "lecture-hall", label: cd.lectureHall || "Lecture Hall" },
    { value: "grading", label: cd.grading || "Grading" },
    ...(isClassTeacher ? [{ value: "invite-friends", label: cd.inviteFriends || "Mời bạn bè" }] : []),
    ...(isClassTeacher ? [{ value: "vouchers", label: cd.vouchers || "Ưu đãi" }] : []),
    { value: "recordings", label: cd.recordings || "Video bài giảng" },
  ]

  const getWeeklyScheduleText = () =>
    formatWeeklySchedule(classData || {}, ui.tba)

  // ── Co-host foundation (ticket 01) ──
  const { data: classCoHostData } = useGetClassCoHostQuery(id, { skip: !id })
  const [assignClassCoHost, { isLoading: isAssigningCoHost }] =
    useAssignClassCoHostMutation()
  const [updateClassCoHost, { isLoading: isUpdatingCoHost }] =
    useUpdateClassCoHostMutation()
  const [revokeClassCoHost, { isLoading: isRevokingCoHost }] =
    useRevokeClassCoHostMutation()
  const classCoHost =
    normalizeCoHost(classCoHostData)
  const coHostCandidates = React.useMemo(() => {
    const raw =
      classData?.students ?? classData?.members ?? classData?.enrollments ?? []
    const ownerIds = new Set(
      [
        classData?.teacherId,
        classData?.instructorId,
        classData?.teacher?.id,
        classData?.teacher?.accountId,
      ]
        .filter((v) => v != null)
        .map(String),
    )
    return (Array.isArray(raw) ? raw : [])
      .filter((s) => {
        const st = s?.status ?? s?.enrollmentStatus
        return st == null || Number(st) === 1
      })
      .map((s) => ({
        accountId: getMemberId(s),
        name: getMemberDisplayName(s),
        email: getMemberEmail(s),
      }))
      .filter((s) => s.accountId != null && !ownerIds.has(String(s.accountId)))
  }, [classData])

  if (isDetailLoading || (isDetailFetching && detailResponse === undefined)) {
    return (
      <LoadingSpinner className="flex justify-center items-center min-h-[400px]" />
    )
  }

  if (detailError || !id || !classData) {
    return (
      <div
        role="alert"
        className="bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900/60 text-red-700 dark:text-red-300 p-4 rounded-xl text-sm font-semibold flex flex-col items-start gap-3"
      >
        <span>
          {cd.loadFailed || "This class could not be loaded. Please try again."}
        </span>
        {id && (
          <button
            type="button"
            onClick={refetchDetail}
            className="rounded-xl bg-[#990011] hover:bg-[#b20a1c] dark:bg-[#B20514] dark:hover:bg-[#990011] px-4 py-2 text-xs font-bold text-white transition-colors"
          >
            {cd.retry || "Try again"}
          </button>
        )}
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-6 text-[#2e2e2e] dark:text-gray-100 w-full max-w-full min-w-0">
      {isDetailFetching && (
        <span role="status" className="sr-only">
          {cd.refreshing || "Refreshing class details"}
        </span>
      )}

      {!hasGradingDeepLink && (
        <>
          {/* ─── Breadcrumb ─── */}
          <Breadcrumb
            items={[
              {
                label: c.title || "Khóa học của tôi",
                onClick: () => navigate("/workspace/courses"),
              },
              ...(classData.courseId
                ? [
                  {
                    label: classData.courseName || "Khóa học",
                    onClick: () =>
                      navigate(
                        `/workspace/courses/details/${encodeURIComponent(String(classData.courseId))}`,
                      ),
                  },
                ]
                : []),
              {
                label: classData.name || "Chi tiết lớp học",
              },
            ]}
          />

          {/* ─── Page Heading & Header Actions ─── */}
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <h1 className="text-3xl font-black text-gray-950 dark:text-white tracking-tight">
              {classData.name || "Chi tiết lớp học"}
            </h1>

            <div className="flex flex-wrap items-center gap-3">
              {isClassroomOpenForRoom ? (
                <button
                  type="button"
                  onClick={focusClassroom}
                  title={
                    cd.popOutClassroomTooltip ||
                    "Opens classroom in a separate window"
                  }
                  className="h-10 px-5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-full flex items-center gap-2 transition-all active:scale-95 shadow-sm cursor-pointer"
                >
                  <Video size={14} className="text-white" />
                  <span>
                    {cd.returnToActiveClassroom || "Return to active classroom"}
                  </span>
                </button>
              ) : canPopOutClassroom ? (
                <button
                  type="button"
                  onClick={handleJoinClassRoom}
                  title={
                    cd.popOutClassroomTooltip ||
                    "Opens classroom in a separate window"
                  }
                  className="h-10 px-5 bg-white dark:bg-[#1A1A1A] border border-border dark:border-[#3F3F3F] text-gray-900 dark:text-white hover:bg-gray-50 dark:hover:bg-[#272727] font-bold text-xs rounded-full flex items-center gap-2 transition-all active:scale-95 shadow-sm cursor-pointer"
                >
                  <Video size={14} className="text-[#990011] dark:text-[#FF6B6B]" />
                  <span>
                    {cd.openInSeparateWindow || "Open in separate window"}
                  </span>
                </button>
              ) : null}

              {/* Trò chuyện button */}
              <button
                type="button"
                onClick={() =>
                  openClassChat({
                    classId: id,
                    chatGroupId: classData?.chatGroupId,
                    isTeacher: true,
                  })
                }
                className="h-10 px-5 bg-white dark:bg-[#1A1A1A] border border-[#990011] dark:border-[#FF6B6B] text-[#990011] dark:text-[#FF6B6B] hover:bg-red-50/50 dark:hover:bg-red-950/30 font-bold text-xs rounded-full flex items-center gap-2 transition-all active:scale-95 shadow-sm cursor-pointer"
              >
                <span>{c.student?.chat || "Chat"}</span>
                <MessageSquareText size={14} className="text-[#990011] dark:text-[#FF6B6B]" />
              </button>

              {/* Tạo bài button */}
              <button
                type="button"
                onClick={() => setShowCreatePostModal(true)}
                className="h-10 px-5 bg-[#990011] hover:bg-[#700000] dark:bg-[#B20514] dark:hover:bg-[#990011] text-white font-bold text-xs rounded-full flex items-center gap-2 transition-all active:scale-95 shadow-sm cursor-pointer"
              >
                <span>{cd.createPost || "Create Post"}</span>
                <Plus size={14} className="text-white" />
              </button>
            </div>
          </div>

          {/* ─── Navigation Tabs ─── */}
          <div className="w-full max-w-full min-w-0">
            <Tabs
              tabs={tabs}
              activeTab={activeTab}
              onChange={handleTabChange}
              fullWidth={false}
              className="border-b border-border/80 dark:border-[#3F3F3F] w-full"
            />
          </div>
        </>
      )}

      {/* ─── Tab Contents ─── */}
      <Suspense fallback={<TabLoadingFallback />}>
        {activeTab === "overview" && (
          <ClassOverviewTab
            classData={classData}
            isStudent={false}
            isEnrolled={true}
            language={language}
            cd={cd}
            id={id}
            navigate={navigate}
            showActionsDropdown={showActionsDropdown}
            setShowActionsDropdown={setShowActionsDropdown}
            onCompleteClass={handleCompleteClass}
            onCancelClassClick={() => setShowCancelClassModal(true)}
            isActionPending={isCompletingClass || isCancellingClass}
            formatCurrency={formatCurrency}
            getWeeklyScheduleText={getWeeklyScheduleText}
            upcomingSessionLabel={
              c.courseDetail?.upcomingSession || "Upcoming Session"
            }
            joinRoomLabel={c.joinRoom || "Join Room"}
            viewAllLabel={c.viewAll || "View All"}
            noUpcomingLabel={
              c.courseDetail?.noUpcoming || "No upcoming sessions"
            }
            createClassToScheduleLabel={
              c.courseDetail?.createClassToSchedule ||
              "Create a class to schedule your first session."
            }
            teachingTasksLabel={c.teachingTasks || "Teaching Tasks"}
            gradeAssignmentLabel={c.gradeAssignment || "Grade homework"}
            giveFeedbackLabel={c.giveFeedback || "Give feedback"}
            prepareLessonLabel={c.prepareLesson || "Prepare lesson plan"}
            onJoinRoom={handleJoinClassRoom}
            onTaskAction={() => navigate("/workspace/teaching-tasks")}
            onViewTasks={() => navigate("/workspace/teaching-tasks")}
            onManageSession={isTeacher ? openNextSession : undefined}
          />
        )}

        {activeTab === "members" && (
          <ClassMembersTab
            classData={classData}
            isStudent={false}
            isClassTeacher={isClassTeacher}
            coHost={classCoHost}
            coHostCandidates={coHostCandidates}
            isSavingCoHost={isAssigningCoHost || isUpdatingCoHost}
            isRevokingCoHost={isRevokingCoHost}
            onAssignCoHost={(body) =>
              assignClassCoHost({ classId: id, ...body }).unwrap()
            }
            onUpdateCoHost={(body) =>
              updateClassCoHost({ classId: id, ...body }).unwrap()
            }
            onRevokeCoHost={() => revokeClassCoHost(id).unwrap()}
            onInviteStudents={
              isClassTeacher
                ? () => handleTabChange("invite-friends")
                : undefined
            }
          />
        )}

        {activeTab === "lecture-hall" && (
          <ClassLectureHallPage id={id} isStudent={false} />
        )}

        {activeTab === "grading" && (
          <ClassGradingTab
            id={id}
            isStudent={false}
            language={language}
            cd={cd}
          />
        )}

        {activeTab === "invite-friends" && isClassTeacher && (
          <ClassInviteFriendsTab classData={classData} cd={cd} />
        )}

        {activeTab === "vouchers" && isClassTeacher && (
          <VouchersTab
            scope="class"
            classId={id}
            courseId={classData?.courseId || classData?.course?.id}
          />
        )}

        {activeTab === "recordings" && (
          isClassTeacher ? (
            <ClassRecordingsTab
              classId={id}
              classData={classData}
            />
          ) : (
            <StudentClassRecordingsTab
              classId={id}
              classData={classData}
            />
          )
        )}
      </Suspense>

      {/* Confirmation Modals */}
      <ConfirmationModal
        open={showCancelClassModal}
        onClose={() => {
          if (!isCancellingClass) setShowCancelClassModal(false)
        }}
        onConfirm={handleCancelClass}
        isPending={isCancellingClass}
        title={cd.cancelClass || "Cancel Class"}
        message={
          cd.confirmCancelClass || "Are you sure you want to cancel this class?"
        }
        confirmText={cd.cancelClass || "Cancel Class"}
        cancelText={c.createClass?.cancel || "Hủy"}
      />

      <CreatePostTypeModal
        open={showCreatePostModal}
        onClose={() => setShowCreatePostModal(false)}
        onSelect={(type) => {
          if (type === "exam") {
            navigate(
              `/workspace/courses/class/${encodeURIComponent(String(id))}/create-exam`,
            )
          } else {
            navigate(
              `/workspace/courses/class/${encodeURIComponent(String(id))}/create-assignment`,
            )
          }
        }}
      />

      <ClassSessionDetailModal
        open={Boolean(activeSession)}
        onClose={() => setActiveSession(null)}
        classId={activeSession?.classId}
        session={activeSession}
      />
    </div>
  )
}

export default ClassDetailPage

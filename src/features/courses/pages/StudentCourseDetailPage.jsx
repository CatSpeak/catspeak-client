import React, { useState, useEffect, useContext, useMemo } from "react"
import { useParams, useNavigate } from "react-router-dom"
import { ArrowLeft, BookOpen, Check, Globe, Share2, Video } from "lucide-react"
import { toast } from "react-hot-toast"
import { useLanguage } from "@/shared/context/LanguageContext"
import { useTimezone } from "@/shared/hooks/useTimezone"
import {
  useGetStudentCourseDetailQuery,
  useGetExploreCourseDetailQuery,
} from "@/store/api/coursesApi"
import { useCreatePrivateConversationMutation } from "@/store/api/social/conversationsApi"
import { useGetUserProfileQuery } from "@/store/api/userApi"
import { useAuth } from "@/features/auth"
import AuthModalContext from "@/shared/context/AuthModalContext"
import PageTitle from "@/shared/components/ui/PageTitle"
import IconButton from "@/shared/components/ui/buttons/IconButton"
import RenderHTML from "@/shared/components/ui/RenderHTML"
import { getLocalizedLanguageName } from "../data/courseFormOptions"
import {
  formatCurrencyVND,
  getSafeMediaUrl,
  defaultCourseThumbnail,
  getClassEnrollmentIssue,
} from "../utils/courseUtils"
import { copyShareLink } from "@/shared/utils/shareUtils"
import useRoleOverride from "../components/RoleSwitcher"
import StudentCourseDetailSkeleton from "../components/StudentCourseDetailSkeleton"

import GeneralSection from "./StudentCourseDetailPageElement/GeneralSection"
import TeacherInforCard from "./StudentCourseDetailPageElement/TeacherInforCard"
import CourseTab from "./StudentCourseDetailPageElement/CourseTab"

const StudentCourseDetailPage = () => {
  const { id } = useParams()
  const navigate = useNavigate()
  const { isStudent } = useRoleOverride()
  const { t } = useLanguage()
  const {
    formatDate,
    formatScheduleTime,
    formatScheduleDays,
  } = useTimezone()
  const c = useMemo(() => t.courses || {}, [t])
  const scd = useMemo(() => c.studentCourseDetail || {}, [c])
  const sc = useMemo(() => c.student || {}, [c])
  const ui = c.workspaceUi || {}
  const { isAuthenticated } = useAuth()
  const authModalCtx = useContext(AuthModalContext)

  const isExploreRoute = window.location.pathname.includes("/explore-courses")
  const isWorkspace = window.location.pathname.startsWith("/workspace")
  const exploreHomePath = isWorkspace
    ? "/workspace/explore-courses"
    : "/explore-courses"

  // Fetch course details (Use public explore endpoint on explore route)
  const exploreQuery = useGetExploreCourseDetailQuery(id, {
    skip: !id || !isExploreRoute,
  })
  const studentQuery = useGetStudentCourseDetailQuery(id, {
    skip: !id || isExploreRoute,
  })

  const courseDetail = isExploreRoute
    ? exploreQuery.currentData
    : studentQuery.currentData || exploreQuery.currentData

  const isLoading = isExploreRoute
    ? exploreQuery.isLoading
    : studentQuery.isLoading
  const isFetching = isExploreRoute
    ? exploreQuery.isFetching
    : studentQuery.isFetching
  const error = isExploreRoute ? exploreQuery.error : studentQuery.error
  const refetch = isExploreRoute ? exploreQuery.refetch : studentQuery.refetch

  // State
  const [expandedClassIds, setExpandedClassIds] = useState({})
  const [linkCopied, setLinkCopied] = useState(false)
  const [enrollingClassId, setEnrollingClassId] = useState(null)
  const [selectedTab, setActiveTab] = useState(null)

  const [createPrivateConversation] = useCreatePrivateConversationMutation()

  const handleCopyLink = async () => {
    const shareUrl = `${window.location.origin}/explore-courses/details/${id}`
    const ok = await copyShareLink({
      url: shareUrl,
      successMessage: scd.linkCopied || "Link copied!",
      errorMessage: scd.linkCopyFailed || "Failed to copy link",
    })
    if (ok) {
      setLinkCopied(true)
      setTimeout(() => setLinkCopied(false), 2000)
    }
  }

  const doEnroll = async (classId) => {
    setEnrollingClassId(classId)
    const basePath = isWorkspace ? "/workspace" : ""
    navigate(`${basePath}/explore-courses/class/${classId}/checkout`)
  }

  const handleClassRegister = (cls) => {
    if (isAuthenticated) {
      doEnroll(cls.id)
    } else if (authModalCtx?.openAuthModal) {
      authModalCtx.openAuthModal("login", window.location.pathname)
    } else {
      toast.error(scd.loginToEnroll || sc.loginToEnroll || "Vui lòng đăng nhập để đăng ký lớp học.")
    }
  }

  const getClassButton = (cls) => {
    if (cls.enrolledInCourse) {
      return {
        key: "in_course",
        label: scd.alreadyEnrolledInCourse || sc.alreadyEnrolledInCourse || "Đã đăng ký khóa này",
        disabled: true,
      }
    }

    const issue = getClassEnrollmentIssue({ classData: cls })
    if (issue === "full")
      return {
        key: "full",
        label: scd.classFull || sc.classFull || "Đã đủ học viên",
        disabled: true,
      }
    if (issue === "closed" || issue === "started")
      return {
        key: issue,
        label: scd.enrollmentClosed || sc.enrollmentClosed || "Đã đóng đăng ký",
        disabled: true,
      }
    if (issue === "upcoming")
      return {
        key: "upcoming",
        label: scd.upcomingStatus || sc.upcomingStatus || "Chưa mở đăng ký",
        disabled: true,
      }
    if (issue === "unavailable")
      return {
        key: "unavailable",
        label: scd.enrollmentUnavailable || sc.enrollmentUnavailable || "Chưa mở đăng ký",
        disabled: true,
      }

    return { key: "open", label: scd.register || sc.register || "Đăng ký", disabled: false }
  }

  const isRecord = (value) =>
    value !== null && typeof value === "object" && !Array.isArray(value)
  const rawCourse =
    isRecord(courseDetail) && courseDetail.id ? courseDetail : null
  const classes = useMemo(
    () =>
      Array.isArray(rawCourse?.classes)
        ? rawCourse.classes.filter((cls) => isRecord(cls) && cls.id)
        : [],
    [rawCourse],
  )
  const teacher = isRecord(rawCourse?.teacher) ? rawCourse.teacher : {}

  const upcomingClasses = useMemo(() => {
    return classes.filter((cls) => {
      const issue = getClassEnrollmentIssue({ classData: cls })
      return issue === "upcoming" || cls.status?.toUpperCase() === "UPCOMING"
    })
  }, [classes])

  const closedClasses = useMemo(() => {
    return classes.filter((cls) => {
      const issue = getClassEnrollmentIssue({ classData: cls })
      return (
        issue === "closed" ||
        issue === "started" ||
        ["CLOSED", "ARCHIVED", "COMPLETED", "CANCELLED"].includes(
          cls.status?.toUpperCase(),
        )
      )
    })
  }, [classes])

  const openClasses = useMemo(() => {
    const upcomingIds = new Set(upcomingClasses.map((cls) => cls.id))
    const closedIds = new Set(closedClasses.map((cls) => cls.id))
    return classes.filter(
      (cls) => !upcomingIds.has(cls.id) && !closedIds.has(cls.id),
    )
  }, [classes, upcomingClasses, closedClasses])

  const classGroups = { open: openClasses, upcoming: upcomingClasses, closed: closedClasses }
  const activeTab = selectedTab || Object.keys(classGroups).find((tab) => classGroups[tab].length)
  const displayedClasses = classGroups[activeTab] || []

  const courseDetailTabs = useMemo(() => [
    {
      value: "open",
      label: (scd.tabOpenClasses || "Đang mở đăng ký ({{count}})").replace("{{count}}", String(openClasses.length)),
    },
    {
      value: "upcoming",
      label: (scd.tabUpcomingClasses || "Chưa mở đăng ký ({{count}})").replace("{{count}}", String(upcomingClasses.length)),
    },
    {
      value: "closed",
      label: (scd.tabClosedClasses || "Đã đóng đăng ký ({{count}})").replace("{{count}}", String(closedClasses.length)),
    },
  ], [scd, openClasses.length, upcomingClasses.length, closedClasses.length])

  const { data: profileResponse } = useGetUserProfileQuery(undefined, {
    skip: !isWorkspace,
  })
  const profile = profileResponse?.data || profileResponse || {}
  const currentUserId = (profile.accountId ?? profile.id ?? "").toString()

  const isOwner = Boolean(
    currentUserId &&
    [rawCourse?.teacherId, rawCourse?.instructorId, teacher?.id].some(
      (ownerId) => ownerId != null && String(ownerId) === currentUserId,
    ),
  )

  useEffect(() => {
    // Only redirect if they are the owner AND they are currently in Teacher mode.
    if (isOwner && id && isWorkspace && !isStudent) {
      navigate(`/workspace/courses/details/${id}${window.location.search}`, {
        replace: true,
      })
    }
  }, [isOwner, id, isWorkspace, navigate, isStudent])

  const toggleClassExpand = (classId) => {
    setExpandedClassIds((prev) => ({
      ...prev,
      [classId]: !prev[classId],
    }))
  }

  const handleContactTeacher = async () => {
    if (!isAuthenticated) {
      if (authModalCtx?.openAuthModal) {
        authModalCtx.openAuthModal("login", window.location.pathname)
      }
      return
    }
    const teacherId = teacher.accountId || teacher.id
    if (!teacherId) {
      toast.error(scd.chatOpenFailed || "Không thể mở hộp thoại.")
      return
    }
    try {
      const conversation = await createPrivateConversation(teacherId).unwrap()
      const convId =
        conversation?.id ??
        conversation?.conversationId ??
        conversation?.data?.id
      if (convId) {
        navigate(`/chat/${encodeURIComponent(String(convId))}`)
      } else {
        toast.error(scd.chatOpenFailed || "Không thể mở hộp thoại.")
      }
    } catch {
      toast.error(scd.chatOpenFailed || "Không thể mở hộp thoại.")
    }
  }

  if (isLoading || (isFetching && courseDetail === undefined)) {
    return <StudentCourseDetailSkeleton isWorkspace={isWorkspace} />
  }

  // ISS-73: distinguish a genuinely missing course (404) from transient
  // network/server errors so guests do not see a misleading "try again" card.
  const isNotFound =
    error?.status === 404 ||
    error?.originalStatus === 404 ||
    (!error && courseDetail !== undefined && !rawCourse)

  if (isNotFound) {
    return (
      <div className="mx-auto flex max-w-4xl flex-col items-center gap-4 px-4 py-20 text-center">
        <div className="flex h-16 w-16 items-center justify-center rounded-full bg-rose-100 text-xl font-bold text-[#b20a1c] dark:bg-rose-950/40 dark:text-[#FF6B6B]">
          !
        </div>
        <h2 className="text-2xl font-bold text-slate-900 dark:text-white">
          {scd.courseNotFoundTitle || "Không tìm thấy thông tin khóa học"}
        </h2>
        <p className="max-w-md text-sm text-slate-500 dark:text-gray-400">
          {scd.courseNotFoundDesc ||
            "Khóa học có thể đã bị xóa hoặc đường dẫn không hợp lệ. Hãy khám phá các khóa học khác."}
        </p>
        <button
          type="button"
          onClick={() => navigate(exploreHomePath)}
          className="mt-2 cursor-pointer rounded-2xl bg-[#b20a1c] px-6 py-3 text-sm font-bold text-white shadow-md transition-colors hover:bg-[#960817] dark:bg-[#B20514] dark:hover:bg-[#990011]"
        >
          {scd.exploreOtherCourses || "Khám phá các khóa học khác"}
        </button>
      </div>
    )
  }

  if (error || (courseDetail !== undefined && !rawCourse)) {
    return (
      <div
        role="alert"
        className="bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900/60 text-red-700 dark:text-red-300 p-4 rounded-xl text-sm font-semibold flex flex-col items-start gap-3"
      >
        <span>
          {scd.courseLoadFailed ||
            "This course could not be loaded. Please try again."}
        </span>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={refetch}
            className="rounded-full bg-[#990011] hover:bg-[#b20a1c] dark:bg-[#B20514] dark:hover:bg-[#990011] px-4 py-2 text-xs font-black text-white transition-colors cursor-pointer"
          >
            {scd.retry || "Try again"}
          </button>
          <button
            type="button"
            onClick={() => navigate(exploreHomePath)}
            className="rounded-full border border-red-300 dark:border-red-800 px-4 py-2 text-xs font-black transition-colors hover:bg-red-100 dark:hover:bg-red-950/50 cursor-pointer"
          >
            {scd.backToCatalog || "Quay lại danh mục"}
          </button>
        </div>
      </div>
    )
  }

  if (!rawCourse) {
    return (
      <div
        role="status"
        className="p-8 text-center text-sm font-semibold text-gray-500 dark:text-gray-400"
      >
        {scd.courseUnavailable || "Course details are unavailable."}
      </div>
    )
  }

  // Data helpers
  const courseTitle = rawCourse.name || rawCourse.title
  const backLabel = t.back || t.common?.back || "Quay lại"
  const shareLabel = scd.shareCourse || "Chia sẻ khóa học"
  const classesLabel = scd.classesHeading || "Lớp học"
  const instructorLabel = c.instructorLabel || "Giảng viên"
  const description = typeof rawCourse.description === "string" ? rawCourse.description.trim() : ""
  const classCount = rawCourse.classCount ?? classes.length
  const courseFacts = [
    {
      id: "classes",
      icon: BookOpen,
      text: (c.classCount || "{{count}} lớp").replace("{{count}}", String(classCount)),
    },
    {
      id: "format",
      icon: Video,
      text: rawCourse.teachingMethod || sc.onlineClassroom || scd.defaultOnlineClassroom || "Phòng học trực tuyến Cat Speak",
    },
    {
      id: "language",
      icon: Globe,
      label: scd.language || "Ngôn ngữ",
      text: getLocalizedLanguageName(rawCourse.languageName || rawCourse.language, t),
    },
  ]
  const teacherAvatarUrl = getSafeMediaUrl(
    teacher.avatarImageUrl || teacher.avatar || teacher.avatarUrl,
  )

  return (
    <div
      className={`flex flex-col bg-primaryBg text-[#2e2e2e] dark:bg-[#0F0F0F] dark:text-gray-100 ${isWorkspace ? "" : "pb-24"}`}
    >
      {isFetching && (
        <span className="sr-only" role="status">
          {scd.refreshing || "Refreshing course details"}
        </span>
      )}

      <GeneralSection
        thumbnailUrl={getSafeMediaUrl(rawCourse.thumbnailUrl)}
        defaultCourseThumbnail={defaultCourseThumbnail}
      >
        <div className="flex items-center justify-between gap-4">
          <IconButton
            variant="secondary"
            title={backLabel}
            aria-label={backLabel}
            onClick={() => navigate(isExploreRoute ? exploreHomePath : "/workspace/learning")}
          >
            <ArrowLeft aria-hidden="true" />
          </IconButton>
          <IconButton
            variant="secondary"
            title={shareLabel}
            aria-label={shareLabel}
            onClick={handleCopyLink}
          >
            {linkCopied ? (
              <Check aria-hidden="true" className="text-green-600 dark:text-green-400" />
            ) : (
              <Share2 aria-hidden="true" />
            )}
          </IconButton>
        </div>
        <PageTitle className="line-clamp-none break-words [text-shadow:0_1px_4px_rgba(255,255,255,0.85)] dark:[text-shadow:0_1px_4px_rgba(0,0,0,0.85)]">
          {courseTitle}
        </PageTitle>
      </GeneralSection>
      <div className="mx-auto flex w-full max-w-5xl flex-col gap-8 p-4">
        <section className="flex min-w-0 flex-col gap-4">
          {description && (
            <RenderHTML html={description} className="break-words text-base text-gray-700 dark:text-gray-200" />
          )}
          <ul className="grid gap-1">
            {courseFacts
              .filter(({ text }) => text)
              .map(({ id, icon, label, text }) => {
                const Icon = icon
                return (
                  <li key={id} className="flex min-w-0 items-start gap-2 text-sm text-secondary dark:text-[#AAAAAA]">
                    <Icon aria-hidden="true" size={18} className="shrink-0" />
                    <span className="[overflow-wrap:anywhere]">
                      {label && <span className="sr-only">{label} </span>}
                      {text}
                    </span>
                  </li>
                )
              })}
          </ul>
        </section>
        <TeacherInforCard
          teacher={teacher}
          teacherAvatarUrl={teacherAvatarUrl}
          instructorLabel={instructorLabel}
          rawCourse={rawCourse}
          classes={classes}
          scd={scd}
          handleContactTeacher={handleContactTeacher}
          navigate={navigate}
        />
        <section className="flex min-w-0 flex-col gap-4">
          <h2 className="sr-only">{classesLabel}</h2>
          <CourseTab
            courseDetailTabs={courseDetailTabs}
            activeTab={activeTab}
            setActiveTab={setActiveTab}
            rawCourse={rawCourse}
            hasClasses={classes.length > 0}
            displayedClasses={displayedClasses}
            expandedClassIds={expandedClassIds}
            toggleClassExpand={toggleClassExpand}
            getClassButton={getClassButton}
            enrollingClassId={enrollingClassId}
            handleClassRegister={handleClassRegister}
            formatDate={formatDate}
            formatScheduleTime={formatScheduleTime}
            formatScheduleDays={formatScheduleDays}
            formatCurrencyVND={formatCurrencyVND}
            navigate={navigate}
            c={c}
            sc={sc}
            scd={scd}
            ui={ui}
          />
        </section>
      </div>
    </div>
  )
}

export default StudentCourseDetailPage

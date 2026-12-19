import React, { useState, useEffect, useContext, useMemo } from "react"
import { useParams, useNavigate, useLocation } from "react-router-dom"
import { exploreBackState, goBackToExploreOrigin } from "../utils/exploreBackNavigation"
import { ArrowLeft, BookOpen, Check, Globe, SearchX, Share2, Video } from "lucide-react"
import { toast } from "react-hot-toast"
import { useLanguage } from "@/shared/context/LanguageContext"
import { useTimezone } from "@/shared/hooks/useTimezone"
import {
  useGetStudentCourseDetailQuery,
  useGetExploreCourseDetailQuery,
} from "@/store/api/coursesApi"
import { useGetUserProfileQuery } from "@/store/api/userApi"
import { useAuth } from "@/features/auth"
import AuthModalContext from "@/shared/context/AuthModalContext"
import PageTitle from "@/shared/components/ui/PageTitle"
import IconButton from "@/shared/components/ui/buttons/IconButton"
import PillButton from "@/shared/components/ui/buttons/PillButton"
import EmptyState from "@/shared/components/ui/indicators/EmptyState"
import RenderHTML from "@/shared/components/ui/RenderHTML"
import { getLocalizedLanguageName } from "../data/courseFormOptions"
import {
  formatCurrencyVND,
  getClassEnrollmentIssue,
} from "../utils/courseUtils"
import { copyShareLink } from "@/shared/utils/shareUtils"
import useRoleOverride from "../components/RoleSwitcher"
import StudentCourseDetailSkeleton from "../components/StudentCourseDetailSkeleton"

import CourseDetailHeroShell from "../components/CourseDetailHeroShell"
import CourseDetailBackdrop from "../components/CourseDetailBackdrop"
import PublicClassInstructor from "../components/public-class/PublicClassInstructor"
import CourseDetailError from "../components/CourseDetailError"
import useContactTeacher from "../hooks/useContactTeacher"
import CourseTab from "./StudentCourseDetailPageElement/CourseTab"

const StudentCourseDetailPage = () => {
  const { id } = useParams()
  const navigate = useNavigate()
  const location = useLocation()
  const { isStudent } = useRoleOverride()
  const { t } = useLanguage()
  const { formatDate, formatScheduleTime, formatScheduleDays } = useTimezone()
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
  const handleCatalogBack = () =>
    goBackToExploreOrigin(navigate, location, exploreHomePath)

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

  const { contactTeacher, isContacting } = useContactTeacher()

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
    if (enrollingClassId != null) return
    setEnrollingClassId(classId)
    const basePath = isWorkspace ? "/workspace" : ""
    try {
      await navigate(`${basePath}/explore-courses/class/${classId}/checkout`, { state: exploreBackState })
    } finally {
      setEnrollingClassId(null)
    }
  }

  const handleClassRegister = (cls) => {
    if (isAuthenticated) {
      doEnroll(cls.id)
    } else if (authModalCtx?.openAuthModal) {
      authModalCtx.openAuthModal("login", window.location.pathname)
    } else {
      toast.error(
        scd.loginToEnroll ||
          sc.loginToEnroll ||
          "Vui lòng đăng nhập để đăng ký lớp học.",
      )
    }
  }

  const getClassButton = (cls) => {
    if (cls.enrolledInCourse) {
      return {
        key: "in_course",
        label:
          scd.alreadyEnrolledInCourse ||
          sc.alreadyEnrolledInCourse ||
          "Đã đăng ký khóa này",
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
        label:
          scd.enrollmentUnavailable ||
          sc.enrollmentUnavailable ||
          "Chưa mở đăng ký",
        disabled: true,
      }

    return {
      key: "open",
      label: scd.register || sc.register || "Đăng ký",
      disabled: false,
    }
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

  const classGroups = {
    open: openClasses,
    upcoming: upcomingClasses,
    closed: closedClasses,
  }
  const activeTab =
    selectedTab ||
    Object.keys(classGroups).find((tab) => classGroups[tab].length)
  const displayedClasses = classGroups[activeTab] || []

  const courseDetailTabs = useMemo(
    () => [
      {
        value: "open",
        label: (scd.tabOpenClasses || "Đang mở đăng ký ({{count}})").replace(
          "{{count}}",
          String(openClasses.length),
        ),
      },
      {
        value: "upcoming",
        label: (
          scd.tabUpcomingClasses || "Chưa mở đăng ký ({{count}})"
        ).replace("{{count}}", String(upcomingClasses.length)),
      },
      {
        value: "closed",
        label: (scd.tabClosedClasses || "Đã đóng đăng ký ({{count}})").replace(
          "{{count}}",
          String(closedClasses.length),
        ),
      },
    ],
    [scd, openClasses.length, upcomingClasses.length, closedClasses.length],
  )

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
      <EmptyState
        variant="page"
        fullPage
        icon={SearchX}
        message={scd.courseNotFoundTitle || "Không tìm thấy thông tin khóa học"}
        description={scd.courseNotFoundDesc || "Khóa học có thể đã bị xóa hoặc đường dẫn không hợp lệ."}
        action={
          <PillButton className="mt-4" onClick={handleCatalogBack}>
            {scd.backToCatalog || "Quay lại danh mục"}
          </PillButton>
        }
      />
    )
  }

  if (error || (courseDetail !== undefined && !rawCourse)) {
    return (
      <CourseDetailError
        title={scd.courseLoadFailed || "This course could not be loaded. Please try again."}
        onRetry={refetch}
        retryLabel={scd.retry || "Try again"}
        onBack={handleCatalogBack}
        backLabel={scd.backToCatalog || "Quay lại danh mục"}
      />
    )
  }

  if (!rawCourse) {
    return (
      <EmptyState
        variant="page"
        fullPage
        icon={SearchX}
        message={scd.courseUnavailable || "Course details are unavailable."}
      />
    )
  }

  // Data helpers
  const courseTitle = rawCourse.name || rawCourse.title
  const backLabel = t.back || t.common?.back || "Quay lại"
  const shareLabel = scd.shareCourse || "Chia sẻ khóa học"
  const classesLabel = scd.classesHeading || "Lớp học"
  const description =
    typeof rawCourse.description === "string"
      ? rawCourse.description.trim()
      : ""
  const classCount = rawCourse.classCount ?? classes.length
  const courseFacts = [
    {
      id: "classes",
      icon: BookOpen,
      text: (c.classCount || "{{count}} lớp").replace(
        "{{count}}",
        String(classCount),
      ),
    },
    {
      id: "format",
      icon: Video,
      text:
        rawCourse.teachingMethod ||
        sc.onlineClassroom ||
        scd.defaultOnlineClassroom ||
        "Phòng học trực tuyến Cat Speak",
    },
    {
      id: "language",
      icon: Globe,
      label: scd.language || "Ngôn ngữ",
      text: getLocalizedLanguageName(
        rawCourse.languageName || rawCourse.language,
        t,
      ),
    },
  ]
  return (
    <div
      className={`relative isolate min-h-screen bg-primaryBg pb-12 text-slate-900 dark:bg-[#0F0F0F] dark:text-gray-100 ${isWorkspace ? "-mx-4 sm:-mx-6 -mt-4 sm:-mt-6" : ""}`}
    >
      <CourseDetailBackdrop thumbnailUrl={rawCourse.thumbnailUrl} />
      {isFetching && (
        <span className="sr-only" role="status">
          {scd.refreshing || "Refreshing course details"}
        </span>
      )}

      <CourseDetailHeroShell>
        {/* Back and share actions */}
        <div className="flex min-w-0 items-center gap-1">
          <IconButton
            variant="secondary"
            title={backLabel}
            aria-label={backLabel}
              onClick={() => {
              if (isExploreRoute) handleCatalogBack()
              else navigate("/workspace/learning")
              }}
            className="focus-visible:ring-2 focus-visible:ring-current"
          >
            <ArrowLeft aria-hidden="true" />
          </IconButton>
          <IconButton
            variant="secondary"
            title={shareLabel}
            aria-label={shareLabel}
            onClick={handleCopyLink}
            className="ml-auto focus-visible:ring-2 focus-visible:ring-current"
          >
            {linkCopied ? (
              <Check aria-hidden="true" />
            ) : (
              <Share2 aria-hidden="true" />
            )}
          </IconButton>
        </div>
        {/* Course title, description, and key facts */}
        <PageTitle className="min-w-0 line-clamp-none break-words">
          {courseTitle}
        </PageTitle>
        {description && (
          <section id="about" className="min-w-0 scroll-mt-24">
            <RenderHTML
              html={description}
              className="break-words text-base text-black dark:text-white"
            />
          </section>
        )}
        <ul className="flex min-w-0 flex-col text-sm text-secondary dark:text-[#AAAAAA]">
          {courseFacts
            .filter(({ text }) => text)
            .map(({ id, icon, label, text }) => {
              const Icon = icon
              return (
                <li key={id} className="flex min-w-0 items-start gap-2">
                  <Icon aria-hidden="true" size={18} className="shrink-0" />
                  <span className="[overflow-wrap:anywhere]">
                    {label && <span className="sr-only">{label} </span>}
                    {text}
                  </span>
                </li>
              )
            })}
        </ul>
      </CourseDetailHeroShell>
      <div className="mx-auto flex w-full max-w-5xl flex-col gap-8 p-4">
        <PublicClassInstructor
          teacher={teacher}
          onContact={contactTeacher}
          isContacting={isContacting}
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

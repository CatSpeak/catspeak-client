import React, { useContext, useState } from "react"
import { useParams, useNavigate, useLocation } from "react-router-dom"
import { exploreBackState, goBackToExploreOrigin } from "../utils/exploreBackNavigation"
import { toast } from "react-hot-toast"
import { SearchX } from "lucide-react"
import { useAuth } from "@/features/auth"
import AuthModalContext from "@/shared/context/AuthModalContext"
import { useLanguage } from "@/shared/context/LanguageContext"
import EmptyState from "@/shared/components/ui/indicators/EmptyState"
import PillButton from "@/shared/components/ui/buttons/PillButton"
import { useGetExploreClassDetailQuery } from "@/store/api/coursesApi"
import {
  getClassEnrollmentIssue,
  getClassEnrollmentIssueMessage,
} from "../utils/courseUtils"

import PublicClassHero from "../components/public-class/PublicClassHero"
import CourseDetailBackdrop from "../components/CourseDetailBackdrop"
import CourseDetailError from "../components/CourseDetailError"
import StudentCourseDetailSkeleton from "../components/StudentCourseDetailSkeleton"
import PublicClassInstructor from "../components/public-class/PublicClassInstructor"
import PublicClassEnrollmentRow from "../components/public-class/PublicClassEnrollmentRow"
import PublicClassScheduleCard from "../components/public-class/PublicClassScheduleCard"
import useContactTeacher from "../hooks/useContactTeacher"

const PublicClassDetailPage = () => {
  const { t } = useLanguage()
  const c = t.courses || {}
  const pc = c.publicClass || {}

  const { id } = useParams()
  const navigate = useNavigate()
  const location = useLocation()
  const { isAuthenticated } = useAuth()
  const authModalCtx = useContext(AuthModalContext)
  const { contactTeacher, isContacting } = useContactTeacher()
  const [isEnrolling, setIsEnrolling] = useState(false)

  const isWorkspace = location.pathname.startsWith("/workspace")

  const handleBack = () =>
    goBackToExploreOrigin(navigate, location, `${isWorkspace ? "/workspace" : ""}/explore-courses?type=classes`)

  // Fetch Class Detail
  const {
    currentData: classResponse,
    isLoading,
    isFetching,
    error,
    refetch,
  } = useGetExploreClassDetailQuery(id, { skip: !id })

  const classData =
    classResponse &&
    typeof classResponse === "object" &&
    !Array.isArray(classResponse) &&
    classResponse.id
      ? classResponse
      : null

  const isEnrolled = classData?.isEnrolled === true
  const enrolledInCourse = classData?.enrolledInCourse === true

  const enrollmentIssue = isEnrolled
    ? null
    : getClassEnrollmentIssue({ classData })
  const isUpcoming =
    enrollmentIssue === "upcoming" ||
    String(classData?.status || "").toUpperCase() === "UPCOMING"

  // Handle Enrollment Action
  const handleEnrollAction = async () => {
    if (isEnrolling) return

    if (isEnrolled) {
      navigate(`/workspace/learning/class/${id}`)
      return
    }

    if (enrolledInCourse) {
      toast.error(
        pc.alreadyEnrolledInCourse ||
          c.studentCourseDetail?.alreadyEnrolledInCourse ||
          "Đã đăng ký khóa này",
      )
      return
    }

    if (isUpcoming || enrollmentIssue === "upcoming") {
      toast.error(
        pc.upcomingNotice || getClassEnrollmentIssueMessage("upcoming", pc),
      )
      return
    }

    if (enrollmentIssue === "full") {
      toast.error(pc.classFull || getClassEnrollmentIssueMessage("full", pc))
      return
    }

    if (enrollmentIssue === "closed") {
      toast.error(
        pc.enrollmentClosed || getClassEnrollmentIssueMessage("closed", pc),
      )
      return
    }

    if (enrollmentIssue) {
      toast.error(getClassEnrollmentIssueMessage(enrollmentIssue, pc))
      return
    }

    if (!isAuthenticated) {
      if (authModalCtx?.openAuthModal) {
        authModalCtx.openAuthModal("login", location.pathname)
      } else {
        toast.error("Vui lòng đăng nhập để đăng ký lớp học.")
      }
      return
    }

    const basePath = isWorkspace ? "/workspace" : ""
    setIsEnrolling(true)
    try {
      await navigate(`${basePath}/explore-courses/class/${id}/checkout`, { state: exploreBackState })
    } finally {
      setIsEnrolling(false)
    }
  }

  if (isLoading || (isFetching && classResponse === undefined)) {
    return <StudentCourseDetailSkeleton isWorkspace={isWorkspace} isClass />
  }

  const isNotFound =
    error?.status === 404 ||
    error?.originalStatus === 404 ||
    (!error && !classData)

  if (isNotFound) {
    return (
      <EmptyState
        variant="page"
        fullPage
        icon={SearchX}
        message={pc.notFoundTitle || "Không tìm thấy thông tin lớp học"}
        description={pc.notFoundDesc || "Lớp học có thể đã bị xóa hoặc đường dẫn không hợp lệ."}
        action={
          <PillButton className="mt-4" onClick={handleBack}>
            {pc.backToCatalog || "Quay lại danh mục"}
          </PillButton>
        }
      />
    )
  }

  if (error || !classData) {
    return (
      <CourseDetailError
        title={pc.loadErrorTitle || "Không thể tải thông tin lớp học"}
        description={pc.loadErrorDesc || "Đã xảy ra lỗi khi tải dữ liệu. Vui lòng thử lại."}
        onRetry={refetch}
        retryLabel={pc.retry || "Thử lại"}
        onBack={handleBack}
        backLabel={pc.backToCatalog || "Quay lại danh mục"}
      />
    )
  }

  return (
    <>
      <div
        className={`relative isolate min-h-screen bg-primaryBg pb-12 text-slate-900 dark:bg-[#0F0F0F] dark:text-gray-100 ${
          isWorkspace ? "-mx-4 sm:-mx-6 -mt-4 sm:-mt-6" : ""
        }`}
      >
        <CourseDetailBackdrop thumbnailUrl={classData.thumbnailUrl} />
        {/* Hero Section */}
        <PublicClassHero classData={classData} onBack={handleBack} />

        <div className="mx-auto flex w-full max-w-5xl flex-col gap-8 p-4">
          {/* Tuition and enrollment */}
          <div className="rounded-xl border border-border bg-white p-4 min-h-14 dark:border-darkBorder dark:bg-[#1A1A1A]">
            <PublicClassEnrollmentRow
              classData={classData}
              isEnrolled={isEnrolled}
              enrolledInCourse={enrolledInCourse}
              isUpcoming={isUpcoming}
              isEnrolling={isEnrolling}
              onEnroll={handleEnrollAction}
            />
          </div>
          <PublicClassInstructor
            teacher={classData.teacher}
            onContact={contactTeacher}
            isContacting={isContacting}
          />
          <PublicClassScheduleCard classData={classData} />
        </div>
      </div>
    </>
  )
}

export default PublicClassDetailPage

import { useEffect, useState } from "react"
import { Link, Navigate, Outlet, useParams } from "react-router-dom"
import { useAuth } from "@/features/auth"
import { useLazyGetClassDetailQuery, useLazyGetStudentClassDetailQuery } from "@/store/api/coursesApi"
import { useLanguage } from "@/shared/context/LanguageContext"
import { LoadingSpinner } from "@/shared/components/ui/indicators"

const ClassUnavailablePanel = ({ title, description, actionLabel, children }) => (
  <div
    role="status"
    className="flex flex-col items-start gap-3 rounded-xl border border-border dark:border-[#3F3F3F] bg-white dark:bg-[#1A1A1A] p-4 text-sm text-gray-800 dark:text-gray-200"
  >
    <h2 className="text-base font-bold text-[#14171F] dark:text-white">{title}</h2>
    <p className="max-w-xl leading-relaxed text-gray-600 dark:text-gray-300">{description}</p>
    {children}
    {actionLabel && (
      <Link
        to="/workspace/explore-courses"
        className="rounded-xl bg-cath-red-700 hover:bg-cath-red-800 px-4 py-2 text-xs font-bold text-white transition-colors"
      >
        {actionLabel}
      </Link>
    )}
  </div>
)

// Keep private screens unmounted until access to this particular class is known.
// A teacher role or a platform subscription alone does not grant classroom access.
const ClassroomAccessGuard = ({ children, instructorView = false }) => {
  const { id, classId } = useParams()
  const requestedClassId = id ?? classId
  const { user, isAuthenticated } = useAuth()
  const { t } = useLanguage()
  const labels = t.courses?.studentCourseDetail || {}
  const studentQuery = useLazyGetStudentClassDetailQuery()
  const teacherQuery = useLazyGetClassDetailQuery()
  // Instructor details also support finished classes, which student details reject.
  const [loadClass, {
    currentData: classData,
    originalArgs,
    isLoading,
    isFetching,
    isUninitialized,
    error,
    refetch,
  }] = instructorView ? teacherQuery : studentQuery

  const [verifiedGuardKey, setVerifiedGuardKey] = useState(null)
  const currentGuardKey = `${instructorView ? "teacher" : "student"}:${requestedClassId ?? ""}`

  useEffect(() => {
    if (!requestedClassId || !isAuthenticated) return
    // Revalidate on entry, class changes, and API cache resets (e.g. role switching).
    // RTK Query manages the lazy subscription's cleanup on unmount.
    if (isUninitialized || originalArgs !== requestedClassId) {
      loadClass(requestedClassId)
    }
  }, [requestedClassId, isAuthenticated, isUninitialized, originalArgs, loadClass])

  const accountId = user?.accountId ?? user?.id
  const isInstructor = Boolean(
    accountId != null &&
      classData &&
      [
        classData.instructorId,
        classData.instructor?.id,
        classData.teacherId,
        classData.teacher?.accountId,
        classData.teacher?.id,
      ].some((ownerId) => ownerId != null && String(ownerId) === String(accountId)),
  )

  const matchesRequestedClass = Boolean(
    requestedClassId &&
      originalArgs === requestedClassId &&
      classData?.id &&
      String(classData.id) === String(requestedClassId) &&
      !error,
  )
  const isAuthorizedForClass = Boolean(
    isAuthenticated &&
      matchesRequestedClass &&
      (isInstructor || (!instructorView && classData.isEnrolled === true)),
  )

  if (!isAuthenticated || error) {
    if (verifiedGuardKey !== null) {
      setVerifiedGuardKey(null)
    }
  } else if (!isLoading && !isFetching && !isUninitialized && matchesRequestedClass) {
    const nextKey = isAuthorizedForClass ? currentGuardKey : null
    if (verifiedGuardKey !== nextKey) {
      setVerifiedGuardKey(nextKey)
    }
  }

  if (!requestedClassId || !isAuthenticated) {
    return <Navigate to="/workspace/explore-courses" replace />
  }

  const hasVerifiedCurrentClass =
    verifiedGuardKey === currentGuardKey &&
    originalArgs === requestedClassId &&
    Boolean(classData?.id) &&
    String(classData.id) === String(requestedClassId) &&
    !error

  // Revalidate cached enrollment before mounting content, including on re-entry,
  // while keeping an already-verified class mounted during background refetches.
  if (
    isLoading ||
    isUninitialized ||
    originalArgs !== requestedClassId ||
    (isFetching && !hasVerifiedCurrentClass)
  ) {
    return <LoadingSpinner className="flex min-h-[400px] items-center justify-center" />
  }

  const publicClassPath = `/workspace/explore-courses/class/${encodeURIComponent(requestedClassId)}`
  const unavailableTitle =
    labels.courseUnavailableTitle || "This course is no longer available"
  const unavailableDesc =
    labels.courseUnavailableDesc ||
    "The course or classroom may have been removed, or it is no longer accessible. Explore other courses instead."
  const backToCatalogLabel = labels.backToCatalog || "Back to catalog"
  const classStatus = String(classData?.status || "").trim().toUpperCase()

  if (error?.status === 404) {
    return (
      <ClassUnavailablePanel
        title={unavailableTitle}
        description={unavailableDesc}
        actionLabel={backToCatalogLabel}
      />
    )
  }
  if (error?.status === 401 || error?.status === 403) {
    return <Navigate to={publicClassPath} replace />
  }

  if (error || !classData?.id || String(classData.id) !== String(requestedClassId)) {
    return (
      <div role="alert" className="flex flex-col items-start gap-3 rounded-xl border border-border dark:border-[#3F3F3F] bg-white dark:bg-[#1A1A1A] p-4 text-sm text-gray-800 dark:text-gray-200">
        <span>{labels.classLoadFailed || "This class could not be loaded. Please try again."}</span>
        <button type="button" onClick={refetch} className="rounded-xl bg-cath-red-700 hover:bg-cath-red-800 px-4 py-2 text-xs font-bold text-white transition-colors cursor-pointer">
          {labels.retry || "Try again"}
        </button>
      </div>
    )
  }

  if (!instructorView && !isInstructor) {
    if (classStatus === "FINISHED") {
      return (
        <ClassUnavailablePanel
          title={labels.classFinishedTitle || "Lớp học đã kết thúc"}
          description={
            labels.classFinishedNotice ||
            "Lớp học này đã kết thúc nên phòng học trực tiếp đã đóng."
          }
          actionLabel={backToCatalogLabel}
        />
      )
    }
    if (classStatus === "ARCHIVED") {
      return (
        <ClassUnavailablePanel
          title={labels.classArchivedTitle || "Lớp đã lưu trữ – chỉ xem lại"}
          description={
            labels.classArchivedNotice ||
            "Lớp học đã được lưu trữ nên phòng học trực tiếp đã bị khoá."
          }
        >
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              disabled
              aria-disabled="true"
              title={
                labels.classArchivedCtaDisabled ||
                "Lớp đã lưu trữ nên không thể vào phòng"
              }
              className="rounded-xl bg-cath-red-700 px-4 py-2 text-xs font-bold text-white opacity-50 cursor-not-allowed"
            >
              {t.courses?.joinRoom || "Vào phòng"}
            </button>
            <Link
              to="/workspace/explore-courses"
              className="rounded-xl border border-border dark:border-[#3F3F3F] px-4 py-2 text-xs font-bold text-gray-700 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-[#2A2A2A] transition-colors"
            >
              {backToCatalogLabel}
            </Link>
          </div>
        </ClassUnavailablePanel>
      )
    }
  }

  if (!isInstructor && (instructorView || classData.isEnrolled !== true)) {
    if (classStatus === "FINISHED" || classStatus === "ARCHIVED") {
      return (
        <ClassUnavailablePanel
          title={unavailableTitle}
          description={
            classStatus === "ARCHIVED"
              ? labels.classArchivedNotice ||
                "This class has been archived. Its classroom is no longer available."
              : labels.classFinishedNotice ||
                "This class has finished. Its classroom is no longer available."
          }
          actionLabel={backToCatalogLabel}
        />
      )
    }
    return <Navigate to={publicClassPath} replace />
  }

  return children || <Outlet />
}

export default ClassroomAccessGuard

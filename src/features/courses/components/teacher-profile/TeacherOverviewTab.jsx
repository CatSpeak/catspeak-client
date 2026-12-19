import React, { useEffect, useRef, useState } from "react"
import { Link } from "react-router-dom"
import { ChevronDown, ChevronRight, ChevronUp, Pencil, Plus } from "lucide-react"
import TeacherClassesModal from "../TeacherClassesModal"
import TeacherReviewsModal from "../TeacherReviewsModal"
import EditTeacherBioModal from "./EditTeacherBioModal"
import IntroVideoSection from "./IntroVideoSection"
import TeacherCompetencyCollapse from "./TeacherCompetencyCollapse"
import TeacherEnrollingClassCard from "./TeacherEnrollingClassCard"
import TeacherReviewsPanel from "./TeacherReviewsPanel"

const TeacherOverviewTab = ({ teacher, slugOrId, isOwnProfile, t }) => {
  const [isBioExpanded, setIsBioExpanded] = useState(false)
  const [canExpandBio, setCanExpandBio] = useState(false)
  const [isCompetencyOpen, setIsCompetencyOpen] = useState(false)
  const [hasOpenedCompetency, setHasOpenedCompetency] = useState(false)
  const [previousSlugOrId, setPreviousSlugOrId] = useState(slugOrId)
  const [isEditBioOpen, setIsEditBioOpen] = useState(false)
  const [isClassesModalOpen, setIsClassesModalOpen] = useState(false)
  const [isReviewsModalOpen, setIsReviewsModalOpen] = useState(false)
  const bioRef = useRef(null)

  if (slugOrId !== previousSlugOrId) {
    setPreviousSlugOrId(slugOrId)
    setIsCompetencyOpen(false)
    setHasOpenedCompetency(false)
  }

  const handleToggleCompetency = () => {
    setIsCompetencyOpen((prev) => {
      const next = !prev
      if (next) setHasOpenedCompetency(true)
      return next
    })
  }

  const introduction = (teacher?.introduction || "").trim()
  const [previousIntroduction, setPreviousIntroduction] = useState(introduction)

  // Adjust state during render (React's recommended pattern) so switching to a
  // shorter/empty bio never leaves the old "expanded" state behind.
  if (introduction !== previousIntroduction) {
    setPreviousIntroduction(introduction)
    setIsBioExpanded(false)
    if (!introduction) setCanExpandBio(false)
  }

  const activeClasses = Array.isArray(teacher?.activeClasses)
    ? teacher.activeClasses.slice(0, 5)
    : []
  const openEnrollmentCount = Number(
    teacher?.openEnrollmentClassCount ?? activeClasses.length,
  )

  useEffect(() => {
    const element = bioRef.current
    if (!element) return
    if (isBioExpanded) return
    setCanExpandBio(element.scrollHeight > element.clientHeight + 2)
  }, [introduction, isBioExpanded])

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
      <div className="flex flex-col gap-6 lg:col-span-7">
        {/* Introduction */}
        <section className="flex flex-col gap-3 rounded-2xl border border-slate-200/90 bg-white p-5 shadow-sm dark:border-[#3F3F3F] dark:bg-[#1A1A1A]">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-[#990011] dark:bg-[#FF6B6B]" />
              <h2 className="text-lg font-extrabold text-slate-900 dark:text-white">
                {t?.profile?.teacherProfile?.about || "Giới thiệu"}
              </h2>
            </div>
            {isOwnProfile && (
              <button
                type="button"
                onClick={() => setIsEditBioOpen(true)}
                aria-label={t?.profile?.teacherProfile?.editBio || "Chỉnh sửa giới thiệu"}
                className="rounded-lg border border-slate-200 p-2 text-slate-500 transition hover:border-[#990011]/40 hover:text-[#990011] dark:border-[#3F3F3F] dark:text-gray-300 dark:hover:text-[#FF6B6B]"
              >
                <Pencil size={15} />
              </button>
            )}
          </div>

          {introduction ? (
            <div className="relative">
              <p
                ref={bioRef}
                className={`whitespace-pre-line text-sm leading-relaxed text-slate-600 dark:text-gray-300 ${
                  isBioExpanded ? "" : "line-clamp-[8]"
                }`}
              >
                {introduction}
              </p>
              {!isBioExpanded && canExpandBio && (
                <div className="pointer-events-none absolute inset-x-0 bottom-0 h-10 bg-gradient-to-t from-white to-transparent dark:from-[#1A1A1A]" />
              )}
            </div>
          ) : (
            <p className="rounded-xl bg-slate-50 px-4 py-6 text-center text-sm text-slate-500 dark:bg-[#222222] dark:text-gray-400">
              {t?.profile?.teacherProfile?.noBio || "Chưa có thông tin giới thiệu"}
            </p>
          )}

          {canExpandBio && (
            <button
              type="button"
              onClick={() => setIsBioExpanded((prev) => !prev)}
              className="inline-flex w-fit items-center gap-1 text-xs font-bold text-[#990011] hover:underline dark:text-[#FF6B6B]"
            >
              {isBioExpanded ? (
                <>
                  {t?.profile?.teacherProfile?.collapse || "Thu gọn"}
                  <ChevronUp size={13} />
                </>
              ) : (
                <>
                  {t?.profile?.teacherProfile?.readMore || "Xem thêm"}
                  <ChevronDown size={13} />
                </>
              )}
            </button>
          )}

          <button
            type="button"
            onClick={handleToggleCompetency}
            aria-expanded={isCompetencyOpen}
            aria-controls="teacher-competency-collapse"
            className="inline-flex w-fit cursor-pointer items-center gap-1 text-xs font-bold text-[#990011] transition hover:text-[#80000e] hover:underline dark:text-[#FF6B6B] dark:hover:text-[#ff8585]"
          >
            {isCompetencyOpen
              ? t?.profile?.teacherProfile?.collapseCompetency ||
                "Thu gọn hồ sơ năng lực"
              : t?.profile?.teacherProfile?.viewCompetency ||
                "Xem hồ sơ năng lực chi tiết"}
            <ChevronDown
              size={14}
              className={`transition-transform duration-200 ${
                isCompetencyOpen ? "rotate-180" : ""
              }`}
            />
          </button>

          <TeacherCompetencyCollapse
            slugOrId={slugOrId}
            isOpen={isCompetencyOpen}
            hasOpened={hasOpenedCompetency}
            onCollapse={() => setIsCompetencyOpen(false)}
            t={t}
          />
        </section>

        <IntroVideoSection url={teacher?.introVideoUrl} t={t} />

        {/* Enrolling classes */}
        <section className="flex flex-col gap-3 rounded-2xl border border-slate-200/90 bg-white p-5 shadow-sm dark:border-[#3F3F3F] dark:bg-[#1A1A1A]">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-[#990011] dark:bg-[#FF6B6B]" />
              <h2 className="text-lg font-extrabold text-slate-900 dark:text-white">
                {t?.profile?.teacherProfile?.enrollingClasses ||
                  "Lớp học đang tuyển sinh"}
              </h2>
              {isOwnProfile && (
                <Link
                  to="/workspace/classes/create-class"
                  aria-label={
                    t?.profile?.teacherProfile?.createClass || "Mở thêm lớp"
                  }
                  className="flex h-6 w-6 items-center justify-center rounded-full bg-[#990011] text-white transition hover:bg-[#80000e] dark:bg-[#B20514]"
                >
                  <Plus size={14} />
                </Link>
              )}
            </div>

            {openEnrollmentCount > 5 && (
              <button
                type="button"
                onClick={() => setIsClassesModalOpen(true)}
                className="inline-flex items-center gap-1 text-xs font-bold text-[#990011] hover:underline dark:text-[#FF6B6B]"
              >
                {t?.profile?.teacherProfile?.viewAllClasses?.replace(
                  "{{count}}",
                  openEnrollmentCount,
                ) || `Xem tất cả (${openEnrollmentCount} lớp)`}
                <ChevronRight size={13} />
              </button>
            )}
          </div>

          {activeClasses.length === 0 ? (
            <p className="rounded-xl bg-slate-50 px-4 py-6 text-center text-sm text-slate-500 dark:bg-[#222222] dark:text-gray-400">
              {t?.profile?.teacherProfile?.noClasses ||
                "Hiện chưa có lớp học nào đang tuyển sinh."}
            </p>
          ) : (
            <div className="flex flex-col">
              {activeClasses.map((classItem) => (
                <TeacherEnrollingClassCard
                  key={classItem.classId}
                  classItem={classItem}
                  isOwnProfile={isOwnProfile}
                  t={t}
                />
              ))}
            </div>
          )}
        </section>
      </div>

      <div className="lg:col-span-5">
        <TeacherReviewsPanel
          teacher={teacher}
          slugOrId={slugOrId}
          t={t}
          onViewAll={() => setIsReviewsModalOpen(true)}
        />
      </div>

      {isOwnProfile && (
        <EditTeacherBioModal
          open={isEditBioOpen}
          onClose={() => setIsEditBioOpen(false)}
          teacher={teacher}
          t={t}
        />
      )}

      <TeacherClassesModal
        isOpen={isClassesModalOpen}
        onClose={() => setIsClassesModalOpen(false)}
        slugOrId={slugOrId}
        teacherName={teacher?.fullName}
        initialClasses={activeClasses}
      />

      <TeacherReviewsModal
        isOpen={isReviewsModalOpen}
        onClose={() => setIsReviewsModalOpen(false)}
        slugOrId={slugOrId}
        teacherName={teacher?.fullName}
        initialRating={teacher?.rating}
        initialReviewCount={teacher?.reviewCount}
        initialStarDistribution={teacher?.starDistribution}
      />
    </div>
  )
}

export default TeacherOverviewTab

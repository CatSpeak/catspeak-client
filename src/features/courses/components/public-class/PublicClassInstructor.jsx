import React from "react"
import { Link, useLocation } from "react-router-dom"
import { BadgeCheck, BookOpen, Briefcase, Clock, GraduationCap, Star } from "lucide-react"
import { useLanguage } from "@/shared/context/LanguageContext"
import Avatar from "@/shared/components/ui/Avatar"
import PillButton from "@/shared/components/ui/buttons/PillButton"
import { useGetExploreTeacherDetailQuery } from "@/store/api/exploreTeachersApi"
import {
  parseLanguages,
  getLanguageExperienceList,
  getLocalizedLanguageName,
} from "@/features/landing/utils/instructorUtils"
import { getTeacherSlugOrId } from "../../utils/teacherUtils"

const PublicClassInstructor = ({ teacher: instructor, onContact, isContacting }) => {
  const { t, language } = useLanguage()
  const { pathname } = useLocation()
  const courses = t.courses || {}
  const pc = courses.publicClass || {}
  const scd = courses.studentCourseDetail || {}
  const teacher = instructor || {}
  const bio = teacher.introduction || teacher.bio || teacher.description
  const teacherName = teacher.fullName || teacher.name
  const teacherId = teacher.accountId || teacher.id
  const teacherSlugOrId = getTeacherSlugOrId(teacher)
  const { currentData: teacherProfileResponse } = useGetExploreTeacherDetailQuery(
    teacherSlugOrId == null ? undefined : String(teacherSlugOrId),
    { skip: !teacherSlugOrId || typeof teacher.isVerified === "boolean" },
  )
  const teacherProfile = teacherProfileResponse?.data ?? teacherProfileResponse
  const isVerified = (teacher.isVerified ?? teacherProfile?.isVerified) === true
  const basePath = pathname.startsWith("/workspace/") ? "/workspace" : ""
  const teacherLink = teacherSlugOrId
    ? {
        to: `${basePath}/explore/teachers/${encodeURIComponent(String(teacherSlugOrId))}`,
      }
    : {}
  const qualification =
    teacherName && teacher.title !== teacherName ? teacher.title : null
  const experience = getLanguageExperienceList(
    parseLanguages(
      teacher.teachLanguages ?? teacher.languagesTeach ?? teacher.languages,
    ),
  ).filter(({ yearsExperience }) => yearsExperience > 0)
  const reviewCount = Number(teacher.totalReviews ?? teacher.reviewCount ?? 0)
  const rating = teacher.rating ?? teacher.averageRating
  const hasRating = reviewCount >= 5 && rating != null
  const taughtCount = teacher.totalClasses ?? teacher.classCount

  if (!teacherName && !teacherSlugOrId && !bio && experience.length === 0)
    return null

  const displayName =
    teacherName ||
    teacher.title ||
    courses.defaultInstructor ||
    "CatSpeak Instructor"

  return (
    <section
      id="instructor"
      className="flex min-w-0 scroll-mt-24 flex-col gap-4"
    >
      {/* Teacher identity: avatar, profile link, verification badge, and role */}
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex max-w-full items-center gap-4">
          <Avatar
            size={40}
            src={teacher.avatar || teacher.avatarImageUrl || teacher.avatarUrl}
            name={displayName}
            alt=""
            hoverScale={false}
            className="shrink-0"
          />
          <div className="min-w-0">
            <h2 className="flex items-center gap-2 text-base font-semibold">
              {teacherSlugOrId ? (
                // Expand the name link's touch area to 48px without shifting the layout.
                <Link
                  {...teacherLink}
                  className="relative min-w-0 [overflow-wrap:anywhere] before:absolute before:inset-x-0 before:top-1/2 before:h-12 before:-translate-y-1/2 before:content-[''] hover:text-cath-red-700 active:text-cath-red-700 dark:hover:text-[#FF6B6B] dark:active:text-[#FF6B6B]"
                >
                  {displayName}
                </Link>
              ) : (
                <span className="min-w-0 [overflow-wrap:anywhere]">
                  {displayName}
                </span>
              )}
              {isVerified && (
                <BadgeCheck
                  size={18}
                  role="img"
                  aria-label={pc.verifiedTeacher || "Giảng viên đã xác minh"}
                  className="shrink-0 text-cath-red-700 dark:text-[#FF6B6B]"
                />
              )}
            </h2>
            <p className="text-sm text-secondary dark:text-[#AAAAAA]">
              {courses.instructorLabel || pc.instructorLabel || "Giảng viên"}
            </p>
          </div>
        </div>
        {teacherId && onContact && (
          <PillButton variant="secondary" onClick={() => onContact(teacherId)} loading={isContacting}>
            {scd.messageTeacher || "Nhắn tin"}
          </PillButton>
        )}
      </header>
      {/* Teacher bio */}
      {bio && (
        <p className="whitespace-pre-line break-words text-base">{bio}</p>
      )}
      {/* Qualification and teaching experience by language */}
      {(qualification || experience.length > 0 || hasRating || taughtCount != null) && (
        <ul className="flex min-w-0 flex-col text-sm text-secondary dark:text-[#AAAAAA]">
          {qualification && (
            <li className="flex min-w-0 items-start gap-2">
              <Briefcase size={18} aria-hidden="true" className="shrink-0" />
              <span className="min-w-0 break-words">{qualification}</span>
            </li>
          )}
          {experience.map(({ language: taughtLanguage, yearsExperience }) => {
            const template =
              (yearsExperience === 1 &&
                pc.teachingExperienceDurationSingular) ||
              pc.teachingExperienceDuration ||
              "{{years}} năm kinh nghiệm"
            return (
              <li key={taughtLanguage} className="flex flex-col">
                <p className="flex items-start gap-2">
                  <GraduationCap
                    size={18}
                    aria-hidden="true"
                    className="shrink-0"
                  />
                  <span>
                    {(
                      pc.teachingLanguageRole || "Giảng viên tiếng {{language}}"
                    ).replace("{{language}}", () =>
                      getLocalizedLanguageName(taughtLanguage, t, language),
                    )}
                  </span>
                </p>
                <p className="flex items-start gap-2">
                  <Clock size={18} aria-hidden="true" className="shrink-0" />
                  <span>
                    {template.replace("{{years}}", String(yearsExperience))}
                  </span>
                </p>
              </li>
            )
          })}
          {hasRating && (
            <li className="flex items-start gap-2">
              <Star size={18} aria-hidden="true" className="shrink-0" />
              <span>{rating} · {reviewCount} {scd.reviewsUnit || "đánh giá"}</span>
            </li>
          )}
          {taughtCount != null && (
            <li className="flex items-start gap-2">
              <BookOpen size={18} aria-hidden="true" className="shrink-0" />
              <span>{(scd.classesCount || "Đã dạy {{count}} lớp").replace("{{count}}", String(taughtCount))}</span>
            </li>
          )}
        </ul>
      )}
    </section>
  )
}

export default PublicClassInstructor

import React, { useMemo } from "react"
import { Star, Medal, BookOpen } from "lucide-react"
import Avatar from "@/shared/components/ui/Avatar"
import PillButton from "@/shared/components/ui/buttons/PillButton"
import { parseLanguages, getLanguageExperienceList } from "@/features/landing/utils/instructorUtils"
import { getTeacherSlugOrId } from "../../utils/teacherUtils"

const TeacherInforCard = ({
  teacher = {},
  teacherAvatarUrl,
  instructorLabel = "Giảng viên",
  rawCourse = {},
  classes = [],
  scd = {},
  handleContactTeacher,
  navigate,
}) => {
  const teacherId = teacher.accountId || teacher.id
  const teacherSlugOrId = getTeacherSlugOrId(teacher)
  const isWorkspace =
    typeof window !== "undefined" &&
    window.location.pathname.startsWith("/workspace")
  const goToProfile = () => {
    if (teacherSlugOrId) {
      const basePath = isWorkspace ? "/workspace" : ""
      navigate(
        `${basePath}/explore/teachers/${encodeURIComponent(String(teacherSlugOrId))}`,
      )
    }
  }

  // Năm KN theo đúng ngôn ngữ của lớp/khóa đang xem (Q3); thiếu thì ẩn ô (Q8a).
  const courseLanguage = useMemo(() => {
    const raw =
      rawCourse.language || rawCourse.Language || classes[0]?.language || classes[0]?.Language || ""
    return String(raw).trim().toLowerCase()
  }, [rawCourse.language, rawCourse.Language, classes])

  const yearsExperience = useMemo(() => {
    const langs = parseLanguages(teacher.teachLanguages ?? teacher.languagesTeach ?? teacher.languages)
    const list = getLanguageExperienceList(langs)
    if (list.length === 0 || !courseLanguage) return null
    const match = list.find((x) => String(x.language || "").trim().toLowerCase() === courseLanguage)
    return match ? match.yearsExperience : null
  }, [teacher.teachLanguages, teacher.languagesTeach, teacher.languages, courseLanguage])

  const reviewCount = Number(teacher.totalReviews ?? teacher.reviewCount ?? 0)
  const rating = teacher.rating ?? teacher.averageRating
  const taughtCount = teacher.totalClasses ?? teacher.classCount
  const introduction = teacher.introduction || teacher.bio || teacher.description
  const stats = [
    {
      id: "rating",
      icon: Star,
      text: reviewCount >= 5 && rating != null ? (
        <>
          {rating}{" "}
          <span aria-hidden="true" className="mx-1 inline-block size-1 rounded-full bg-current align-middle" />{" "}
          {reviewCount} {scd.reviewsUnit || "đánh giá"}
        </>
      ) : null,
    },
    {
      id: "experience",
      icon: Medal,
      text: yearsExperience != null ? `${yearsExperience} ${scd.yearsExperience || "năm kinh nghiệm"}` : null,
    },
    {
      id: "classes",
      icon: BookOpen,
      text: taughtCount != null
        ? (scd.classesCount || "Đã dạy {{count}} lớp").replace("{{count}}", String(taughtCount))
        : null,
    },
  ].filter(({ text }) => text)

  return (
    <section className="flex min-w-0 flex-col gap-4">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex min-w-0 items-center gap-4">
          <div aria-hidden="true" className="shrink-0">
            <Avatar size={40} src={teacherAvatarUrl} name={teacher.name || instructorLabel} alt="" />
          </div>
          <div className="min-w-0">
            <h2 className="break-words text-base font-semibold">
              {teacher.name || scd.instructorUnavailable || "Chưa có thông tin giảng viên"}
            </h2>
            <p className="text-sm text-secondary dark:text-[#AAAAAA]">{instructorLabel}</p>
            {teacher.title && (
              <p className="break-words text-sm text-gray-600 dark:text-gray-300">{teacher.title}</p>
            )}
          </div>
        </div>

        {(teacherSlugOrId || teacherId) && (
          <div className="flex flex-wrap items-center gap-2">
            {teacherSlugOrId && (
              <PillButton onClick={goToProfile}>
                {scd.profileBtn || "Trang cá nhân"}
              </PillButton>
            )}
            {teacherId && (
              <PillButton
                variant="secondary"
                onClick={handleContactTeacher}
              >
                {scd.messageTeacher || "Nhắn tin"}
              </PillButton>
            )}
          </div>
        )}
      </header>

      {introduction && (
        <p className="break-words text-base leading-relaxed text-gray-700 dark:text-gray-200">
          {introduction}
        </p>
      )}

      {stats.length > 0 && (
        <ul className="grid gap-1">
          {stats.map(({ id, icon, text }) => {
            const Icon = icon
            return (
              <li key={id} className="flex min-w-0 items-start gap-2 text-sm text-secondary dark:text-[#AAAAAA]">
                <Icon aria-hidden="true" size={18} className="shrink-0" />
                <span className="[overflow-wrap:anywhere]">{text}</span>
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}

export default TeacherInforCard

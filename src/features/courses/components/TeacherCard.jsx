import React, { useState } from "react"
import { Link, useLocation } from "react-router-dom"
import { Check, ChevronRight, GraduationCap, Star, Users } from "lucide-react"
import FluentCard from "@/shared/components/ui/FluentCard"
import Badge from "@/shared/components/ui/indicators/Badge"
import { M3_MOTION } from "@/shared/constants/motion"
import { getDisplayLocale } from "@/shared/utils/dateUtils"
import { formatCountUnit } from "@/shared/utils/pluralize"
import { getSafeRasterImageUrl } from "@/shared/utils/imageUtils"
import AnimatedNameFallback from "@/features/profile/components/AnimatedNameFallback"
import { getUserColor } from "@/features/video-call/utils/participantTheme"
import CourseThumbnailImage from "./CourseThumbnailImage"
import CourseThumbnailPreview from "./CourseThumbnailPreview"
import TrustScoreBadgePopover from "./teacher-profile/TrustScoreBadgePopover"
import {
  formatRating,
  getTeacherHeadline,
  getTeacherSlugOrId,
} from "../utils/teacherUtils"

const readCount = (value) => {
  if (value == null || value === "") return null
  const count = Number(value)
  return Number.isInteger(count) && count >= 0 ? count : null
}

const chevronMotion = M3_MOTION.standard.spatial.fast

const TeacherCard = ({
  teacher,
  onViewProfile,
  t,
  trustScoreT,
  detailsNotUpdated,
  language = "vi",
}) => {
  const { pathname } = useLocation()
  const [failedAvatarUrl, setFailedAvatarUrl] = useState(null)
  if (!teacher) return null

  const locale = getDisplayLocale(language)
  const missingDetails = detailsNotUpdated || t?.toBeAnnounced || "Chưa cập nhật"
  const name = teacher.name || teacher.fullName || t?.defaultTeacherHeadline || "Giảng viên"
  const avatarSrc = teacher.avatarUrl || teacher.avatar
  const avatarUrl = getSafeRasterImageUrl(avatarSrc)
  const showThumbnail = avatarUrl && failedAvatarUrl !== avatarUrl
  const headline = getTeacherHeadline(
    teacher,
    t?.defaultTeacherHeadline,
    t?.teacherLanguageHeadline,
    t?.languages,
  )
  const slugOrId = getTeacherSlugOrId(teacher)
  const basePath = pathname.startsWith("/workspace") ? "/workspace" : ""
  const profilePath = slugOrId
    ? `${basePath}/explore/teachers/${encodeURIComponent(slugOrId)}`
    : null
  const canOpenProfile = Boolean(onViewProfile || profilePath)
  const reviewCount = readCount(teacher.reviewCount ?? teacher.totalReviews)
  const studentCount = readCount(teacher.totalStudents ?? teacher.studentCount)
  const openClassCount = readCount(
    teacher.activeClassCount ?? teacher.activeClassesCount ?? teacher.openClassesCount,
  )
  const ratingValue = Number(teacher.rating ?? teacher.averageRating)
  const rating = reviewCount !== 0 && ratingValue > 0 && ratingValue <= 5
    ? formatRating(ratingValue)
    : null
  const countLabel = (count, singular, plural) =>
    formatCountUnit(count, singular || plural, plural, language)
      .replace("{{count}}", count.toLocaleString(locale))
  const reviewLabel = reviewCount > 0
    ? countLabel(reviewCount, t?.teacherReviewSingular, t?.teacherReviews || "{{count}} đánh giá")
    : reviewCount === 0
      ? t?.teacherNoReviews || "Chưa có đánh giá"
      : null
  const ratingDetails = reviewLabel || (!rating && missingDetails)
  const studentLabel = studentCount == null
    ? missingDetails
    : countLabel(studentCount, t?.teacherStudentSingular, t?.teacherStudents || "{{count}} học viên")
  const openClassLabel = openClassCount == null
    ? missingDetails
    : openClassCount === 0
      ? t?.teacherNoOpenClasses || "Không có lớp đang mở"
      : countLabel(openClassCount, t?.teacherOpenClassSingular, t?.teacherOpenClasses || "{{count}} lớp đang mở")

  const handleCardClick = (event) => {
    event.stopPropagation()
    onViewProfile?.(teacher)
  }
  const cardAction = onViewProfile
    ? {
      role: "button",
      tabIndex: 0,
      onKeyDown: (event) => {
        if (event.key !== "Enter" && event.key !== " ") return
        event.preventDefault()
        handleCardClick(event)
      },
    }
    : profilePath ? { as: Link, to: profilePath } : {}

  const trustBadge = (
    <div
      className="pointer-events-auto absolute -bottom-5 right-3 z-20"
      onClick={(event) => {
        event.preventDefault()
        event.stopPropagation()
      }}
      onKeyDown={(event) => event.stopPropagation()}
    >
      <TrustScoreBadgePopover
        trustScore={teacher?.trustScore}
        t={trustScoreT || t?.profile?.trustScore}
        isOwnProfile={false}
        size="sm"
        stopPropagation
      />
    </div>
  )

  const card = (
    <FluentCard
      {...cardAction}
      padding="p-0"
      aria-label={canOpenProfile ? `${t?.viewProfile || "Xem trang cá nhân"} — ${name}` : undefined}
      onClick={canOpenProfile ? handleCardClick : undefined}
      className={`group group/card h-full gap-4 ${
        canOpenProfile ? "cursor-pointer hover:bg-[#F2F2F2] active:bg-[#E6E6E6] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cath-red-700 dark:hover:bg-[#272727] dark:active:bg-[#3D3D3D] dark:focus-visible:ring-red-400" : ""
      } overflow-hidden text-left`}
    >
      <div className="relative w-full shrink-0">
        <div className="relative flex aspect-video w-full items-center justify-center overflow-hidden border-b border-border bg-slate-100 dark:border-darkBorder dark:bg-[#2A2A2A]">
          {showThumbnail ? (
            <CourseThumbnailImage
              src={avatarUrl}
              alt=""
              contain
              onError={() => setFailedAvatarUrl(avatarUrl)}
            />
          ) : (
            <div aria-hidden="true" className="h-full w-full">
              <AnimatedNameFallback
                name={name}
                color={getUserColor(teacher.accountId, name)}
              />
            </div>
          )}
        </div>
        {!showThumbnail && trustBadge}
      </div>
      <div className="flex w-full min-w-0 flex-col gap-4 px-4">
        <div className="flex min-w-0 flex-col">
          <div className="flex flex-wrap items-center gap-x-2">
            <h3 className="min-w-0 text-base font-bold text-[color:var(--cath-text-primary)] [overflow-wrap:anywhere]">
              {name}
            </h3>
            {teacher.isVerified === true && (
              <Badge variant="emerald-solid" className="size-4 !px-0" title={t?.verifiedTeacher || "Đã xác minh"}>
                <Check size={12} aria-hidden="true" />
                <span className="sr-only">{t?.verifiedTeacher || "Đã xác minh"}</span>
              </Badge>
            )}
          </div>
          <p className="text-sm text-secondary [overflow-wrap:anywhere]">{headline}</p>
          <div className="flex flex-wrap items-center gap-2 text-sm text-secondary">
            <span className="inline-flex items-center gap-2">
              <Star size={18} aria-hidden="true" className={rating ? "fill-current text-amber-700 dark:text-amber-400" : undefined} />
              {rating && (
                <span className="text-[color:var(--cath-text-primary)]">{rating}</span>
              )}
            </span>
            {ratingDetails && <span>{rating ? `(${ratingDetails})` : ratingDetails}</span>}
          </div>
        </div>
      </div>

      <div className="mt-auto flex w-full flex-col items-start gap-4 px-4 pb-4">
        <ul className="flex flex-col text-sm text-secondary">
          <li className="flex items-start gap-2">
            <Users size={18} aria-hidden="true" className="shrink-0" />
            <span>{studentLabel}</span>
          </li>
          <li className="flex items-start gap-2">
            <GraduationCap size={18} aria-hidden="true" className="shrink-0" />
            <span>{openClassLabel}</span>
          </li>
        </ul>
        {canOpenProfile && (
          <span className="inline-flex items-center gap-1 text-sm font-medium text-[color:var(--cath-text-primary)]">
            {t?.viewProfile || "Xem trang cá nhân"}
            <ChevronRight
              size={18}
              aria-hidden="true"
              className="shrink-0 motion-safe:transition-transform motion-safe:group-hover/card:translate-x-1"
              style={{
                transitionDuration: `${chevronMotion.duration}s`,
                transitionTimingFunction: `cubic-bezier(${chevronMotion.ease.join(", ")})`,
              }}
            />
          </span>
        )}
      </div>
    </FluentCard>
  )

  if (!showThumbnail) {
    return card
  }

  return (
    <div className="relative h-full">
      {card}
      <CourseThumbnailPreview
        src={avatarUrl}
        name={name}
        className="inset-x-px top-px aspect-video rounded-t-xl"
      />
      <div className="pointer-events-none absolute inset-x-px top-px z-20 aspect-video">
        {trustBadge}
      </div>
    </div>
  )
}

export default TeacherCard

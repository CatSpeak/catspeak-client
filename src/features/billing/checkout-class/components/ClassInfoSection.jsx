import React, { useState } from "react"
import { BookOpen, CalendarDays, Clock, Globe, Medal, User, Users } from "lucide-react"
import CourseThumbnailImage from "@/features/courses/components/CourseThumbnailImage"
import CourseThumbnailPreview from "@/features/courses/components/CourseThumbnailPreview"
import { defaultCourseThumbnail } from "@/features/courses/utils/courseUtils"
import { getSafeMediaUrl } from "@/shared/utils/imageUtils"

const ClassThumbnail = ({ src, name }) => {
  const [failed, setFailed] = useState(false)
  const [loaded, setLoaded] = useState(false)
  const hasClassImage = Boolean(src && src !== defaultCourseThumbnail && !failed)
  const imageUrl = hasClassImage ? src : defaultCourseThumbnail

  return (
    <div className="relative aspect-video w-full overflow-hidden rounded-xl bg-slate-100 sm:max-w-[calc(200px*16/9)] dark:bg-[#2A2A2A]">
      <CourseThumbnailImage
        src={imageUrl}
        alt={name}
        contain={hasClassImage}
        onError={() => setFailed(true)}
        onLoad={() => setLoaded(true)}
      />
      {hasClassImage && loaded && (
        <CourseThumbnailPreview src={imageUrl} name={name} className="inset-0" />
      )}
    </div>
  )
}

const ClassInfoSection = ({ classData, t }) => {
  const tc = t.billing.checkoutClass
  const thumbnailUrl = getSafeMediaUrl(classData.thumbnailUrl)
  return (
    <section className="flex w-full flex-col gap-4 text-foreground dark:text-white">
      <ClassThumbnail
        key={thumbnailUrl}
        src={thumbnailUrl}
        name={classData.className}
      />

      <div className="flex min-w-0 flex-col gap-4">
        <p className="break-words text-base font-bold">{classData.className}</p>

        <div className="text-sm text-secondary">
          {classData.languageLabel && (
            <div className="flex items-start gap-2">
              <Globe size={18} className="shrink-0" aria-hidden="true" />
              <span>{classData.languageLabel}</span>
            </div>
          )}
          {classData.levelLabel && (
            <div className="flex items-start gap-2">
              <Medal size={18} className="shrink-0" aria-hidden="true" />
              <span>{classData.levelLabel}</span>
            </div>
          )}
          <div className="flex items-start gap-2">
            <Clock size={18} className="shrink-0" aria-hidden="true" />
            <span>{classData.schedule}</span>
          </div>
          <div className="flex items-start gap-2">
            <CalendarDays size={18} className="shrink-0" aria-hidden="true" />
            <span>{classData.dateRange}</span>
          </div>
          {classData.totalSessions != null && (
            <div className="flex items-start gap-2">
              <BookOpen size={18} className="shrink-0" aria-hidden="true" />
              <span>{classData.totalSessions} {tc.sessions}</span>
            </div>
          )}
          {classData.enrollmentLabel && (
            <div className="flex items-start gap-2">
              <Users size={18} className="shrink-0" aria-hidden="true" />
              <span>{classData.enrollmentLabel}</span>
            </div>
          )}
          {classData.teacher && (
            <div className="flex items-start gap-2">
              <User size={18} className="shrink-0" aria-hidden="true" />
              <span>
                {tc.instructor} {classData.teacher}
              </span>
            </div>
          )}
        </div>
      </div>
    </section>
  )
}

export default ClassInfoSection

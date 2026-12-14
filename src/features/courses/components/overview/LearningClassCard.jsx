import React, { useState } from 'react'
import { BookOpen, Calendar, Clock, Share2 } from 'lucide-react'
import PillButton from '@/shared/components/ui/buttons/PillButton'
import IconButton from '@/shared/components/ui/buttons/IconButton'
import Avatar from '@/shared/components/ui/Avatar'
import FluentCard from '@/shared/components/ui/FluentCard'
import ProgressBar from '@/shared/components/ui/ProgressBar'
import { useLanguage } from '@/shared/context/LanguageContext'
import { useNavigate } from 'react-router-dom'
import { getSafeMediaUrl } from '../../utils/courseUtils'
import CourseStatusPill from '../CourseStatusPill'

const LearningClassCard = ({
  coverImage,
  dateRange,
  title,
  subtitle,
  instructorName,
  instructorAvatar,
  scheduleDays,
  scheduleTime,
  progress,
  onEnter,
  onShare,
  instructorId,
  status,
}) => {
  const { t } = useLanguage()
  const navigate = useNavigate()
  const lo = t.courses?.student?.myLearningOverview || {}
  const safeCoverImage = getSafeMediaUrl(coverImage)
  const safeInstructorAvatar = getSafeMediaUrl(instructorAvatar)
  const [failedCoverImage, setFailedCoverImage] = useState(null)
  const coverError = Boolean(safeCoverImage) && failedCoverImage === safeCoverImage

  return (
    <FluentCard padding="p-0" className="h-full overflow-hidden flex flex-col justify-between text-[#1A1A1A] dark:text-gray-100 dark:bg-[#1A1A1A] dark:border-[#3F3F3F]">
      {/* Thumbnail */}
      <div className="relative h-56 bg-gray-200 dark:bg-[#2A2A2A] w-full shrink-0 flex items-center justify-center">
        {safeCoverImage && !coverError ? (
          <img
            src={safeCoverImage}
            alt={title}
            onError={() => setFailedCoverImage(safeCoverImage)}
            className="w-full h-full object-cover"
            loading="lazy"
            decoding="async"
          />
        ) : (
          <div className="w-full h-full bg-gradient-to-br from-slate-100 to-slate-200 dark:from-[#222222] dark:to-[#2C2C2C] flex items-center justify-center text-gray-500 dark:text-gray-400">
            <BookOpen size={36} className="stroke-[1.5]" aria-hidden="true" />
          </div>
        )}

        {status && (
          <div className="absolute left-3 top-3 z-10">
            <CourseStatusPill status={status} />
          </div>
        )}

        {/* Top right share button */}
        <IconButton variant="overlay"
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
            onShare?.(e);
          }}
          aria-label={lo.shareClass || "Chia sẻ lớp học"}
          className='absolute top-2 right-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white'>
          <Share2 size={16} />
        </IconButton>
      </div>

      {/* Content */}
      <div className="p-4 sm:p-6 flex flex-col flex-1 space-y-4">
        <div className="text-base font-medium text-gray-600 dark:text-gray-300">
          {lo.fromDate
            ? lo.fromDate.replace("{{date}}", dateRange)
            : `${lo.from || "Từ"} ${dateRange}`}
        </div>

        <div className="flex flex-col gap-0.5">
          <h3 className="text-lg font-bold text-[#1A1A1A] dark:text-white line-clamp-2">{title}</h3>
          <p className="text-base text-gray-600 dark:text-gray-300 line-clamp-1">{subtitle}</p>
        </div>

        {/* Info List */}
        <div className="flex flex-col gap-2">
          <button
            type="button"
            className="flex items-center gap-2 text-sm text-gray-600 dark:text-gray-300 cursor-pointer rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#990011]"
            onClick={() => navigate(`/workspace/profile/${instructorId}`)}
          >
            <Avatar src={safeInstructorAvatar} size={30} />
            <span>{(lo.instructorPrefix || "Giảng viên")} {instructorName}</span>
          </button>
          <div className="flex items-center gap-2 text-base text-[#1A1A1A] dark:text-gray-200">
            <Calendar size={18} className="text-[#1A1A1A] dark:text-gray-200 shrink-0" />
            <span>{scheduleDays}</span>
          </div>
          <div className="flex items-center gap-2 text-base text-gray-600 dark:text-gray-300">
            <Clock size={18} className="shrink-0 text-gray-600 dark:text-gray-300" />
            <span>{scheduleTime}</span>
          </div>
        </div>

        {/* Progress */}
        <div className="">
          <div className="flex items-center justify-between mb-2">
            <span className="text-base text-[#1A1A1A] dark:text-gray-200">{lo.progressLabel || "Tiến độ"}</span>
            <span className="text-base font-semibold text-[#1A1A1A] dark:text-white">{progress}%</span>
          </div>
          <ProgressBar progress={progress} heightClass="h-2" colorClass="bg-[#990011] dark:bg-[#FF6B6B]" />
        </div>

        {/* Actions */}
        <div className="mt-auto flex items-center justify-end gap-2 pt-1">
          <PillButton
            variant="primary"
            onClick={onEnter}
            className="!h-10"
          >
            {lo.enterClass || "Vào lớp"}
          </PillButton>
        </div>
      </div>
    </FluentCard>
  )
}

export default LearningClassCard

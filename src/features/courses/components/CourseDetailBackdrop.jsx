import React, { useState } from "react"
import { defaultCourseThumbnail, getSafeMediaUrl } from "../utils/courseUtils"

const CourseDetailBackdrop = ({ thumbnailUrl }) => {
  const [failedThumbnail, setFailedThumbnail] = useState(null)
  const thumbnail = getSafeMediaUrl(thumbnailUrl)
  const imgSrc =
    thumbnail && failedThumbnail !== thumbnail
      ? thumbnail
      : defaultCourseThumbnail

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-[280px] overflow-hidden"
    >
      <img
        src={imgSrc}
        alt=""
        onError={() => {
          if (imgSrc !== defaultCourseThumbnail) setFailedThumbnail(thumbnail)
        }}
        className="h-full w-full object-cover"
      />
      <div className="absolute inset-0 bg-primaryBg/85 dark:bg-[#0F0F0F]/80" />
      <div className="absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-primaryBg to-transparent sm:h-28 dark:from-[#0F0F0F]" />
    </div>
  )
}

export default CourseDetailBackdrop

import React, { useState } from "react"

const GeneralSection = ({ thumbnailUrl, defaultCourseThumbnail, children }) => {
  const [failedThumbnail, setFailedThumbnail] = useState(null)
  const imgSrc =
    thumbnailUrl && failedThumbnail !== thumbnailUrl
      ? thumbnailUrl
      : defaultCourseThumbnail

  return (
    <header className="relative isolate flex overflow-hidden bg-primaryBg dark:bg-[#0F0F0F]">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
      >
        <img
          src={imgSrc}
          alt=""
          onError={() => {
            if (imgSrc !== defaultCourseThumbnail) setFailedThumbnail(thumbnailUrl)
          }}
          decoding="async"
          className="absolute inset-0 h-full w-full scale-105 object-cover blur-sm"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-primaryBg via-primaryBg/[0.55] to-transparent dark:from-[#0F0F0F] dark:via-[#0F0F0F]/[0.55]" />
      </div>
      <div className="relative mx-auto flex min-h-[176px] w-full max-w-5xl flex-col justify-between gap-4 p-4 sm:min-h-[216px] lg:min-h-[232px]">
        {children}
      </div>
    </header>
  )
}

export default GeneralSection

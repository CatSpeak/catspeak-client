import React, { useState } from "react"
import MediaViewerModal from "@/shared/components/ui/MediaViewerModal"
import { getSafeRasterImageUrl } from "@/shared/utils/imageUtils"

export default function CourseThumbnailPreview({ src, name, className = "" }) {
  const [openUrl, setOpenUrl] = useState(null)
  const url = getSafeRasterImageUrl(src)
  if (!url) return null

  return (
    <>
      <button
        type="button"
        data-card-action=""
        aria-label={name}
        className={`absolute z-[1] cursor-zoom-in hover:bg-black/20 dark:hover:bg-black/35 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-white ${className}`}
        onClick={(event) => {
          event.stopPropagation()
          setOpenUrl(url)
        }}
      />
      {openUrl === url && (
        <div onClick={(event) => event.stopPropagation()}>
          <MediaViewerModal
            media={{ url, mediaType: "Image", fileName: name }}
            onClose={() => setOpenUrl(null)}
          />
        </div>
      )}
    </>
  )
}

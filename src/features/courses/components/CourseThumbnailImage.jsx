import React from "react"

const CourseThumbnailImage = ({ src, alt, onError, onLoad, contain = false }) => (
  <>
    {contain && (
      <img
        src={src}
        alt=""
        aria-hidden="true"
        loading="lazy"
        decoding="async"
        className="pointer-events-none absolute inset-0 h-full w-full scale-110 object-cover opacity-60 blur-2xl"
      />
    )}
    <img
      src={src}
      alt={alt}
      onError={onError}
      onLoad={onLoad}
      loading="lazy"
      decoding="async"
      className={`relative h-full w-full ${contain ? "object-contain" : "object-cover"}`}
    />
  </>
)

export default CourseThumbnailImage

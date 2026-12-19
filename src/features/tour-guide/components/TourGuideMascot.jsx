import React, { useEffect, useState } from "react"

const MASCOT_KEYFRAMES = `@keyframes tour-mascot-float {
  0%, 100% { transform: translateY(0); }
  50% { transform: translateY(-5px); }
}`

/**
 * TASK-183: `src` is a lazy loader (`() => import(...)`) from tourGuideSteps,
 * so only the mascot for the visible step is fetched. The infinite bounce is a
 * lightweight CSS animation instead of a Framer Motion loop.
 */
export const TourGuideMascot = ({ src, alt, className = "" }) => {
  const [loaded, setLoaded] = useState(null)

  useEffect(() => {
    if (!src || typeof src === "string") return undefined

    let active = true
    Promise.resolve()
      .then(() => src())
      .then((module) => {
        if (!active) return
        setLoaded({ src, url: module?.default || module || null })
      })
      .catch(() => {
        if (active) setLoaded({ src, url: null })
      })

    return () => {
      active = false
    }
  }, [src])

  if (!src) return null

  const resolvedSrc =
    typeof src === "string" ? src : loaded?.src === src ? loaded.url : null

  return (
    <div
      className={`flex items-center justify-center shrink-0 select-none pointer-events-none ${className}`}
      style={{ animation: "tour-mascot-float 3s ease-in-out infinite" }}
    >
      <style>{MASCOT_KEYFRAMES}</style>
      {resolvedSrc ? (
        <img
          src={resolvedSrc}
          alt={alt || "CatSpeak Mascot"}
          className="w-full h-auto object-contain max-h-[200px] md:max-h-[240px] drop-shadow-[0_8px_16px_rgba(152,0,25,0.12)]"
          loading="lazy"
        />
      ) : (
        <div className="min-h-[120px] w-full" aria-hidden="true" />
      )}
    </div>
  )
}

export default TourGuideMascot

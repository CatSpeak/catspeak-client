import React from "react"
import { useLanguage } from "@/shared/context/LanguageContext"

/**
 * TASK-183: no Framer Motion spring on the full-screen SVG mask geometry.
 * The spotlight rect is positioned directly and the accent ring uses a CSS
 * transition, so scrolling/resizing stays cheap.
 */
export const TourGuideOverlay = ({
  targetRect,
  padding = 10,
  onBackdropClick,
  onTargetClick,
}) => {
  const { t } = useLanguage()
  const guideText = t.tourGuide || {}

  if (!targetRect) {
    return (
      <div
        onClick={onBackdropClick}
        className="fixed inset-0 z-[9990] bg-slate-900/65 backdrop-blur-[2px]"
      />
    )
  }

  const spotlightX = targetRect.left - padding
  const spotlightY = targetRect.top - padding
  const spotlightW = targetRect.width + padding * 2
  const spotlightH = targetRect.height + padding * 2

  return (
    <div className="fixed inset-0 z-[9990] pointer-events-none">
      {/* Dimming overlay with cutout mask */}
      <svg
        className="w-full h-full block pointer-events-auto"
        onClick={onBackdropClick}
      >
        <defs>
          <mask id="tour-spotlight-mask">
            {/* White area = visible backdrop */}
            <rect width="100%" height="100%" fill="white" />
            {/* Black cut-out = clear spotlight hole */}
            <rect
              x={spotlightX}
              y={spotlightY}
              width={spotlightW}
              height={spotlightH}
              rx={16}
              ry={16}
              fill="black"
            />
          </mask>
        </defs>

        <rect
          width="100%"
          height="100%"
          fill="rgba(15, 23, 42, 0.65)"
          mask="url(#tour-spotlight-mask)"
          className="cursor-default"
        />
      </svg>

      {/* Brand accent pulse glow ring around spotlighted element */}
      <div
        className="absolute top-0 left-0 rounded-2xl border-2 border-[#980019] ring-4 ring-[#980019]/25 shadow-[0_0_30px_rgba(152,0,25,0.45)] pointer-events-none transition-[left,top,width,height] duration-300 ease-out"
        style={{
          left: `${spotlightX}px`,
          top: `${spotlightY}px`,
          width: `${spotlightW}px`,
          height: `${spotlightH}px`,
        }}
      />

      {/* Clickable hotspot over the highlighted zone: auto-advances step without closing tour */}
      <div
        onClick={onTargetClick}
        className="absolute rounded-2xl cursor-pointer pointer-events-auto"
        style={{
          left: `${spotlightX}px`,
          top: `${spotlightY}px`,
          width: `${spotlightW}px`,
          height: `${spotlightH}px`,
        }}
        title={guideText.clickToAdvance || "Click to go to the next step"}
      />
    </div>
  )
}

export default TourGuideOverlay

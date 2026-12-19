import React, { useEffect, useMemo, useRef, useState } from "react"
import { motion as Motion } from "framer-motion"
import TourGuideMascot from "./TourGuideMascot"
import { useLanguage } from "@/shared/context/LanguageContext"

const readViewport = () => ({
  width: typeof window !== "undefined" ? window.innerWidth : 1024,
  height: typeof window !== "undefined" ? window.innerHeight : 768,
})

export const TourGuideCard = ({
  step,
  totalSteps,
  targetRect,
  onNext,
  onPrev,
  onSkip,
}) => {
  const { t } = useLanguage()
  const guideText = t.tourGuide || {}
  const cardRef = useRef(null)
  const [cardHeight, setCardHeight] = useState(220)
  const [viewport, setViewport] = useState(readViewport)

  const isNarrow = viewport.width < 420

  useEffect(() => {
    const handleResize = () => setViewport(readViewport())
    window.addEventListener("resize", handleResize)
    return () => window.removeEventListener("resize", handleResize)
  }, [])

  // TASK-183: measure the real card height instead of assuming 220px.
  useEffect(() => {
    const element = cardRef.current
    if (!element) return undefined

    const updateHeight = () => {
      const nextHeight = element.offsetHeight
      if (nextHeight > 0) setCardHeight(nextHeight)
    }
    updateHeight()

    if (typeof ResizeObserver === "undefined") return undefined
    const observer = new ResizeObserver(updateHeight)
    observer.observe(element)
    return () => observer.disconnect()
  }, [step.id])

  // Compute floating coordinates with boundary safety
  const positionStyle = useMemo(() => {
    const comboWidth = Math.min(490, viewport.width - 32)
    const mascotHeight = isNarrow ? 140 : 0
    const comboHeight = cardHeight + mascotHeight
    const margin = 16

    if (!targetRect) {
      // Centered fallback if target is temporarily measuring
      return {
        top: "50%",
        left: "50%",
        transform: "translate(-50%, -50%)",
        width: `${comboWidth}px`,
      }
    }

    let top = 0
    let left = 0

    switch (step.preferredPosition) {
      case "bottom-left":
        top = targetRect.bottom + margin
        left = targetRect.left - 24
        break
      case "bottom-right":
        top = targetRect.bottom + margin
        left = targetRect.right - comboWidth + 16
        break
      case "bottom-center":
        top = targetRect.bottom + margin
        left = targetRect.left + (targetRect.width - comboWidth) / 2
        break
      case "top-center":
        top = targetRect.top - comboHeight - margin
        left = (viewport.width - comboWidth) / 2
        break
      case "right-center":
        top = Math.max(80, viewport.height * 0.25)
        left = targetRect.right + margin
        break
      default:
        top = targetRect.bottom + margin
        left = targetRect.left
    }

    // Viewport boundary clamping
    left = Math.max(16, Math.min(left, viewport.width - comboWidth - 16))

    // Flip top if overflowing bottom
    if (top + comboHeight > viewport.height - 16) {
      if (targetRect.top - comboHeight - margin > 70) {
        top = targetRect.top - comboHeight - margin
      } else {
        top = Math.max(70, viewport.height - comboHeight - 20)
      }
    }

    if (top < 70) {
      top = 70
    }

    return {
      top: `${top}px`,
      left: `${left}px`,
      width: `${comboWidth}px`,
    }
  }, [targetRect, step.preferredPosition, cardHeight, viewport, isNarrow])

  return (
    <Motion.div
      initial={{ opacity: 0, scale: 0.95, y: 10 }}
      animate={{ opacity: 1, scale: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.95, y: -10 }}
      transition={{ duration: 0.28, ease: "easeOut" }}
      style={positionStyle}
      className={`fixed z-[9995] flex select-none ${
        isNarrow
          ? "flex-col items-center gap-1"
          : "items-center"
      }`}
    >
      {/* Floating Mascot standing on the left (stacked on very narrow screens) */}
      <div
        className={
          isNarrow
            ? "z-10 -mb-4 w-24 pointer-events-none drop-shadow-md"
            : "shrink-0 -mr-6 sm:-mr-8 z-10 w-28 sm:w-36 md:w-40 pointer-events-none drop-shadow-md"
        }
      >
        <TourGuideMascot
          src={step.mascot}
          alt={step.mascotAlt}
          className="w-full h-auto object-contain"
        />
      </div>

      {/* Tooltip Card Body */}
      <div
        ref={cardRef}
        className="bg-white dark:bg-[#1A1A1A] rounded-[26px] sm:rounded-[28px] pl-8 sm:pl-10 pr-6 sm:pr-7 pt-4 sm:pt-5 pb-5 sm:pb-6 shadow-[0_20px_50px_rgba(0,0,0,0.22)] border border-[#ffe6ea] dark:border-[#3F3F3F] max-w-[390px] w-full text-left relative"
      >
        {/* Top-right "Skip" button in RED */}
        <div className="flex justify-end -mt-1 -mr-1 mb-1">
          <button
            onClick={onSkip}
            className="text-[#980019] dark:text-red-400 hover:text-[#800015] dark:hover:text-red-300 font-semibold text-xs sm:text-[13px] cursor-pointer transition-colors px-1"
          >
            {guideText.skip || "Skip"}
          </button>
        </div>

        {/* Headings */}
        <div className="min-w-0 pr-1">
          <h3 className="text-lg sm:text-xl md:text-[22px] font-extrabold tracking-tight leading-snug">
            <div className="text-gray-900 dark:text-white">{step.titleLine1}</div>
            <div className="text-[#980019] dark:text-red-400">{step.titleLine2}</div>
          </h3>

          <p className="text-gray-600 dark:text-neutral-300 text-xs sm:text-[13px] md:text-[13.5px] leading-relaxed mt-2.5">
            {step.description}
          </p>
        </div>

        {/* Footer: Step Counter on left, Action buttons on right (NO divider line) */}
        <div className="flex items-center justify-between mt-5">
          <span className="text-xs sm:text-[13px] font-medium text-gray-400 dark:text-neutral-400">
            {step.stepIndex}/{totalSteps}
          </span>

          <div className="flex items-center gap-2.5">
            {step.stepIndex > 1 && (
              <button
                onClick={onPrev}
                className="px-4 sm:px-5 py-1.5 rounded-full border-[1.5px] border-[#980019] dark:border-red-400 text-[#980019] dark:text-red-400 bg-white dark:bg-[#272727] hover:bg-rose-50 dark:hover:bg-rose-950/30 font-semibold text-xs sm:text-[13px] transition-colors cursor-pointer"
              >
                {guideText.back || "Back"}
              </button>
            )}

            <button
              onClick={onNext}
              className="px-5 sm:px-6 py-1.5 rounded-full bg-[#980019] hover:bg-[#800015] text-white font-semibold text-xs sm:text-[13px] shadow-sm transition-all hover:shadow cursor-pointer"
            >
              {step.primaryText || guideText.next || "Next"}
            </button>
          </div>
        </div>
      </div>
    </Motion.div>
  )
}

export default TourGuideCard

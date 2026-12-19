import React, { Suspense, lazy, useEffect, useState } from "react"
import { motion as Motion } from "framer-motion"
import TourGuideMascot from "./TourGuideMascot"
import { useLanguage } from "@/shared/context/LanguageContext"

// TASK-183: confetti is only needed on the completion step, so load it lazily.
const Confetti = lazy(() => import("react-confetti"))

const readViewport = () => ({
  width: typeof window !== "undefined" ? window.innerWidth : 1024,
  height: typeof window !== "undefined" ? window.innerHeight : 768,
})

export const TourGuideModal = ({ step, totalSteps, onNext, onSkip }) => {
  const { t } = useLanguage()
  const guideText = t.tourGuide || {}
  const isCompletionStep = step.stepIndex === totalSteps
  const [viewport, setViewport] = useState(readViewport)

  useEffect(() => {
    if (!isCompletionStep) return undefined
    const handleResize = () => setViewport(readViewport())
    window.addEventListener("resize", handleResize)
    return () => window.removeEventListener("resize", handleResize)
  }, [isCompletionStep])

  return (
    <div className="fixed inset-0 z-[9995] flex items-center justify-center p-4">
      {/* Confetti celebration on completion */}
      {isCompletionStep && (
        <div className="pointer-events-none fixed inset-0 z-[9996]">
          <Suspense fallback={null}>
            <Confetti
              recycle={false}
              numberOfPieces={280}
              gravity={0.15}
              width={viewport.width}
              height={viewport.height}
            />
          </Suspense>
        </div>
      )}

      <Motion.div
        initial={{ opacity: 0, scale: 0.9, y: 16 }}
        animate={{
          opacity: 1,
          scale: 1,
          y: 0,
        }}
        exit={{ opacity: 0, scale: 0.9, y: -16 }}
        transition={{
          duration: 0.3,
          ease: "easeOut",
        }}
        className="relative bg-white dark:bg-[#1A1A1A] rounded-[32px] p-7 sm:p-9 md:p-10 shadow-[0_25px_60px_rgba(0,0,0,0.25)] border border-[#ffe6ea] dark:border-[#3F3F3F] max-w-[660px] w-full text-left select-none"
      >
        {/* Content body with Mascot on left and text on right */}
        <div className="flex flex-col sm:flex-row items-center gap-6 sm:gap-8">
          <div className="w-40 sm:w-48 md:w-56 shrink-0 flex items-center justify-center">
            <TourGuideMascot
              src={step.mascot}
              alt={step.mascotAlt}
              className="w-full h-auto object-contain"
            />
          </div>

          <div className="flex-1 min-w-0">
            {step.stepIndex === 1 ? (
              <h2 className="text-xl sm:text-2xl md:text-[28px] font-extrabold tracking-tight leading-snug">
                <div className="text-gray-900 dark:text-white">{step.titleLine1}</div>
                <div className="text-gray-900 dark:text-white">
                  {guideText.welcomeWith || "with"}{" "}
                  <span className="text-[#980019] dark:text-red-400">Cat Speak</span> 👋
                </div>
              </h2>
            ) : (
              <h2 className="text-xl sm:text-2xl md:text-[28px] font-extrabold text-[#980019] dark:text-red-400 tracking-tight leading-snug">
                {step.titleLine1}
              </h2>
            )}

            <p className="text-gray-600 dark:text-neutral-300 text-xs sm:text-[13.5px] md:text-[14.5px] leading-relaxed mt-3">
              {step.description}
            </p>

            {/* Footer: Step Counter on left, Action buttons on right (NO divider line) */}
            <div className="flex items-center justify-between mt-6">
              <span className="text-xs sm:text-[13px] font-medium text-gray-400 dark:text-neutral-400">
                {step.stepIndex}/{totalSteps}
              </span>

              <div className="flex items-center gap-3">
                <button
                  onClick={onSkip}
                  className="px-5 sm:px-6 py-2 rounded-full border-[1.5px] border-[#980019] dark:border-red-400 text-[#980019] dark:text-red-400 bg-white dark:bg-[#272727] hover:bg-rose-50 dark:hover:bg-rose-950/30 font-semibold text-xs sm:text-sm transition-colors cursor-pointer"
                >
                  {step.secondaryText || guideText.skip || "Skip"}
                </button>

                <button
                  onClick={onNext}
                  className="px-6 sm:px-8 py-2 rounded-full bg-[#980019] hover:bg-[#800015] text-white font-semibold text-xs sm:text-sm shadow-sm transition-all hover:shadow cursor-pointer"
                >
                  {step.primaryText || guideText.next || "Next"}
                </button>
              </div>
            </div>
          </div>
        </div>
      </Motion.div>
    </div>
  )
}

export default TourGuideModal

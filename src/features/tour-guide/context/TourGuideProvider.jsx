import React, {
  useState,
  useEffect,
  useCallback,
  useMemo,
  useRef,
} from "react"
import { useNavigate, useLocation } from "react-router-dom"
import { useAuth } from "@/features/auth"
import { useLanguage } from "@/shared/context/LanguageContext"
import { TourGuideContext } from "./TourGuideContext"
import { TOUR_STEPS, TOTAL_TOUR_STEPS } from "../config/tourGuideSteps"

const PENDING_TOUR_STEP_KEY = "catspeak_pending_tour_step"
const MOBILE_TOUR_QUERY = "(max-width: 1023px)"

const readIsNarrowViewport = () => {
  if (typeof window === "undefined" || !window.matchMedia) return false
  try {
    return window.matchMedia(MOBILE_TOUR_QUERY).matches
  } catch {
    return false
  }
}

export const TourGuideProvider = ({ children }) => {
  const { user } = useAuth()
  const { t } = useLanguage()
  const navigate = useNavigate()
  const location = useLocation()

  // TASK-183: keep the latest pathname in a ref so route changes do not
  // recreate `ensureRoute` / `startTour` / `nextStep` / `prevStep`.
  const pathnameRef = useRef(location.pathname)
  useEffect(() => {
    pathnameRef.current = location.pathname
  }, [location.pathname])

  const [isOpen, setIsOpen] = useState(false)
  const [currentStepIndex, setCurrentStepIndex] = useState(0)
  const [isNarrowViewport, setIsNarrowViewport] = useState(readIsNarrowViewport)

  useEffect(() => {
    if (typeof window === "undefined" || !window.matchMedia) return undefined
    const mediaQuery = window.matchMedia(MOBILE_TOUR_QUERY)
    const handleChange = (event) => setIsNarrowViewport(event.matches)
    if (mediaQuery.addEventListener) {
      mediaQuery.addEventListener("change", handleChange)
      return () => mediaQuery.removeEventListener("change", handleChange)
    }
    if (mediaQuery.addListener) {
      mediaQuery.addListener(handleChange)
      return () => mediaQuery.removeListener(handleChange)
    }
    return undefined
  }, [])

  // Storage key is scoped to current user
  const storageKey = useMemo(() => {
    const id = user?.accountId || user?.id || "guest"
    return `catspeak_tour_completed_${id}`
  }, [user])

  const checkHasCompletedTour = useCallback(() => {
    try {
      return localStorage.getItem(storageKey) === "true"
    } catch {
      return false
    }
  }, [storageKey])

  const [hasCompletedTour, setHasCompletedTour] = useState(checkHasCompletedTour)

  useEffect(() => {
    setHasCompletedTour(checkHasCompletedTour())
  }, [checkHasCompletedTour])

  // TASK-183: localize step copy + swap desktop-only targets for a visible
  // mobile equivalent. Steps flagged `skipOnMobile` are skipped on narrow
  // viewports (see resolveStepIndex).
  const localizedSteps = useMemo(() => {
    const guideText = t.tourGuide || {}
    const stepCopy = guideText.steps || {}
    return TOUR_STEPS.map((step) => {
      const copy = stepCopy[step.id] || {}
      return {
        ...step,
        mascotAlt: copy.mascotAlt || "",
        titleLine1: copy.titleLine1 || "",
        titleLine2: copy.titleLine2 || "",
        description: copy.description || "",
        primaryText:
          step.primaryKind === "start"
            ? guideText.start || "Start"
            : guideText.next || "Next",
        secondaryText: step.isModal
          ? guideText.skip || "Skip"
          : guideText.back || "Back",
        targetSelector:
          isNarrowViewport && step.mobileTargetSelector
            ? step.mobileTargetSelector
            : step.targetSelector,
      }
    })
  }, [t, isNarrowViewport])

  const currentStep = useMemo(
    () => localizedSteps[currentStepIndex] || localizedSteps[0],
    [localizedSteps, currentStepIndex],
  )

  const resolveStepIndex = useCallback(
    (fromIndex, direction = 1) => {
      const startIndex = Math.max(
        0,
        Math.min(fromIndex, TOTAL_TOUR_STEPS - 1)
      )
      if (!isNarrowViewport) return startIndex
      let index = startIndex
      while (index >= 0 && index < TOTAL_TOUR_STEPS) {
        if (!TOUR_STEPS[index]?.skipOnMobile) return index
        index += direction
      }
      return startIndex
    },
    [isNarrowViewport]
  )

  // Route navigation helper ensuring the current step's route is active
  const ensureRoute = useCallback(
    (step) => {
      if (!step) return
      const communityLang = localStorage.getItem("communityLanguage") || "zh"
      const stepRoute = step.route || "/community"
      const targetPath = `/${communityLang}${stepRoute}`

      if (!pathnameRef.current.startsWith(targetPath)) {
        navigate(targetPath)
      }
    },
    [navigate]
  )

  const startTour = useCallback(
    (fromStep = 0) => {
      const safeIndex = resolveStepIndex(fromStep)
      try {
        sessionStorage.setItem(PENDING_TOUR_STEP_KEY, String(safeIndex))
      } catch {
        // ignore storage error
      }
      ensureRoute(localizedSteps[safeIndex])
      setCurrentStepIndex(safeIndex)
      setIsOpen(true)
    },
    [ensureRoute, localizedSteps, resolveStepIndex]
  )

  // Sync pending tour step across route transitions (e.g. if navigating to community page)
  useEffect(() => {
    try {
      const pending = sessionStorage.getItem(PENDING_TOUR_STEP_KEY)
      if (pending !== null) {
        const stepNum = parseInt(pending, 10)
        if (!isNaN(stepNum)) {
          setCurrentStepIndex(stepNum)
          setIsOpen(true)
        }
      }
    } catch {
      // ignore storage error
    }
  }, [location.pathname])

  const completeTour = useCallback(() => {
    try {
      localStorage.setItem(storageKey, "true")
      sessionStorage.removeItem(PENDING_TOUR_STEP_KEY)
    } catch {
      // ignore storage errors
    }
    setHasCompletedTour(true)
    setIsOpen(false)
  }, [storageKey])

  const skipTour = useCallback(() => {
    try {
      localStorage.setItem(storageKey, "true")
      sessionStorage.removeItem(PENDING_TOUR_STEP_KEY)
    } catch {
      // ignore storage errors
    }
    setHasCompletedTour(true)
    setIsOpen(false)
  }, [storageKey])

  const resetTour = useCallback(() => {
    try {
      localStorage.removeItem(storageKey)
      sessionStorage.removeItem(PENDING_TOUR_STEP_KEY)
    } catch {
      // ignore storage errors
    }
    setHasCompletedTour(false)
    startTour(0)
  }, [storageKey, startTour])

  const nextStep = useCallback(() => {
    if (currentStepIndex < TOTAL_TOUR_STEPS - 1) {
      const nextIdx = resolveStepIndex(currentStepIndex + 1, 1)
      try {
        sessionStorage.setItem(PENDING_TOUR_STEP_KEY, String(nextIdx))
      } catch {
        // ignore
      }
      ensureRoute(localizedSteps[nextIdx])
      setCurrentStepIndex(nextIdx)
    } else {
      completeTour()
    }
  }, [currentStepIndex, completeTour, ensureRoute, localizedSteps, resolveStepIndex])

  const prevStep = useCallback(() => {
    if (currentStepIndex > 0) {
      const prevIdx = resolveStepIndex(currentStepIndex - 1, -1)
      try {
        sessionStorage.setItem(PENDING_TOUR_STEP_KEY, String(prevIdx))
      } catch {
        // ignore
      }
      ensureRoute(localizedSteps[prevIdx])
      setCurrentStepIndex(prevIdx)
    }
  }, [currentStepIndex, ensureRoute, localizedSteps, resolveStepIndex])

  // Expose global debug helpers for quick testing in browser console
  useEffect(() => {
    if (typeof window !== "undefined") {
      window.startCatSpeakTour = (step = 0) => startTour(step)
      window.resetCatSpeakTour = () => resetTour()
    }
    return () => {
      delete window.startCatSpeakTour
      delete window.resetCatSpeakTour
    }
  }, [startTour, resetTour])

  // Keyboard navigation
  useEffect(() => {
    if (!isOpen) return

    const handleKeyDown = (e) => {
      if (e.key === "Escape") {
        e.preventDefault()
        skipTour()
      } else if (e.key === "ArrowRight") {
        e.preventDefault()
        nextStep()
      } else if (e.key === "ArrowLeft") {
        e.preventDefault()
        prevStep()
      }
    }

    window.addEventListener("keydown", handleKeyDown)
    return () => window.removeEventListener("keydown", handleKeyDown)
  }, [isOpen, skipTour, nextStep, prevStep])

  // Prevent background scroll for centered modal steps (1 and 8)
  useEffect(() => {
    if (!isOpen) return
    const isModalStep = currentStep.isModal
    if (isModalStep) {
      const originalOverflow = document.body.style.overflow
      document.body.style.overflow = "hidden"
      return () => {
        document.body.style.overflow = originalOverflow
      }
    }
    return undefined
  }, [isOpen, currentStep])

  const value = useMemo(
    () => ({
      isOpen,
      currentStepIndex,
      currentStep,
      totalSteps: TOTAL_TOUR_STEPS,
      hasCompletedTour,
      startTour,
      nextStep,
      prevStep,
      skipTour,
      completeTour,
      resetTour,
    }),
    [
      isOpen,
      currentStepIndex,
      currentStep,
      hasCompletedTour,
      startTour,
      nextStep,
      prevStep,
      skipTour,
      completeTour,
      resetTour,
    ]
  )

  return (
    <TourGuideContext.Provider value={value}>
      {children}
    </TourGuideContext.Provider>
  )
}

export default TourGuideProvider

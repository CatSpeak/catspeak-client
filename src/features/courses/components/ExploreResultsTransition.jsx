import React, { useState } from "react"
import { AnimatePresence, motion as Motion, useIsPresent } from "framer-motion"
import { M3_MOTION } from "@/shared/constants/motion"
import { useTabAnimation } from "@/shared/hooks/useTabAnimation"

const slideVariants = {
  enter: (direction) => ({ x: direction > 0 ? "100%" : "-100%" }),
  active: { x: "0%" },
  exit: (direction) => ({ x: direction > 0 ? "-100%" : "100%" }),
}

const ResultsPanel = ({ children }) => {
  const isPresent = useIsPresent()
  return <div inert={!isPresent}>{children}</div>
}

export default function ExploreResultsTransition({ category, categories, children, onTransitionComplete }) {
  const { shouldReduceMotion } = useTabAnimation()
  const [previousCategory, setPreviousCategory] = useState(category)
  const [direction, setDirection] = useState(1)

  if (category !== previousCategory) {
    const forwards = categories
      ? categories.indexOf(category) > categories.indexOf(previousCategory)
      : category > previousCategory
    setDirection(forwards ? 1 : -1)
    setPreviousCategory(category)
  }

  if (shouldReduceMotion) return children

  return (
    <div className="grid overflow-x-clip">
      <AnimatePresence initial={false} custom={direction}>
        <Motion.div
          key={category}
          custom={direction}
          variants={slideVariants}
          initial="enter"
          animate="active"
          exit="exit"
          onAnimationComplete={(phase) => {
            if (phase === "active") onTransitionComplete?.()
          }}
          transition={{ x: M3_MOTION.standard.spatial.fast }}
          className="col-start-1 row-start-1 min-w-0"
        >
          <ResultsPanel>{children}</ResultsPanel>
        </Motion.div>
      </AnimatePresence>
    </div>
  )
}

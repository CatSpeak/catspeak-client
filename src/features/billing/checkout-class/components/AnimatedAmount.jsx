import { useEffect, useState } from "react"
import {
  AnimatePresence,
  motion as Motion,
  useIsPresent,
  useReducedMotion,
} from "framer-motion"
import { M3_MOTION } from "@/shared/constants/motion"

function AmountFrame({ value }) {
  const isPresent = useIsPresent()

  return (
    <Motion.span
      initial={{ y: "100%" }}
      animate={{ y: "0%" }}
      exit={{ y: "-100%" }}
      transition={M3_MOTION.standard.spatial.fast}
      aria-hidden={!isPresent}
      className="col-start-1 row-start-1 justify-self-end"
    >
      {value}
    </Motion.span>
  )
}

export default function AnimatedAmount({ value, waitForLayout = false }) {
  const reduceMotion = useReducedMotion()
  const [displayValue, setDisplayValue] = useState(value)
  const delay = waitForLayout ? M3_MOTION.standard.spatial.fast.duration * 1000 : 0

  useEffect(() => {
    if (reduceMotion || !waitForLayout || value === displayValue) return
    const timer = setTimeout(() => setDisplayValue(value), delay)
    return () => clearTimeout(timer)
  }, [delay, displayValue, reduceMotion, value, waitForLayout])

  if (reduceMotion) return value

  const characters = Array.from(waitForLayout ? displayValue : value)
  return (
    <>
      <span className="sr-only">{value}</span>
      <span aria-hidden="true" className="inline-flex whitespace-nowrap align-bottom">
        {characters.map((character, index) => (
          <span key={characters.length - index} className="inline-grid overflow-hidden">
            {/\p{Decimal_Number}/u.test(character) ? (
              <AnimatePresence initial={false}>
                <AmountFrame key={character} value={character} />
              </AnimatePresence>
            ) : character}
          </span>
        ))}
      </span>
    </>
  )
}

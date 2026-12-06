import { useState, useEffect, useCallback, useRef } from "react"

const isElementVisible = (element) => {
  if (!element) return false
  const rect = element.getBoundingClientRect()
  if (rect.width <= 0 || rect.height <= 0) return false
  if (typeof window === "undefined" || !window.getComputedStyle) return true
  const style = window.getComputedStyle(element)
  return style.display !== "none" && style.visibility !== "hidden"
}

/**
 * TASK-183: locate the tour target without polling. A MutationObserver watches
 * for the element to mount asynchronously, a ResizeObserver is attached as soon
 * as it does, and every timeout is tracked and cleared on teardown.
 *
 * All measurements commit asynchronously (rAF / timeout callbacks), so the
 * effect body itself never calls setState.
 */
export const useTourTarget = (targetSelector, isOpen) => {
  const [targetState, setTargetState] = useState({
    selector: null,
    rect: null,
    ready: false,
  })
  const elementRef = useRef(null)
  const selectorRef = useRef(null)
  const resizeObserverRef = useRef(null)
  const mutationObserverRef = useRef(null)
  const frameRef = useRef(null)
  const timeoutRef = useRef(null)

  const commitMeasure = useCallback(() => {
    const selector = selectorRef.current
    const element = elementRef.current

    if (!selector) return false
    if (!element || !isElementVisible(element)) return false

    const rect = element.getBoundingClientRect()
    setTargetState({
      selector,
      rect: {
        top: rect.top,
        left: rect.left,
        width: rect.width,
        height: rect.height,
        right: rect.right,
        bottom: rect.bottom,
      },
      ready: true,
    })
    return true
  }, [])

  const scheduleMeasure = useCallback(() => {
    if (typeof window === "undefined" || frameRef.current) return
    frameRef.current = window.requestAnimationFrame(() => {
      frameRef.current = null
      commitMeasure()
    })
  }, [commitMeasure])

  useEffect(() => {
    const cleanup = () => {
      if (frameRef.current) {
        window.cancelAnimationFrame(frameRef.current)
        frameRef.current = null
      }
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current)
        timeoutRef.current = null
      }
      if (resizeObserverRef.current) {
        resizeObserverRef.current.disconnect()
        resizeObserverRef.current = null
      }
      if (mutationObserverRef.current) {
        mutationObserverRef.current.disconnect()
        mutationObserverRef.current = null
      }
      elementRef.current = null
      selectorRef.current = null
    }

    if (!isOpen || !targetSelector) {
      cleanup()
      return cleanup
    }

    let disposed = false
    selectorRef.current = targetSelector

    const attachToElement = (element) => {
      elementRef.current = element

      // Observe the element as soon as it mounts so later layout changes
      // (async data, menu expansion) update the spotlight.
      if (typeof ResizeObserver !== "undefined") {
        resizeObserverRef.current = new ResizeObserver(() => scheduleMeasure())
        resizeObserverRef.current.observe(element)
      }

      const rect = element.getBoundingClientRect()
      const isOutOfView =
        rect.top < 70 ||
        rect.bottom > window.innerHeight - 70 ||
        rect.left < 20 ||
        rect.right > window.innerWidth - 20

      if (isOutOfView) {
        element.scrollIntoView({
          behavior: "smooth",
          block: "center",
          inline: "nearest",
        })
        timeoutRef.current = setTimeout(() => {
          timeoutRef.current = null
          if (disposed) return
          scheduleMeasure()
        }, 350)
      } else {
        scheduleMeasure()
      }
    }

    const tryAttach = () => {
      if (disposed) return true
      const element = document.querySelector(targetSelector)
      if (!element || !isElementVisible(element)) return false
      attachToElement(element)
      return true
    }

    if (!tryAttach()) {
      // Target is not mounted yet (lazy route / async component). Watch the DOM
      // instead of polling with setTimeout.
      if (typeof MutationObserver !== "undefined") {
        mutationObserverRef.current = new MutationObserver(() => {
          if (tryAttach()) {
            mutationObserverRef.current?.disconnect()
            mutationObserverRef.current = null
          }
        })
        mutationObserverRef.current.observe(document.body, {
          childList: true,
          subtree: true,
        })
      }

      // Fallback so the card can render without a target instead of waiting
      // forever on a selector that is genuinely absent on this viewport.
      timeoutRef.current = setTimeout(() => {
        timeoutRef.current = null
        if (disposed) return
        if (tryAttach()) return
        setTargetState({ selector: targetSelector, rect: null, ready: true })
      }, 1200)
    }

    window.addEventListener("resize", scheduleMeasure, { passive: true })
    window.addEventListener("scroll", scheduleMeasure, { passive: true })

    return () => {
      disposed = true
      window.removeEventListener("resize", scheduleMeasure)
      window.removeEventListener("scroll", scheduleMeasure)
      cleanup()
    }
  }, [targetSelector, isOpen, commitMeasure, scheduleMeasure])

  const matchesSelector =
    Boolean(targetSelector) && targetState.selector === targetSelector

  return {
    targetRect:
      isOpen && matchesSelector ? targetState.rect : null,
    isTargetReady: isOpen
      ? !targetSelector || (matchesSelector && targetState.ready)
      : false,
  }
}

export default useTourTarget

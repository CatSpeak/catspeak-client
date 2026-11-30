import { useEffect } from "react"

/**
 * Tracks sticky bottom bars and publishes their occupied height to the
 * `--catspeak-fab-bottom` CSS variable so floating buttons stay above them.
 *
 * A module-level Map keeps every mounted bar independent: multiple bars can be
 * active at once (StrictMode double-mount included) and the tallest wins.
 */
const activeOffsets = new Map()

const publishOffset = () => {
  if (typeof document === "undefined") return

  if (activeOffsets.size === 0) {
    document.documentElement.style.removeProperty("--catspeak-fab-bottom")
    return
  }

  const maxOffset = Math.max(...activeOffsets.values())
  document.documentElement.style.setProperty(
    "--catspeak-fab-bottom",
    `${maxOffset}px`,
  )
}

/**
 * @param {import("react").RefObject<HTMLElement>} ref - sticky bottom bar
 * @param {boolean} active - whether the bar currently occupies the viewport
 */
export default function useStickyFabOffset(ref, active) {
  useEffect(() => {
    if (!active || !ref.current) return

    const key = Symbol("catspeak-fab-offset")
    const element = ref.current

    const measure = () => {
      const rect = element.getBoundingClientRect()
      const viewportHeight = window.innerHeight || 0
      const offset =
        viewportHeight === 0 || rect.height === 0
          ? Math.ceil((element.offsetHeight || 0) + 12)
          : Math.ceil(Math.max(0, viewportHeight - rect.top) + 12)

      activeOffsets.set(key, offset)
      publishOffset()
    }

    measure()

    const observer =
      typeof ResizeObserver !== "undefined"
        ? new ResizeObserver(() => measure())
        : null
    observer?.observe(element)
    window.addEventListener("resize", measure)

    return () => {
      observer?.disconnect()
      window.removeEventListener("resize", measure)
      activeOffsets.delete(key)
      publishOffset()
    }
  }, [ref, active])
}

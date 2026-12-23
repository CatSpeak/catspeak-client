import { useLayoutEffect, useState } from "react"
import { Outlet, ScrollRestoration } from "react-router-dom"
import useScrollLock from "@/shared/hooks/useScrollLock"

const readViewportHeight = () => {
  if (typeof window === "undefined") return null

  const vv = window.visualViewport
  const innerH = window.innerHeight
  const rawHeight =
    vv && Number.isFinite(vv.height) && vv.height > 0 && (vv.scale ?? 1) <= 1.01
      ? innerH > 0
        ? Math.min(vv.height, innerH)
        : vv.height
      : innerH
  const rounded = Math.round(rawHeight)

  return Number.isFinite(rounded) && rounded > 0 ? rounded : null
}

const VideoCallLayout = () => {
  const [viewportHeight, setViewportHeight] = useState(() =>
    readViewportHeight(),
  )

  // Fullscreen layout — lock body scrolling via reference-counted useScrollLock
  // (reserveScrollBarGap: false so 100dvh isn't shifted by scrollbar padding).
  useScrollLock(true, { reserveScrollBarGap: false })

  // Fullscreen html styles — opt out of scrollbar-gutter reserved space, lock
  // document scrolling, and sync container height with visualViewport so the
  // in-room ControlBar can never be pushed/clipped off-screen on Chrome Android.
  useLayoutEffect(() => {
    const html = document.documentElement
    const prevGutter = html.style.scrollbarGutter
    const prevHtmlOverflow = html.style.overflow
    const prevOverscrollBehavior = html.style.overscrollBehavior

    html.style.scrollbarGutter = "auto"
    html.style.overflow = "hidden"
    html.style.overscrollBehavior = "none"
    window.scrollTo(0, 0)

    const syncViewportHeight = () => {
      const next = readViewportHeight()
      if (next !== null) setViewportHeight(next)
    }

    const onVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        syncViewportHeight()
      }
    }

    syncViewportHeight()
    const rafId = window.requestAnimationFrame(syncViewportHeight)
    const timeoutId = window.setTimeout(syncViewportHeight, 150)

    const vv = window.visualViewport
    vv?.addEventListener("resize", syncViewportHeight)
    vv?.addEventListener("scroll", syncViewportHeight)
    window.addEventListener("resize", syncViewportHeight)
    window.addEventListener("orientationchange", syncViewportHeight)
    document.addEventListener("visibilitychange", onVisibilityChange)

    return () => {
      window.cancelAnimationFrame(rafId)
      window.clearTimeout(timeoutId)
      vv?.removeEventListener("resize", syncViewportHeight)
      vv?.removeEventListener("scroll", syncViewportHeight)
      window.removeEventListener("resize", syncViewportHeight)
      window.removeEventListener("orientationchange", syncViewportHeight)
      document.removeEventListener("visibilitychange", onVisibilityChange)

      html.style.scrollbarGutter =
        prevGutter && prevGutter !== "auto" ? prevGutter : ""
      html.style.overflow =
        prevHtmlOverflow && prevHtmlOverflow !== "hidden"
          ? prevHtmlOverflow
          : ""
      html.style.overscrollBehavior =
        prevOverscrollBehavior && prevOverscrollBehavior !== "none"
          ? prevOverscrollBehavior
          : ""
    }
  }, [])

  return (
    <div
      className="fixed inset-x-0 top-0 h-[100dvh] w-full overflow-hidden"
      style={viewportHeight ? { height: `${viewportHeight}px` } : undefined}
    >
      <Outlet />
      <ScrollRestoration />
    </div>
  )
}

export default VideoCallLayout

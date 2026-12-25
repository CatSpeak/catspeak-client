import { useCallback, useEffect, useRef, useState } from "react"

export function useImmersiveView(failed, externalOpen, onUnlock) {
  const canvas = useRef(null)
  const [mode, setMode] = useState(() => window.matchMedia("(pointer: fine)").matches ? "cursor" : "touch")
  const [fullscreen, setFullscreen] = useState(false)
  const [fallback, setFallback] = useState(false)
  const lockRequest = useRef(null)
  const ownsFullscreen = useRef(false)

  const expand = useCallback(() => {
    if (document.fullscreenElement || !document.fullscreenEnabled) return
    const root = document.documentElement
    ownsFullscreen.current = true
    root.requestFullscreen().then(() => {
      if (ownsFullscreen.current && window.matchMedia("(pointer: coarse)").matches) {
        screen.orientation?.lock?.("landscape").catch(() => {
          // Portrait keeps the rotate prompt when orientation locking is unavailable.
        })
      }
    }).catch(() => {
      ownsFullscreen.current = false
    })
  }, [])

  const release = useCallback(() => {
    lockRequest.current = null
    setMode("cursor")
    if (canvas.current && document.pointerLockElement === canvas.current) {
      document.exitPointerLock()
    }
  }, [])

  const inactive = useRef(false)
  useEffect(() => {
    inactive.current = !!externalOpen
    if (externalOpen) {
      lockRequest.current = null
      if (canvas.current && document.pointerLockElement === canvas.current) document.exitPointerLock()
    }
  }, [externalOpen])

  const enter = useCallback(() => {
    const target = canvas.current
    if (!target || inactive.current) return
    target.focus({ preventScroll: true })
    if (!window.matchMedia("(pointer: fine)").matches) {
      setMode("touch")
      return
    }
    if (document.pointerLockElement) return
    const request = { legacy: false }
    lockRequest.current = request
    // Only pointerlockchange confirms capture, including on legacy void-returning APIs.
    async function capture() {
      try {
        const result = target.requestPointerLock({ unadjustedMovement: true })
        request.legacy = !result
        await result
        if (lockRequest.current === request) setFallback(request.legacy)
      } catch (error) {
        if (lockRequest.current !== request || !target.isConnected) return
        setFallback(true)
        if (error.name === "NotSupportedError") {
          try {
            await target.requestPointerLock()
            return
          } catch {
            // Regular capture is also unavailable.
          }
        }
        if (lockRequest.current === request) {
          lockRequest.current = null
          setMode("drag")
        }
      }
    }
    capture()
  }, [])

  useEffect(() => {
    const target = canvas.current
    if (failed || !target) return
    function syncFullscreen() {
      setFullscreen(Boolean(document.fullscreenElement))
      if (!document.fullscreenElement) ownsFullscreen.current = false
    }
    let captured = false
    function blur() {
      captured = false
      // Let the browser keep capture when possible. Never request it on focus.
      setMode("cursor")
    }
    function legacyError() {
      if (!lockRequest.current?.legacy || document.pointerLockElement) return
      lockRequest.current = null
      setMode("drag")
    }
    function syncLock() {
      if (window.matchMedia("(pointer: coarse)").matches) {
        setMode("touch")
        return
      }
      if (document.pointerLockElement === target) {
        if (!lockRequest.current || inactive.current) document.exitPointerLock()
        else {
          captured = true
          setMode("locked")
        }
      } else {
        // Native Escape can consume keydown. Explicit releases clear the request first.
        if (captured && lockRequest.current && !inactive.current && !document.hidden) onUnlock()
        captured = false
        lockRequest.current = null
        setMode("cursor")
      }
    }
    syncFullscreen()
    window.addEventListener("blur", blur)
    window.addEventListener("focus", syncLock)
    document.addEventListener("pointerlockerror", legacyError)
    document.addEventListener("fullscreenchange", syncFullscreen)
    document.addEventListener("pointerlockchange", syncLock)
    // Wait for the preview dialog to establish focus, and skip discarded mounts.
    const frame = requestAnimationFrame(() => {
      if (navigator.userActivation?.isActive) enter()
      else target.focus({ preventScroll: true })
    })
    return () => {
      lockRequest.current = null
      cancelAnimationFrame(frame)
      window.removeEventListener("blur", blur)
      window.removeEventListener("focus", syncLock)
      document.removeEventListener("pointerlockerror", legacyError)
      document.removeEventListener("fullscreenchange", syncFullscreen)
      document.removeEventListener("pointerlockchange", syncLock)
      if (document.pointerLockElement === target) document.exitPointerLock()
      if (ownsFullscreen.current && document.fullscreenElement === document.documentElement) {
        document.exitFullscreen().catch(() => {})
      }
    }
  }, [failed, enter, onUnlock])

  function toggleFullscreen() {
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {})
    else expand()
  }

  return { canvas, fallback, mode, enter, release, fullscreen, toggleFullscreen }
}

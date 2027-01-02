import { useEffect, useRef } from "react"

/**
 * Automatically switches Catspeak Desktop into its native OS Picture-in-Picture
 * window when the meeting window is minimized during an active call, and exits
 * PiP when the meeting window is restored.
 */
export const useDesktopWindowPiP = ({
  isInCall = false,
  isCallReady = false,
  isPiP = false,
  autoPiP = true,
  enterPiP,
  exitPiP,
  scope = typeof window !== "undefined" ? window : null,
} = {}) => {
  const latestRef = useRef({ isInCall, isCallReady, isPiP, autoPiP, enterPiP, exitPiP })

  useEffect(() => {
    latestRef.current = { isInCall, isCallReady, isPiP, autoPiP, enterPiP, exitPiP }
  })

  const bridge = scope?.catspeakDesktop ?? null

  useEffect(() => {
    if (!bridge || bridge.supportsWindowPiP !== true) return undefined
    if (typeof bridge.onWindowState !== "function") return undefined

    const handleWindowState = (payload) => {
      const current = latestRef.current
      if (!payload || typeof payload !== "object") return

      if (payload.minimized === true) {
        if (current.autoPiP && current.isInCall && current.isCallReady && !current.isPiP) {
          current.enterPiP?.(null, { silent: true })
        }
        return
      }

      if (payload.minimized === false && current.isPiP) {
        current.exitPiP?.()
      }
    }

    const unsubscribe = bridge.onWindowState(handleWindowState)
    return () => {
      if (typeof unsubscribe === "function") {
        unsubscribe()
      } else if (typeof bridge.offWindowState === "function") {
        bridge.offWindowState(handleWindowState)
      }
    }
  }, [bridge])
}

export default useDesktopWindowPiP

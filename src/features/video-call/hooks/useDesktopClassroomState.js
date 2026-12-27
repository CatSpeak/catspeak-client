import { useCallback, useEffect, useState } from "react"
import { isDesktopWorkspaceWindow } from "../utils/desktopBridge"

/**
 * Tracks whether the standalone Catspeak Desktop `classroomWindow` is currently
 * live for `roomId`, so workspace class headers can show a one-click
 * "Return to active classroom" action. No-ops completely on Web.
 */
export function useDesktopClassroomState(roomId) {
  const safeRoomId = roomId != null ? String(roomId).trim() : ""
  const desktopBridge =
    typeof window !== "undefined" ? window.catspeakDesktop : undefined
  const canPopOutClassroom = Boolean(
    isDesktopWorkspaceWindow({ bridge: desktopBridge }) &&
      typeof desktopBridge?.windows?.openClassroom === "function",
  )

  const [classroomState, setClassroomState] = useState(null)

  const refreshState = useCallback(async () => {
    const bridge =
      typeof window !== "undefined" ? window.catspeakDesktop : undefined
    if (
      !isDesktopWorkspaceWindow({ bridge }) ||
      typeof bridge?.windows?.getState !== "function"
    ) {
      return
    }
    try {
      const next = await bridge.windows.getState()
      setClassroomState(next && typeof next === "object" ? next : null)
    } catch {
      // Ignore IPC read errors; fallback remains normal classroom launch.
    }
  }, [])

  useEffect(() => {
    if (!canPopOutClassroom || !safeRoomId) return undefined

    let active = true
    const runRefresh = async () => {
      const bridge =
        typeof window !== "undefined" ? window.catspeakDesktop : undefined
      if (typeof bridge?.windows?.getState !== "function") return
      try {
        const next = await bridge.windows.getState()
        if (active) {
          setClassroomState(next && typeof next === "object" ? next : null)
        }
      } catch {
        // Best-effort state sync.
      }
    }

    void runRefresh()
    const handleFocus = () => {
      void runRefresh()
    }
    const handleVisibility = () => {
      if (typeof document !== "undefined" && !document.hidden) {
        void runRefresh()
      }
    }

    window.addEventListener("focus", handleFocus)
    document.addEventListener("visibilitychange", handleVisibility)
    return () => {
      active = false
      window.removeEventListener("focus", handleFocus)
      document.removeEventListener("visibilitychange", handleVisibility)
    }
  }, [canPopOutClassroom, safeRoomId])

  const liveRoomId = String(
    classroomState?.activeCallRoomId || classroomState?.classroomRoomId || "",
  )
  const isClassroomOpenForRoom = Boolean(
    canPopOutClassroom &&
      safeRoomId &&
      classroomState?.hasClassroom &&
      liveRoomId === safeRoomId,
  )

  const focusClassroom = useCallback(async () => {
    const bridge =
      typeof window !== "undefined" ? window.catspeakDesktop : undefined
    if (typeof bridge?.windows?.focusClassroom === "function") {
      try {
        await bridge.windows.focusClassroom()
        return true
      } catch {
        return false
      }
    }
    return false
  }, [])

  return {
    canPopOutClassroom,
    isClassroomOpenForRoom,
    focusClassroom,
    refreshState,
  }
}

export default useDesktopClassroomState

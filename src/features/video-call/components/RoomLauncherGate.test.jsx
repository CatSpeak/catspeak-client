// @vitest-environment happy-dom
import React, { act } from "react"
import { createRoot } from "react-dom/client"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { MemoryRouter, Route, Routes } from "react-router-dom"

globalThis.IS_REACT_ACT_ENVIRONMENT = true

const mockState = {
  auth: { token: "jwt", isAuthenticated: true },
  videoCall: { isInCall: false, callInfo: { roomId: null } },
}

const harness = vi.hoisted(() => ({
  roomAccess: { data: null, isLoading: false, isError: false },
  roomAccessCalls: [],
  release: {
    data: null,
    isLoading: false,
    isError: false,
  },
  createLaunchCode: vi.fn(),
}))

vi.mock("react-redux", () => ({
  useSelector: (selector) => selector(mockState),
}))

vi.mock("@/store/api/authApi", () => ({
  useGetDesktopRoomAccessQuery: (roomId, options) => {
    harness.roomAccessCalls.push({ roomId, skip: options?.skip })
    const state = harness.roomAccess
    return {
      ...state,
      currentData:
        "currentData" in state ? state.currentData : state.data,
      isFetching: state.isFetching ?? false,
    }
  },
  useGetDesktopLatestReleaseQuery: () => harness.release,
  useCreateDesktopLaunchCodeMutation: () => [harness.createLaunchCode],
}))

const copy = {
  rooms: {
    desktopLauncher: {
      betaBadge: "BETA",
      title: "Desktop launcher",
      subtitle: "Install the desktop app",
      version: "Version {{version}}",
      downloadWindows: "Windows",
      downloadMacArm: "macOS ARM",
      downloadMacIntel: "macOS Intel",
      downloadGeneric: "Download",
      betaTitle: "Beta",
      betaNote: "Unsigned",
      betaWindows: "Windows note",
      betaMac: "Mac note",
      joinInBrowser: "Join in browser",
      rememberChoice: "Remember",
      loadingRelease: "Loading",
      releaseUnavailable: "Unavailable",
      openDesktop: "Open Desktop",
      openingDesktop: "Opening",
      openDesktopFailed: "Failed",
      openDesktopRateLimited: "Slow down",
    },
    desktopRoomGate: {
      checkingAccess: "Checking access",
      title: "Room blocked",
      message: "Open the room in your browser",
      openWeb: "Open on web",
      joinOnWeb: "Join in browser",
      goBack: "Back",
      slowCheckMessage: "Still checking",
      classroomWindowActiveTitle: "Classroom open separately",
      classroomWindowActiveMessage: "Already running",
      returnToActiveClassroom: "Return to active classroom",
    },
    videoCall: { annotation: {} },
  },
}

vi.mock("@/shared/context/LanguageContext", () => ({
  useLanguage: () => ({ t: copy, language: "vi" }),
}))

import RoomLauncherGate from "./RoomLauncherGate"

const renderGate = async (pathOrEntry = "/vi/meet/room_1") => {
  const container = document.createElement("div")
  document.body.appendChild(container)
  const root = createRoot(container)
  await act(async () => {
    root.render(
      <MemoryRouter initialEntries={[pathOrEntry]}>
        <Routes>
          <Route
            path="/:lang/meet/:id"
            element={
              <RoomLauncherGate>
                <div data-testid="video-room">VideoCallRoom</div>
              </RoomLauncherGate>
            }
          />
        </Routes>
      </MemoryRouter>,
    )
  })
  await act(async () => {})
  return { container, root }
}

let mounted = null

beforeEach(() => {
  localStorage.clear()
  sessionStorage.clear()
  harness.createLaunchCode.mockReset()
  harness.roomAccessCalls.length = 0
  harness.release = { data: null, isLoading: false, isError: false }
  harness.roomAccess = { data: null, isLoading: false, isError: false }
})

afterEach(async () => {
  if (mounted?.root) {
    await act(async () => mounted.root.unmount())
    mounted.container.remove()
  }
  mounted = null
  delete window.catspeakDesktop
})

describe("RoomLauncherGate desktop allowlist", () => {
  it("blocks a disallowed room in Catspeak Desktop and opens it on web", async () => {
    const openWebRoom = vi.fn().mockResolvedValue({ ok: true })
    window.catspeakDesktop = { openWebRoom }
    harness.roomAccess = {
      data: { enabled: false, rolloutMode: "allowlist", reason: "not_in_allowlist" },
      isLoading: false,
      isError: false,
    }

    mounted = await renderGate()

    expect(mounted.container.textContent).toContain("Room blocked")
    expect(mounted.container.textContent).not.toContain("VideoCallRoom")

    const button = [...mounted.container.querySelectorAll("button")].find(
      (node) => node.textContent.includes("Open on web"),
    )
    await act(async () => button.click())

    expect(openWebRoom).toHaveBeenCalledWith({ roomId: "room_1", lang: "vi" })
  })

  it("fails closed when the room-access API errors", async () => {
    window.catspeakDesktop = { openWebRoom: vi.fn() }
    harness.roomAccess = { data: undefined, isLoading: false, isError: true }

    mounted = await renderGate()

    expect(mounted.container.textContent).toContain("Room blocked")
    expect(mounted.container.textContent).not.toContain("VideoCallRoom")
  })

  it("keeps the spinner while switching rooms instead of trusting stale data", async () => {
    window.catspeakDesktop = { openWebRoom: vi.fn() }
    harness.roomAccess = {
      data: { enabled: true },
      currentData: undefined,
      isLoading: false,
      isFetching: true,
      isError: false,
    }

    mounted = await renderGate()

    expect(mounted.container.textContent).toContain("Checking access")
    expect(mounted.container.textContent).not.toContain("VideoCallRoom")
    expect(harness.createLaunchCode).not.toHaveBeenCalled()
  })

  it("bypasses the beta gate on Desktop for AI rooms, verified room handoffs, and rolloutMode=all", async () => {
    window.catspeakDesktop = { openWebRoom: vi.fn() }
    harness.roomAccess = {
      data: { enabled: false, rolloutMode: "allowlist" },
      isLoading: false,
      isError: false,
    }

    // 1. AI room bypasses room-access gate on Desktop
    mounted = await renderGate("/vi/meet/ai_room_1?ai=1")
    expect(
      harness.roomAccessCalls[harness.roomAccessCalls.length - 1],
    ).toEqual({ roomId: "ai_room_1", skip: true })
    expect(mounted.container.textContent).toContain("VideoCallRoom")
    await act(async () => mounted.root.unmount())
    mounted.container.remove()
    mounted = null

    // 2. Verified room handoff (`fromDesktopRoomHandoff: true`) skips double-gate
    mounted = await renderGate({
      pathname: "/vi/meet/room_77",
      state: { fromDesktopRoomHandoff: true },
    })
    expect(
      harness.roomAccessCalls[harness.roomAccessCalls.length - 1],
    ).toEqual({ roomId: "room_77", skip: true })
    expect(mounted.container.textContent).toContain("VideoCallRoom")
    await act(async () => mounted.root.unmount())
    mounted.container.remove()
    mounted = null

    // 3. `rolloutMode: "all"` allows entry even when `enabled: false` (e.g. system matchmaking room)
    harness.roomAccess = {
      data: { enabled: false, rolloutMode: "all", reason: "not_in_allowlist" },
      isLoading: false,
      isError: false,
    }
    mounted = await renderGate("/vi/meet/room_match")
    expect(mounted.container.textContent).toContain("VideoCallRoom")
  })

  it("still enforces room-access under Allowlist when arriving without fromDesktopRoomHandoff (F2 regression)", async () => {
    window.catspeakDesktop = { openWebRoom: vi.fn() }
    harness.roomAccess = {
      data: { enabled: false, rolloutMode: "allowlist", reason: "not_in_allowlist" },
      isLoading: false,
      isError: false,
    }

    mounted = await renderGate({ pathname: "/vi/meet/999", state: null })
    expect(
      harness.roomAccessCalls[harness.roomAccessCalls.length - 1],
    ).toEqual({ roomId: "999", skip: false })
    expect(mounted.container.textContent).toContain("Room blocked")
    expect(mounted.container.textContent).not.toContain("VideoCallRoom")
  })

  it("prevents duplicate LiveKit join in workspaceWindow when classroomWindow already hosts the room (F4)", async () => {
    const focusClassroom = vi.fn().mockResolvedValue({ ok: true })
    const openClassroom = vi.fn().mockResolvedValue({ ok: true })
    window.catspeakDesktop = {
      windowRole: "workspace",
      openWebRoom: vi.fn(),
      windows: {
        getState: vi.fn().mockResolvedValue({
          ok: true,
          hasClassroom: true,
          classroomRoomId: "class-42",
          activeCallRoomId: "class-42",
          activeCallWindowRole: "classroom",
        }),
        focusClassroom,
        openClassroom,
      },
    }
    harness.roomAccess = {
      data: { enabled: true, rolloutMode: "all" },
      isLoading: false,
      isError: false,
    }

    mounted = await renderGate("/vi/meet/class-42")

    expect(focusClassroom).toHaveBeenCalledTimes(1)
    expect(openClassroom).not.toHaveBeenCalled()
    expect(mounted.container.textContent).toContain("Classroom open separately")
    expect(mounted.container.textContent).not.toContain("VideoCallRoom")
  })

  it("delegates to windows.openClassroom when workspaceWindow navigates to a different room while classroomWindow is live (F4)", async () => {
    const openClassroom = vi.fn().mockResolvedValue({ ok: true })
    window.catspeakDesktop = {
      windowRole: "workspace",
      openWebRoom: vi.fn(),
      windows: {
        getState: vi.fn().mockResolvedValue({
          ok: true,
          hasClassroom: true,
          classroomRoomId: "class-42",
          activeCallRoomId: "class-42",
          activeCallWindowRole: "classroom",
        }),
        focusClassroom: vi.fn(),
        openClassroom,
      },
    }
    harness.roomAccess = {
      data: { enabled: true, rolloutMode: "all" },
      isLoading: false,
      isError: false,
    }

    mounted = await renderGate("/vi/meet/class-99")

    expect(openClassroom).toHaveBeenCalledWith({
      roomId: "class-99",
      lang: "vi",
    })
    expect(mounted.container.textContent).not.toContain("VideoCallRoom")
  })

  it("renders the meeting in Catspeak Desktop only when allowed", async () => {
    window.catspeakDesktop = { openWebRoom: vi.fn() }
    harness.roomAccess = {
      data: { enabled: true, rolloutMode: "allowlist", reason: "allowed" },
      isLoading: false,
      isError: false,
    }

    mounted = await renderGate()

    expect(mounted.container.textContent).toContain("VideoCallRoom")
    expect(mounted.container.textContent).not.toContain("Room blocked")
  })
})

describe("RoomLauncherGate web fallback", () => {
  it("shows the waiting state while room access is loading", async () => {
    harness.roomAccess = { data: undefined, isLoading: true, isError: false }

    mounted = await renderGate()

    expect(mounted.container.textContent).toContain("Checking access")
    expect(mounted.container.textContent).not.toContain("VideoCallRoom")
    expect(mounted.container.textContent).not.toContain("Desktop launcher")
  })

  it("always offers join-on-web after 5s of a pending access check", async () => {
    vi.useFakeTimers()
    try {
      harness.roomAccess = { data: undefined, isLoading: true, isError: false }

      mounted = await renderGate()
      expect(mounted.container.textContent).not.toContain("Join in browser")

      await act(async () => {
        vi.advanceTimersByTime(5000)
      })

      expect(mounted.container.textContent).toContain("Join in browser")
      expect(mounted.container.textContent).toContain("Back")

      const button = [...mounted.container.querySelectorAll("button")].find(
        (node) => node.textContent.includes("Join in browser"),
      )
      await act(async () => button.click())
      expect(mounted.container.textContent).toContain("VideoCallRoom")
    } finally {
      vi.useRealTimers()
    }
  })

  it("fails closed to the web room when the access check errors on web", async () => {
    harness.roomAccess = { data: undefined, isLoading: false, isError: true }

    mounted = await renderGate()

    expect(mounted.container.textContent).toContain("VideoCallRoom")
  })

  it("renders the web room directly when the room is not allowed", async () => {
    harness.roomAccess = {
      data: { enabled: false },
      isLoading: false,
      isError: false,
    }

    mounted = await renderGate()

    expect(mounted.container.textContent).toContain("VideoCallRoom")
    expect(mounted.container.textContent).not.toContain("Desktop launcher")
  })

  it("fails closed to the web room when the access check errors", async () => {
    harness.roomAccess = { data: undefined, isLoading: false, isError: true }

    mounted = await renderGate()

    expect(mounted.container.textContent).toContain("VideoCallRoom")
    expect(mounted.container.textContent).not.toContain("Checking access")
  })

  it("always exposes both escape buttons after 5s of a pending access check", async () => {
    vi.useFakeTimers()
    try {
      harness.roomAccess = { data: undefined, isLoading: true, isError: false }

      mounted = await renderGate()

      expect(mounted.container.textContent).toContain("Checking access")
      expect(mounted.container.textContent).not.toContain("Join in browser")

      await act(async () => {
        vi.advanceTimersByTime(5000)
      })

      expect(mounted.container.textContent).toContain("Join in browser")
      expect(mounted.container.textContent).toContain("Back")
      expect(mounted.container.textContent).not.toContain("VideoCallRoom")
    } finally {
      vi.useRealTimers()
    }
  })

  it("shows the launcher for an allowed room and never auto-burns a code for ask", async () => {
    harness.roomAccess = {
      data: { enabled: true },
      isLoading: false,
      isError: false,
    }
    harness.release = {
      data: {
        version: "1.0.0",
        protocolScheme: "catspeak",
        downloads: {
          "win-x64": { url: "https://github.com/a.exe", sizeBytes: 1024 },
        },
      },
      isLoading: false,
      isError: false,
    }

    mounted = await renderGate()
    await act(async () => {})

    expect(mounted.container.textContent).toContain("Desktop launcher")
    expect(harness.createLaunchCode).not.toHaveBeenCalled()
  })

  it("remembers a web choice for the room in this tab session", async () => {
    harness.roomAccess = {
      data: { enabled: true },
      isLoading: false,
      isError: false,
    }
    harness.release = {
      data: {
        version: "1.0.0",
        protocolScheme: "catspeak",
        downloads: {
          "win-x64": { url: "https://github.com/a.exe", sizeBytes: 1024 },
        },
      },
      isLoading: false,
      isError: false,
    }

    mounted = await renderGate()

    const button = [...mounted.container.querySelectorAll("button")].find(
      (node) => node.textContent.includes("Join in browser"),
    )
    await act(async () => button.click())

    expect(mounted.container.textContent).toContain("VideoCallRoom")
    expect(
      window.sessionStorage.getItem("catspeak:desktop:webSessionRoom"),
    ).toBe("room_1")
  })

  it("auto-attempts only when the remembered preference is desktop", async () => {
    localStorage.setItem("catspeak:desktop:joinPreference", "desktop")
    harness.roomAccess = {
      data: { enabled: true },
      isLoading: false,
      isError: false,
    }
    harness.release = {
      data: {
        version: "1.0.0",
        protocolScheme: "catspeak",
        downloads: {
          "win-x64": { url: "https://github.com/a.exe", sizeBytes: 1024 },
        },
      },
      isLoading: false,
      isError: false,
    }
    harness.createLaunchCode.mockReturnValue({
      unwrap: () => Promise.resolve({}),
    })

    mounted = await renderGate()
    await act(async () => {})

    expect(harness.createLaunchCode).toHaveBeenCalledWith({
      purpose: "room",
      roomId: "room_1",
      lang: "vi",
    })
  })
})

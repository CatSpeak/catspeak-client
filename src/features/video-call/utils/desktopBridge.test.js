import { afterEach, describe, expect, it, vi } from "vitest"

import {
  buildDesktopAuthDeepLink,
  buildDesktopDeepLink,
  detectDesktopPlatform,
  getDesktopReleaseState,
  getJoinPreference,
  getProtocolScheme,
  isAiOrLearningPathRoom,
  isCatspeakDesktop,
  isDesktopWorkspaceWindow,
  isMobileDevice,
  isSafeHttpsUrl,
  normalizeDesktopNextPath,
  openDesktopClassroom,
  resolveDesktopProtocolScheme,
  setJoinPreference,
  shouldShowDesktopLauncher,
} from "./desktopBridge.js"

const WINDOWS_UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36"
const MAC_UA =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36"
const IPHONE_UA =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1"
const ANDROID_UA =
  "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Mobile Safari/537.36"

const createStorage = (initial = {}) => {
  const map = new Map(Object.entries(initial))
  return {
    getItem: (key) => (map.has(key) ? map.get(key) : null),
    setItem: (key, value) => map.set(key, String(value)),
    removeItem: (key) => map.delete(key),
    dump: () => Object.fromEntries(map),
  }
}

afterEach(() => {
  vi.unstubAllEnvs()
})

describe("detectDesktopPlatform", () => {
  it("detects Windows desktops as win-x64", () => {
    expect(detectDesktopPlatform(WINDOWS_UA)).toBe("win-x64")
  })

  it("defaults macOS to Apple Silicon and honours a detected Intel arch", () => {
    expect(detectDesktopPlatform(MAC_UA)).toBe("mac-arm64")
    expect(detectDesktopPlatform(MAC_UA, "x86_64")).toBe("mac-x64")
  })

  it("does not treat phones or unknown clients as desktops", () => {
    expect(detectDesktopPlatform(IPHONE_UA)).toBeNull()
    expect(detectDesktopPlatform(ANDROID_UA)).toBeNull()
    expect(detectDesktopPlatform("")).toBeNull()
    expect(detectDesktopPlatform("curl/8.0")).toBeNull()
  })
})

describe("isMobileDevice", () => {
  it("recognizes common mobile user agents", () => {
    expect(isMobileDevice(IPHONE_UA)).toBe(true)
    expect(isMobileDevice(ANDROID_UA)).toBe(true)
    expect(isMobileDevice(WINDOWS_UA)).toBe(false)
    expect(isMobileDevice(MAC_UA)).toBe(false)
  })

  it("recognizes iPadOS desktop-mode Safari via touch points", () => {
    expect(isMobileDevice(MAC_UA, 5)).toBe(true)
    expect(isMobileDevice(MAC_UA, 0)).toBe(false)
  })
})

describe("isCatspeakDesktop", () => {
  it("detects the Electron bridge or the CatspeakDesktop user agent", () => {
    expect(isCatspeakDesktop({ bridge: {}, userAgent: MAC_UA })).toBe(true)
    expect(isCatspeakDesktop({ bridge: null, userAgent: "CatspeakDesktop/1.0" })).toBe(
      true,
    )
    expect(isCatspeakDesktop({ bridge: null, userAgent: MAC_UA })).toBe(false)
  })
})

describe("isAiOrLearningPathRoom", () => {
  it("flags lp_ and lp- room ids", () => {
    expect(isAiOrLearningPathRoom("lp_abc123")).toBe(true)
    expect(isAiOrLearningPathRoom("lp-abc123")).toBe(true)
    expect(isAiOrLearningPathRoom("room_abc123")).toBe(false)
    expect(isAiOrLearningPathRoom(undefined)).toBe(false)
  })

  it("honours AI flags in the query string", () => {
    expect(isAiOrLearningPathRoom("room_1", "?ai=1")).toBe(true)
    expect(isAiOrLearningPathRoom("room_1", "learningPath=true")).toBe(true)
    expect(isAiOrLearningPathRoom("room_1", "?isLearningPath=true")).toBe(true)
    expect(isAiOrLearningPathRoom("room_1", "?web=1")).toBe(false)
  })

  it("honours router-state AI flags", () => {
    expect(isAiOrLearningPathRoom("room_1", "", { isLearningPath: true })).toBe(true)
    expect(isAiOrLearningPathRoom("room_1", "", { isAISession: true })).toBe(true)
    expect(isAiOrLearningPathRoom("room_1", "", { fromQueue: true })).toBe(true)
    expect(isAiOrLearningPathRoom("room_1", "", { fromQueue: false })).toBe(false)
  })
})

describe("shouldShowDesktopLauncher", () => {
  const base = {
    roomId: "room_123",
    search: "",
    isDesktop: false,
    isMobile: false,
    preference: "ask",
    isSignedIn: true,
    roomDesktopEnabled: true,
  }

  it("shows the launcher for a signed-in human room on desktop web", () => {
    expect(shouldShowDesktopLauncher(base)).toBe(true)
    expect(shouldShowDesktopLauncher({ ...base, preference: "desktop" })).toBe(true)
  })

  it("bypasses the launcher inside the desktop app", () => {
    expect(shouldShowDesktopLauncher({ ...base, isDesktop: true })).toBe(false)
  })

  it("bypasses the launcher on mobile devices", () => {
    expect(shouldShowDesktopLauncher({ ...base, isMobile: true })).toBe(false)
  })

  it("bypasses AI / learning-path rooms", () => {
    expect(
      shouldShowDesktopLauncher({ ...base, roomId: "lp_lesson_1" }),
    ).toBe(false)
    expect(
      shouldShowDesktopLauncher({ ...base, search: "?ai=1" }),
    ).toBe(false)
  })

  it("fails closed until the API confirms the room allows Desktop", () => {
    expect(
      shouldShowDesktopLauncher({ ...base, roomDesktopEnabled: null }),
    ).toBe(false)
    expect(
      shouldShowDesktopLauncher({ ...base, roomDesktopEnabled: false }),
    ).toBe(false)
  })

  it("never shows the launcher when returning to a live call or after it ended", () => {
    expect(
      shouldShowDesktopLauncher({ ...base, isReturningToCall: true }),
    ).toBe(false)
    expect(shouldShowDesktopLauncher({ ...base, callEnded: true })).toBe(false)
  })

  it("bypasses when the URL forces the web or the user remembered web", () => {
    expect(shouldShowDesktopLauncher({ ...base, search: "?web=1" })).toBe(false)
    expect(shouldShowDesktopLauncher({ ...base, search: "?web=true" })).toBe(false)
    expect(shouldShowDesktopLauncher({ ...base, preference: "web" })).toBe(false)
  })

  it("never shows for signed-out visitors", () => {
    expect(shouldShowDesktopLauncher({ ...base, isSignedIn: false })).toBe(false)
  })
})

describe("join preference persistence", () => {
  it("defaults to ask and round-trips explicit choices", () => {
    const storage = createStorage()

    expect(getJoinPreference(storage)).toBe("ask")
    expect(setJoinPreference("web", storage)).toBe(true)
    expect(getJoinPreference(storage)).toBe("web")
    expect(setJoinPreference("desktop", storage)).toBe(true)
    expect(getJoinPreference(storage)).toBe("desktop")
  })

  it("treats unknown values as ask and removes the key for ask", () => {
    const storage = createStorage({
      "catspeak:desktop:joinPreference": "bogus",
    })
    expect(getJoinPreference(storage)).toBe("ask")

    setJoinPreference("web", storage)
    expect(setJoinPreference("ask", storage)).toBe(true)
    expect(getJoinPreference(storage)).toBe("ask")
    expect(storage.dump()).toEqual({})
  })

  it("ignores invalid preferences and survives unavailable storage", () => {
    const storage = createStorage()
    expect(setJoinPreference("mobile", storage)).toBe(false)
    expect(storage.dump()).toEqual({})
    expect(getJoinPreference(null)).toBe("ask")
    expect(setJoinPreference("web", null)).toBe(false)

    const throwing = {
      getItem: () => {
        throw new Error("blocked")
      },
      setItem: () => {
        throw new Error("blocked")
      },
      removeItem: () => {
        throw new Error("blocked")
      },
    }
    expect(getJoinPreference(throwing)).toBe("ask")
    expect(setJoinPreference("web", throwing)).toBe(false)
  })
})

describe("getProtocolScheme", () => {
  it("prefers the API value over the build-time fallback", () => {
    vi.stubEnv("VITE_DESKTOP_PROTOCOL", "catspeak-staging")
    expect(getProtocolScheme({ protocolScheme: "catspeak" })).toBe("catspeak")
  })

  it("falls back to VITE_DESKTOP_PROTOCOL and then catspeak", () => {
    vi.stubEnv("VITE_DESKTOP_PROTOCOL", "catspeak-staging")
    expect(getProtocolScheme()).toBe("catspeak-staging")
    expect(getProtocolScheme({ protocolScheme: "  " })).toBe("catspeak-staging")

    vi.stubEnv("VITE_DESKTOP_PROTOCOL", "")
    expect(getProtocolScheme()).toBe("catspeak")
  })
})

describe("buildDesktopDeepLink", () => {
  it("builds the join deep link in the documented order", () => {
    expect(
      buildDesktopDeepLink({
        scheme: "catspeak-staging",
        roomId: "room_123",
        lang: "vi",
        code: "one-time-code",
      }),
    ).toBe(
      "catspeak-staging://join?roomId=room_123&lang=vi&code=one-time-code",
    )
  })

  it("omits an absent launch code and encodes parameters", () => {
    expect(
      buildDesktopDeepLink({
        scheme: "catspeak",
        roomId: "room 1",
        lang: "en",
      }),
    ).toBe("catspeak://join?roomId=room+1&lang=en")
  })

  it("uses the environment scheme when no explicit scheme is given", () => {
    vi.stubEnv("VITE_DESKTOP_PROTOCOL", "catspeak-staging")
    expect(
      buildDesktopDeepLink({
        roomId: "r1",
        lang: "ja",
        code: "c",
      }),
    ).toBe("catspeak-staging://join?roomId=r1&lang=ja&code=c")
  })

  it("falls back to catspeak for any scheme outside the allowlist", () => {
    expect(
      buildDesktopDeepLink({
        scheme: "evil-scheme",
        roomId: "r1",
        lang: "vi",
      }),
    ).toBe("catspeak://join?roomId=r1&lang=vi")
  })
})

describe("isSafeHttpsUrl", () => {
  it("accepts only absolute https URLs", () => {
    expect(isSafeHttpsUrl("https://github.com/a.exe")).toBe(true)
    expect(isSafeHttpsUrl("http://github.com/a.exe")).toBe(false)
    expect(isSafeHttpsUrl("javascript:alert(1)")).toBe(false)
    expect(isSafeHttpsUrl("not a url")).toBe(false)
    expect(isSafeHttpsUrl(null)).toBe(false)
  })
})

describe("getDesktopReleaseState", () => {
  const release = {
    protocolScheme: "catspeak-staging",
    downloads: { "win-x64": { url: "https://cdn.test/win.exe" } },
  }

  it("is ready only for a loaded release with downloads", () => {
    expect(getDesktopReleaseState({ release })).toEqual({
      ready: true,
      unavailable: false,
    })
    expect(getDesktopReleaseState({ release, isLoading: true })).toEqual({
      ready: false,
      unavailable: false,
    })
    expect(getDesktopReleaseState({ release, isError: true })).toEqual({
      ready: false,
      unavailable: true,
    })
  })

  it("marks an empty download payload unavailable instead of button-less", () => {
    expect(
      getDesktopReleaseState({
        release: { protocolScheme: "catspeak", downloads: {} },
      }),
    ).toEqual({ ready: false, unavailable: true })
    expect(getDesktopReleaseState({ release: null })).toEqual({
      ready: false,
      unavailable: true,
    })
  })
})

describe("resolveDesktopProtocolScheme (fail-closed)", () => {
  it("resolves allowlisted schemes from release payload or env and fails closed otherwise", () => {
    vi.stubEnv("VITE_DESKTOP_PROTOCOL", "catspeak-staging")
    expect(resolveDesktopProtocolScheme({ protocolScheme: "catspeak" })).toBe(
      "catspeak",
    )
    expect(resolveDesktopProtocolScheme({ protocolScheme: "invalid" })).toBe(
      "catspeak-staging",
    )
    expect(resolveDesktopProtocolScheme(null)).toBe("catspeak-staging")

    vi.stubEnv("VITE_DESKTOP_PROTOCOL", "evil-proto")
    expect(resolveDesktopProtocolScheme(null)).toBeNull()
    vi.stubEnv("VITE_DESKTOP_PROTOCOL", "")
    expect(resolveDesktopProtocolScheme(null)).toBeNull()
  })
})

describe("normalizeDesktopNextPath", () => {
  it("accepts empty values as null and canonicalizes valid allowlisted paths", () => {
    expect(normalizeDesktopNextPath(null)).toEqual({ valid: true, value: null })
    expect(normalizeDesktopNextPath("")).toEqual({ valid: true, value: null })
    expect(normalizeDesktopNextPath("/workspace/dashboard/")).toEqual({
      valid: true,
      value: "/workspace/dashboard",
    })
    expect(normalizeDesktopNextPath("/workspace/courses/class/42")).toEqual({
      valid: true,
      value: "/workspace/courses/class/42",
    })
    expect(normalizeDesktopNextPath("/vi/community")).toEqual({
      valid: true,
      value: "/vi/community",
    })
    expect(normalizeDesktopNextPath("/en/meet/class-42")).toEqual({
      valid: true,
      value: "/en/meet/class-42",
    })
    expect(normalizeDesktopNextPath("/chat/10")).toEqual({
      valid: true,
      value: "/chat/10",
    })
    expect(normalizeDesktopNextPath("/billing/result")).toEqual({
      valid: true,
      value: "/billing/result",
    })
    expect(normalizeDesktopNextPath("/pricing")).toEqual({
      valid: true,
      value: "/pricing",
    })
    expect(normalizeDesktopNextPath("/setting/instructor")).toEqual({
      valid: true,
      value: "/setting/instructor",
    })
  })

  it.each([
    "//evil.com",
    "https://evil.com/workspace",
    "/",
    "/workspace/..",
    "/workspace/a/../b",
    "/workspace/.",
    "/workspace\\a",
    "/workspace?x=1",
    "/workspace#x",
    "/workspace%2f..",
    "/workspace\n",
    "/workspace/a b",
    "/desktop/handoff",
    "/desktop/login",
    "/login",
    "/register",
    "/logout",
    "/api/auth/login",
    `/workspace/${"a".repeat(250)}`,
  ])("rejects unsafe or disallowed path: %s", (badPath) => {
    expect(normalizeDesktopNextPath(badPath)).toEqual({
      valid: false,
      value: null,
    })
  })
})

describe("buildDesktopAuthDeepLink", () => {
  it("builds a valid auth deep link with optional next path", () => {
    expect(
      buildDesktopAuthDeepLink({
        scheme: "catspeak-staging",
        lang: "vi",
        code: "code-123",
        nextPath: "/workspace/dashboard/",
      }),
    ).toBe(
      "catspeak-staging://auth?code=code-123&lang=vi&next=%2Fworkspace%2Fdashboard",
    )
    expect(
      buildDesktopAuthDeepLink({
        scheme: "catspeak",
        lang: "en",
        code: "code-456",
      }),
    ).toBe("catspeak://auth?code=code-456&lang=en")
  })

  it("fails closed on disallowed scheme, missing code, or unsafe nextPath", () => {
    vi.stubEnv("VITE_DESKTOP_PROTOCOL", "")
    expect(
      buildDesktopAuthDeepLink({
        scheme: "evil",
        lang: "vi",
        code: "code-1",
      }),
    ).toBeNull()
    expect(
      buildDesktopAuthDeepLink({
        scheme: "catspeak",
        lang: "vi",
        code: "",
      }),
    ).toBeNull()
    expect(
      buildDesktopAuthDeepLink({
        scheme: "catspeak",
        lang: "vi",
        code: "code-1",
        nextPath: "//evil.com",
      }),
    ).toBeNull()
  })
})

describe("openDesktopClassroom & isDesktopWorkspaceWindow", () => {
  it("opens standalone classroom window from Desktop workspace", async () => {
    const openClassroom = vi.fn().mockResolvedValue({ ok: true })
    const getState = vi.fn().mockResolvedValue({
      ok: true,
      hasClassroom: false,
      classroomRoomId: null,
    })
    const navigate = vi.fn()
    const bridge = {
      windowRole: "workspace",
      windows: { openClassroom, getState, focusClassroom: vi.fn() },
    }

    expect(isDesktopWorkspaceWindow({ bridge })).toBe(true)
    const res = await openDesktopClassroom({
      roomId: "class-42",
      langCode: "vi",
      navigate,
      bridge,
    })

    expect(res.mode).toBe("classroom")
    expect(openClassroom).toHaveBeenCalledWith({
      roomId: "class-42",
      lang: "vi",
    })
    expect(navigate).not.toHaveBeenCalled()
  })

  it("focuses existing classroom window instead of re-opening the same room", async () => {
    const openClassroom = vi.fn()
    const focusClassroom = vi.fn().mockResolvedValue({ ok: true })
    const getState = vi.fn().mockResolvedValue({
      ok: true,
      hasClassroom: true,
      classroomRoomId: "class-42",
      activeCallRoomId: "class-42",
      activeCallWindowRole: "classroom",
    })
    const navigate = vi.fn()
    const bridge = {
      windowRole: "workspace",
      windows: { openClassroom, getState, focusClassroom },
    }

    const res = await openDesktopClassroom({
      roomId: "class-42",
      langCode: "vi",
      navigate,
      bridge,
    })

    expect(res.mode).toBe("focused")
    expect(focusClassroom).toHaveBeenCalledTimes(1)
    expect(openClassroom).not.toHaveBeenCalled()
    expect(navigate).not.toHaveBeenCalled()
  })

  it("does NOT fall back to navigate when Live-Call Switch Guard is cancelled (stayed/USER_CANCELLED)", async () => {
    const openClassroom = vi.fn().mockResolvedValue({
      ok: false,
      error: "USER_CANCELLED",
      stayed: true,
    })
    const navigate = vi.fn()
    const bridge = {
      windowRole: "workspace",
      windows: {
        getState: vi.fn().mockResolvedValue({
          ok: true,
          hasClassroom: true,
          classroomRoomId: "class-1",
          activeCallRoomId: "class-1",
          activeCallWindowRole: "classroom",
        }),
        openClassroom,
        focusClassroom: vi.fn(),
      },
    }

    const res = await openDesktopClassroom({
      roomId: "class-2",
      langCode: "vi",
      navigate,
      bridge,
    })

    expect(res.mode).toBe("cancelled")
    expect(openClassroom).toHaveBeenCalledWith({
      roomId: "class-2",
      lang: "vi",
    })
    expect(navigate).not.toHaveBeenCalled()
  })

  it("falls back to react-router navigation on web or legacy v0.1 desktop", async () => {
    const navigate = vi.fn()
    const webRes = await openDesktopClassroom({
      roomId: "class-42",
      langCode: "en",
      navigate,
      bridge: null,
    })
    expect(webRes.mode).toBe("navigate")
    expect(navigate).toHaveBeenCalledWith("/en/meet/class-42")

    navigate.mockReset()
    const legacyRes = await openDesktopClassroom({
      roomId: "class-42",
      langCode: "ja",
      navigate,
      bridge: { isDesktop: true },
    })
    expect(legacyRes.mode).toBe("navigate")
    expect(navigate).toHaveBeenCalledWith("/ja/meet/class-42")
  })
})

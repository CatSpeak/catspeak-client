// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import {
  __resetAppVersionGuardForTests,
  checkForAppUpdate,
  initAppVersionGuard,
  isChunkLoadError,
  reloadForNewVersion,
  setAppInActiveCall,
} from "./appVersion"

describe("appVersion", () => {
  let reloadMock

  beforeEach(() => {
    __resetAppVersionGuardForTests()
    window.sessionStorage.clear()
    reloadMock = vi.fn()
    Object.defineProperty(window, "location", {
      configurable: true,
      value: { ...window.location, reload: reloadMock },
    })
  })

  afterEach(() => {
    __resetAppVersionGuardForTests()
    vi.restoreAllMocks()
  })

  it("matches only dynamic module / chunk import errors", () => {
    expect(isChunkLoadError(new Error("Failed to fetch dynamically imported module: /assets/Foo.js"))).toBe(true)
    expect(isChunkLoadError(new Error("Importing a module script failed."))).toBe(true)
    expect(isChunkLoadError(new Error("Loading chunk 42 failed."))).toBe(true)
    expect(isChunkLoadError(new Error("Failed to fetch"))).toBe(false)
    expect(isChunkLoadError(new Error("Cannot read properties of undefined"))).toBe(false)
  })

  it("reloads once per build and never reloads mid-call", () => {
    setAppInActiveCall(true)
    expect(reloadForNewVersion("build-2")).toBe(false)
    expect(reloadMock).not.toHaveBeenCalled()

    setAppInActiveCall(false)
    expect(reloadForNewVersion("build-2")).toBe(true)
    expect(reloadMock).toHaveBeenCalledTimes(1)

    // Same build must not reload again (anti-loop)
    expect(reloadForNewVersion("build-2")).toBe(false)
    expect(reloadMock).toHaveBeenCalledTimes(1)

    // Preload cooldown prevents reload loop
    expect(reloadForNewVersion("preload")).toBe(true)
    expect(reloadForNewVersion("preload")).toBe(false)
    expect(reloadMock).toHaveBeenCalledTimes(2)
  })

  it("checkForAppUpdate reloads only when remote build differs and call is inactive", async () => {
    const sameFetch = vi.fn(async () => ({ ok: true, json: async () => ({ build: "v1" }) }))
    expect(await checkForAppUpdate({ buildId: "v1", force: true, fetchImpl: sameFetch })).toEqual({
      stale: false,
      remoteBuild: "v1",
      reloaded: false,
    })
    expect(reloadMock).not.toHaveBeenCalled()

    const staleFetch = vi.fn(async () => ({ ok: true, json: async () => ({ build: "v2" }) }))
    setAppInActiveCall(true)
    expect(await checkForAppUpdate({ buildId: "v1", force: true, fetchImpl: staleFetch })).toEqual({
      stale: true,
      remoteBuild: "v2",
      reloaded: false,
    })
    expect(reloadMock).not.toHaveBeenCalled()

    setAppInActiveCall(false)
    expect(await checkForAppUpdate({ buildId: "v1", force: true, fetchImpl: staleFetch })).toEqual({
      stale: true,
      remoteBuild: "v2",
      reloaded: true,
    })
    expect(reloadMock).toHaveBeenCalledTimes(1)
  })

  it("handles vite:preloadError by preventing default and reloading once when outside a call", () => {
    initAppVersionGuard()
    const evt = new Event("vite:preloadError", { cancelable: true })
    window.dispatchEvent(evt)
    expect(evt.defaultPrevented).toBe(true)
    expect(reloadMock).toHaveBeenCalledTimes(1)

    const evt2 = new Event("vite:preloadError", { cancelable: true })
    window.dispatchEvent(evt2)
    expect(reloadMock).toHaveBeenCalledTimes(1)
  })

  it("triggers update check on window focus (macOS window/app switch) when outside a call", () => {
    const checkSpy = vi.fn()
    initAppVersionGuard({ checkFn: checkSpy, pollIntervalMs: 0 })

    setAppInActiveCall(true)
    window.dispatchEvent(new Event("focus"))
    expect(checkSpy).not.toHaveBeenCalled()

    setAppInActiveCall(false)
    // Leaving a call forces an immediate check once initialized.
    expect(checkSpy).toHaveBeenCalledTimes(1)
    expect(checkSpy).toHaveBeenLastCalledWith({ force: true })

    window.dispatchEvent(new Event("focus"))
    expect(checkSpy).toHaveBeenCalledTimes(2)
  })

  it("polls periodically only while visible and outside an active call", () => {
    vi.useFakeTimers()
    const checkSpy = vi.fn()
    try {
      initAppVersionGuard({ checkFn: checkSpy, pollIntervalMs: 60_000 })

      vi.advanceTimersByTime(60_000)
      expect(checkSpy).toHaveBeenCalledTimes(1)

      setAppInActiveCall(true)
      vi.advanceTimersByTime(60_000)
      expect(checkSpy).toHaveBeenCalledTimes(1)

      setAppInActiveCall(false)
      expect(checkSpy).toHaveBeenCalledTimes(2)
      expect(checkSpy).toHaveBeenLastCalledWith({ force: true })

      vi.advanceTimersByTime(60_000)
      expect(checkSpy).toHaveBeenCalledTimes(3)
    } finally {
      vi.useRealTimers()
    }
  })
})

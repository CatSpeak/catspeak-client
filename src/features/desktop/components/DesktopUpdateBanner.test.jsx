// @vitest-environment happy-dom
import React, { act } from "react"
import { createRoot } from "react-dom/client"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

globalThis.IS_REACT_ACT_ENVIRONMENT = true

const harness = vi.hoisted(() => ({
  release: { data: null },
  lastQueryOptions: undefined,
}))

vi.mock("@/store/api/authApi", () => ({
  useGetDesktopLatestReleaseQuery: (_arg, options) => {
    harness.lastQueryOptions = options
    return harness.release
  },
}))

vi.mock("@/shared/context/LanguageContext", () => ({
  useLanguage: () => ({
    t: {
      desktop: {
        update: {
          available: "CatSpeak Desktop {{version}} is available",
          downloadAction: "Download update",
          dismiss: "Later",
        },
      },
    },
  }),
}))

import DesktopUpdateBanner, {
  DISMISSED_UPDATE_SESSION_KEY,
} from "./DesktopUpdateBanner"

let mounted = null

const renderBanner = async () => {
  const container = document.createElement("div")
  document.body.appendChild(container)
  const root = createRoot(container)
  await act(async () => {
    root.render(<DesktopUpdateBanner />)
  })
  await act(async () => {})
  return { container, root }
}

beforeEach(() => {
  sessionStorage.clear()
  harness.release = { data: null }
  harness.lastQueryOptions = undefined
})

afterEach(async () => {
  if (mounted?.root) {
    await act(async () => mounted.root.unmount())
    mounted.container.remove()
  }
  mounted = null
  delete window.catspeakDesktop
})

describe("DesktopUpdateBanner", () => {
  it("renders null on Web and skips API query", async () => {
    mounted = await renderBanner()
    expect(mounted.container.innerHTML).toBe("")
    expect(harness.lastQueryOptions).toEqual({ skip: true })
  })

  it("uses native updates IPC bridge, skips /desktop/latest query, calls openDownload() with no URL arg, and persists dismiss", async () => {
    let listener = null
    const openDownload = vi.fn().mockResolvedValue({ ok: true })
    const dismiss = vi.fn().mockResolvedValue({ ok: true })
    window.catspeakDesktop = {
      isDesktop: true,
      version: "0.2.0-beta.1",
      updates: {
        getLatest: vi.fn().mockResolvedValue(null),
        onAvailable: (cb) => {
          listener = cb
          return () => {}
        },
        openDownload,
        dismiss,
      },
    }

    mounted = await renderBanner()
    expect(harness.lastQueryOptions).toEqual({ skip: true })
    expect(mounted.container.innerHTML).toBe("")

    await act(async () => {
      listener({
        currentVersion: "0.2.0-beta.1",
        latestVersion: "0.2.0",
        channel: "production",
        downloadUrl: "https://github.com/catspeak/desktop/v0.2.0.exe",
        isUnsignedBeta: true,
      })
    })

    expect(mounted.container.textContent).toContain(
      "CatSpeak Desktop 0.2.0 is available",
    )

    const downloadBtn = [...mounted.container.querySelectorAll("button")].find(
      (b) => b.textContent.includes("Download update"),
    )
    await act(async () => downloadBtn.click())
    expect(openDownload).toHaveBeenCalledWith()

    const dismissBtn = mounted.container.querySelector('button[aria-label="Later"]')
    await act(async () => dismissBtn.click())
    expect(dismiss).toHaveBeenCalledWith("0.2.0")
    expect(sessionStorage.getItem(DISMISSED_UPDATE_SESSION_KEY)).toBe("0.2.0")
    expect(mounted.container.innerHTML).toBe("")
  })

  it("falls back to /api/desktop/latest SemVer check on legacy desktop without updates bridge", async () => {
    window.catspeakDesktop = { isDesktop: true, version: "0.1.0-beta.1" }
    harness.release = {
      data: {
        version: "0.2.0-beta.1",
        downloads: {
          "win-x64": { url: "https://downloads.catspeak.com.vn/win.exe" },
          "mac-arm64": { url: "https://downloads.catspeak.com.vn/mac.dmg" },
        },
      },
    }

    mounted = await renderBanner()
    expect(harness.lastQueryOptions).toEqual({ skip: false })
    expect(mounted.container.textContent).toContain(
      "CatSpeak Desktop 0.2.0-beta.1 is available",
    )
  })

  it("hydrates already-discovered updates from updates.getLatest() { ok: true, update: {...} } envelope", async () => {
    const openDownload = vi.fn().mockResolvedValue({ ok: true })
    window.catspeakDesktop = {
      isDesktop: true,
      version: "0.2.0-beta.1",
      updates: {
        getLatest: vi.fn().mockResolvedValue({
          ok: true,
          update: {
            currentVersion: "0.2.0-beta.1",
            latestVersion: "0.2.0-beta.2",
            channel: "staging",
            downloadUrl: "https://github.com/catspeak/desktop/v0.2.0-beta.2.exe",
            isUnsignedBeta: true,
          },
        }),
        onAvailable: () => () => {},
        openDownload,
        dismiss: vi.fn(),
      },
    }

    mounted = await renderBanner()
    expect(harness.lastQueryOptions).toEqual({ skip: true })
    expect(mounted.container.textContent).toContain(
      "CatSpeak Desktop 0.2.0-beta.2 is available",
    )
  })
})

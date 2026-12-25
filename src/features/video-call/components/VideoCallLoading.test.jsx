// @vitest-environment happy-dom
import React, { act } from "react"
import { createRoot } from "react-dom/client"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

globalThis.IS_REACT_ACT_ENVIRONMENT = true

vi.mock("@/shared/context/LanguageContext", () => ({
  useLanguage: () => ({
    t: {
      rooms: {
        waitingScreen: {
          loadingRoom: "Đang tải phòng...",
        },
        videoCall: {
          provider: {
            connectingLongWait: "Still connecting...",
          },
        },
      },
    },
  }),
}))

import VideoCallLoading from "./VideoCallLoading"

describe("VideoCallLoading", () => {
  let container
  let root

  beforeEach(() => {
    vi.useFakeTimers()
    container = document.createElement("div")
    document.body.appendChild(container)
    root = createRoot(container)
  })

  afterEach(async () => {
    await act(async () => {
      root.unmount()
    })
    container.remove()
    // Advance past the handoff grace window so tests start isolated.
    vi.advanceTimersByTime(500)
    vi.useRealTimers()
  })

  it("suppresses the indicator during the initial 200ms debounce", async () => {
    await act(async () => {
      root.render(<VideoCallLoading message="Loading room..." />)
    })

    expect(container.querySelector('[role="status"]')).toBeNull()
    expect(container.textContent).toBe("")

    await act(async () => {
      vi.advanceTimersByTime(200)
    })

    expect(container.querySelector('[role="status"]')).not.toBeNull()
    expect(container.textContent).toContain("Loading room...")
  })

  it("keeps the indicator visible seamlessly across consecutive loader mounts", async () => {
    await act(async () => {
      root.render(<VideoCallLoading message="Checking access..." immediate />)
    })

    expect(container.querySelector('[role="status"]')).not.toBeNull()

    await act(async () => {
      root.unmount()
    })
    root = createRoot(container)

    await act(async () => {
      root.render(<VideoCallLoading message="Loading room..." />)
    })

    expect(container.querySelector('[role="status"]')).not.toBeNull()
    expect(container.textContent).toContain("Loading room...")
  })

  it("replaces the spinner with the progress bar after 5s instead of showing both", async () => {
    await act(async () => {
      root.render(<VideoCallLoading message="Loading room..." immediate />)
    })

    expect(container.querySelector('[role="status"]')).not.toBeNull()
    expect(container.textContent).not.toContain("Still connecting...")

    await act(async () => {
      vi.advanceTimersByTime(5000)
    })

    expect(container.querySelector('[role="status"]')).toBeNull()
    expect(container.textContent).toContain("Loading room...")
    expect(container.textContent).toContain("Still connecting...")
  })

  it("uses the localized loadingRoom message when no message prop is passed", async () => {
    await act(async () => {
      root.render(<VideoCallLoading immediate />)
    })

    expect(container.textContent).toContain("Đang tải phòng...")
  })
})

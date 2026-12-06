// @vitest-environment happy-dom
import React, { StrictMode } from "react"
import { act } from "react"
import { createRoot } from "react-dom/client"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

globalThis.IS_REACT_ACT_ENVIRONMENT = true

const routerState = vi.hoisted(() => ({
  pathname: "/verify-email",
}))
const navigateMock = vi.hoisted(() => vi.fn())
const startTourMock = vi.hoisted(() => vi.fn())

vi.mock("react-router-dom", async (importOriginal) => ({
  ...(await importOriginal()),
  useNavigate: () => navigateMock,
  useLocation: () => ({
    pathname: routerState.pathname,
    search: "",
    hash: "",
    state: null,
  }),
}))

vi.mock("@/features/auth", () => ({
  useAuth: () => ({ isAuthenticated: true }),
}))

vi.mock("../context/TourGuideContext", () => ({
  useTourGuide: () => ({
    hasCompletedTour: false,
    isOpen: false,
    startTour: startTourMock,
  }),
}))

import { useTourGuideTrigger } from "./useTourGuideTrigger"

const Harness = () => {
  useTourGuideTrigger()
  return null
}

const render = (path, { strict = false } = {}) => {
  const container = document.createElement("div")
  const root = createRoot(container)
  const renderTree = (nextPath) => {
    routerState.pathname = nextPath
    act(() => {
      root.render(
        strict ? (
          <StrictMode>
            <Harness />
          </StrictMode>
        ) : (
          <Harness />
        ),
      )
    })
  }
  renderTree(path)
  return { root, rerender: renderTree }
}

describe("TASK-183 useTourGuideTrigger resilience", () => {
  beforeEach(() => {
    vi.useFakeTimers()
    routerState.pathname = "/verify-email"
    navigateMock.mockReset()
    startTourMock.mockReset()
    sessionStorage.clear()
    localStorage.clear()
    sessionStorage.setItem("catspeak_just_registered", "true")
  })

  afterEach(() => {
    vi.useRealTimers()
    document.body.innerHTML = ""
  })

  it("fires once after 600ms and consumes the registration flag", () => {
    render("/zh/community")

    act(() => {
      vi.advanceTimersByTime(599)
    })
    expect(startTourMock).not.toHaveBeenCalled()
    expect(sessionStorage.getItem("catspeak_just_registered")).toBe("true")

    act(() => {
      vi.advanceTimersByTime(1)
    })

    expect(startTourMock).toHaveBeenCalledTimes(1)
    expect(startTourMock).toHaveBeenCalledWith(0)
    expect(sessionStorage.getItem("catspeak_just_registered")).toBeNull()
  })

  it("survives a route transition inside the 600ms window and still fires once", () => {
    const { rerender } = render("/verify-email")

    act(() => {
      vi.advanceTimersByTime(200)
    })
    rerender("/zh/community")

    act(() => {
      vi.advanceTimersByTime(1000)
    })

    expect(startTourMock).toHaveBeenCalledTimes(1)
    expect(sessionStorage.getItem("catspeak_just_registered")).toBeNull()
  })

  it("fires exactly once under StrictMode double-invocation", () => {
    render("/zh/community", { strict: true })

    act(() => {
      vi.advanceTimersByTime(1000)
    })

    expect(startTourMock).toHaveBeenCalledTimes(1)
  })

  it("never fires twice when the route changes after the tour started", () => {
    const { rerender } = render("/zh/community")

    act(() => {
      vi.advanceTimersByTime(700)
    })
    expect(startTourMock).toHaveBeenCalledTimes(1)

    rerender("/zh/community/rooms")
    act(() => {
      vi.advanceTimersByTime(1000)
    })

    expect(startTourMock).toHaveBeenCalledTimes(1)
  })

  it("does nothing when the registration flag is absent", () => {
    sessionStorage.removeItem("catspeak_just_registered")
    render("/zh/community")

    act(() => {
      vi.advanceTimersByTime(1000)
    })

    expect(startTourMock).not.toHaveBeenCalled()
  })
})

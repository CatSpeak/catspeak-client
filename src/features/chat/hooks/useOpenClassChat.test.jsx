// @vitest-environment happy-dom
import React, { act, useEffect } from "react"
import { createRoot } from "react-dom/client"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

globalThis.IS_REACT_ACT_ENVIRONMENT = true

const state = vi.hoisted(() => ({
  navigate: vi.fn(),
  ensure: vi.fn(),
  toastError: vi.fn(),
}))

vi.mock("react-router-dom", () => ({
  useNavigate: () => state.navigate,
  useInRouterContext: () => false,
  useLocation: () => ({ pathname: "" }),
}))

vi.mock("@/store/api/coursesApi", () => ({
  useEnsureClassChatGroupMutation: () => [state.ensure],
}))

vi.mock("@/shared/context/LanguageContext", () => ({
  useLanguage: () => ({ t: {} }),
}))

vi.mock("react-hot-toast", () => ({
  toast: { error: state.toastError },
}))

import useOpenClassChat from "./useOpenClassChat"

const Probe = ({ onReady }) => {
  const openClassChat = useOpenClassChat()
  useEffect(() => {
    onReady(openClassChat)
  }, [onReady, openClassChat])
  return null
}

describe("useOpenClassChat ?from= forwarding", () => {
  let container
  let root
  let openChat

  const mount = () => {
    container = document.createElement("div")
    document.body.appendChild(container)
    root = createRoot(container)
    act(() => {
      root.render(
        <Probe
          onReady={(fn) => {
            openChat = fn
          }}
        />,
      )
    })
  }

  const setPathname = (pathname) => {
    window.history.replaceState({}, "", pathname)
  }

  beforeEach(() => {
    setPathname("/workspace/learning/class/7")
    state.navigate.mockReset()
    state.ensure.mockReset()
    state.ensure.mockReturnValue({
      unwrap: () => Promise.resolve({ chatGroupId: 42 }),
    })
    state.toastError.mockReset()
    openChat = null
  })

  afterEach(() => {
    if (root) act(() => root.unmount())
    if (container) container.remove()
    root = null
    container = null
  })

  it("forwards the originating class route for a cached chatGroupId", async () => {
    setPathname("/workspace/learning/class/7")
    mount()

    await act(async () => {
      await openChat({ classId: 7, chatGroupId: 99 })
    })

    expect(state.navigate).toHaveBeenCalledWith(
      "/chat/99?from=%2Fworkspace%2Flearning%2Fclass%2F7",
    )
  })

  it("forwards the teacher class route after ensuring the group", async () => {
    setPathname("/workspace/courses/class/12")
    mount()

    await act(async () => {
      await openChat({ classId: 12, isTeacher: true })
    })

    expect(state.ensure).toHaveBeenCalledWith({ classId: 12, isTeacher: true })
    expect(state.navigate).toHaveBeenCalledWith(
      "/chat/42?from=%2Fworkspace%2Fcourses%2Fclass%2F12",
    )
  })

  it("does not append ?from= when the current route is not a class detail", async () => {
    setPathname("/workspace/profile/5")
    mount()

    await act(async () => {
      await openChat({ classId: 5, chatGroupId: 3 })
    })

    expect(state.navigate).toHaveBeenCalledWith("/chat/3")
  })

  it("accepts an explicit safe class route as the back target", async () => {
    setPathname("/workspace/profile/5")
    mount()

    await act(async () => {
      await openChat({
        chatGroupId: 3,
        from: "/workspace/learning/class/8",
      })
    })

    expect(state.navigate).toHaveBeenCalledWith(
      "/chat/3?from=%2Fworkspace%2Flearning%2Fclass%2F8",
    )
  })

  it("rejects an unsafe explicit back target", async () => {
    setPathname("/workspace/profile/5")
    mount()

    await act(async () => {
      await openChat({
        chatGroupId: 3,
        from: "https://evil.example/workspace/learning/class/8",
      })
    })

    expect(state.navigate).toHaveBeenCalledWith("/chat/3")
  })

  it("still surfaces a missing class id as an error toast", async () => {
    mount()

    await act(async () => {
      await openChat({})
    })

    expect(state.toastError).toHaveBeenCalledTimes(1)
    expect(state.ensure).not.toHaveBeenCalled()
    expect(state.navigate).not.toHaveBeenCalled()
  })
})

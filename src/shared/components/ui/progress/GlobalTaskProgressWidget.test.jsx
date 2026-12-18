// @vitest-environment happy-dom
import React, { act } from "react"
import { createRoot } from "react-dom/client"
import { Provider } from "react-redux"
import { configureStore } from "@reduxjs/toolkit"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import authReducer, { setCredentials } from "@/store/slices/authSlice"
import globalTaskReducer, { addTask } from "@/store/slices/globalTaskSlice"

vi.mock("@/shared/context/LanguageContext", () => ({
  useLanguage: () => ({ t: {} }),
}))

vi.mock("@/shared/hooks/useGlobalTaskProgress.jsx", () => ({
  useGlobalTaskProgress: () => {},
}))

vi.mock("framer-motion", () => ({
  AnimatePresence: ({ children }) => <>{children}</>,
  motion: {
    div: ({ children, ...props }) => <div {...props}>{children}</div>,
  },
}))

import { GlobalTaskProgressWidget } from "./GlobalTaskProgressWidget"

describe("Bug 3 live crash — GlobalTaskProgressWidget auto-removal", () => {
  let container
  let root

  beforeEach(() => {
    globalThis.IS_REACT_ACT_ENVIRONMENT = true
    localStorage.clear()
    sessionStorage.clear()
    container = document.createElement("div")
    document.body.appendChild(container)
    root = createRoot(container)
  })

  afterEach(() => {
    act(() => {
      root.unmount()
    })
    container.remove()
    vi.useRealTimers()
    vi.restoreAllMocks()
  })

  it("auto-removes a completed recording task after 5 seconds without throwing TypeError", async () => {
    vi.useFakeTimers()

    const store = configureStore({
      reducer: {
        auth: authReducer,
        globalTask: globalTaskReducer,
      },
    })
    store.dispatch(
      setCredentials({
        token: "header.eyJleHAiOjk5OTk5OTk5OTl9.sig",
        refreshToken: "rt-1",
      }),
    )
    store.dispatch(
      addTask({
        id: "EG_TEST_RECORDING",
        title: "Bản ghi hình cuộc họp",
        taskType: "VideoRecording",
        status: "SUCCESS",
        progress: 100,
      }),
    )

    await act(async () => {
      root.render(
        <Provider store={store}>
          <GlobalTaskProgressWidget />
        </Provider>,
      )
    })

    expect(store.getState().globalTask.tasks).toHaveLength(1)

    await act(async () => {
      await vi.advanceTimersByTimeAsync(5100)
    })

    expect(store.getState().globalTask.tasks).toHaveLength(0)
  })
})

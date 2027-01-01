// @vitest-environment happy-dom
import React, { act } from "react"
import { createRoot } from "react-dom/client"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

globalThis.IS_REACT_ACT_ENVIRONMENT = true

import { useDesktopWindowPiP } from "./useDesktopWindowPiP"

const createBridge = () => {
  let listener = null
  const unsubscribe = vi.fn()
  return {
    bridge: {
      supportsWindowPiP: true,
      onWindowState: vi.fn((cb) => {
        listener = cb
        return unsubscribe
      }),
    },
    emit: (payload) => listener?.(payload),
    unsubscribe,
  }
}

describe("useDesktopWindowPiP", () => {
  let container
  let root

  beforeEach(() => {
    container = document.createElement("div")
    document.body.appendChild(container)
    root = createRoot(container)
  })

  afterEach(() => {
    act(() => root.unmount())
    document.body.innerHTML = ""
  })

  const Probe = (props) => {
    useDesktopWindowPiP(props)
    return null
  }

  const renderHook = (props) => {
    act(() => {
      root.render(<Probe {...props} />)
    })
  }

  it("enters PiP silently on minimize when in a ready call and exits on restore", () => {
    const { bridge, emit, unsubscribe } = createBridge()
    const enterPiP = vi.fn()
    const exitPiP = vi.fn()
    const scope = { catspeakDesktop: bridge }

    renderHook({ isInCall: true, isCallReady: true, isPiP: false, enterPiP, exitPiP, scope })
    emit({ minimized: true })
    expect(enterPiP).toHaveBeenCalledWith(null, { silent: true })
    expect(exitPiP).not.toHaveBeenCalled()

    renderHook({ isInCall: true, isCallReady: true, isPiP: true, enterPiP, exitPiP, scope })
    emit({ minimized: true })
    expect(enterPiP).toHaveBeenCalledTimes(1)

    emit({ minimized: false })
    expect(exitPiP).toHaveBeenCalledTimes(1)

    act(() => root.unmount())
    expect(unsubscribe).toHaveBeenCalledTimes(1)
  })

  it("ignores minimize when not in a ready call", () => {
    const { bridge, emit } = createBridge()
    const enterPiP = vi.fn()
    const exitPiP = vi.fn()
    const scope = { catspeakDesktop: bridge }

    renderHook({ isInCall: true, isCallReady: false, isPiP: false, enterPiP, exitPiP, scope })
    emit({ minimized: true })
    expect(enterPiP).not.toHaveBeenCalled()

    renderHook({ isInCall: false, isCallReady: true, isPiP: false, enterPiP, exitPiP, scope })
    emit({ minimized: true })
    expect(enterPiP).not.toHaveBeenCalled()

    renderHook({ isInCall: true, isCallReady: true, isPiP: false, autoPiP: false, enterPiP, exitPiP, scope })
    emit({ minimized: true })
    expect(enterPiP).not.toHaveBeenCalled()
  })
})

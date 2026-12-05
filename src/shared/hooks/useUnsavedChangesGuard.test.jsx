// @vitest-environment happy-dom
import React, { act } from "react"
import { createRoot } from "react-dom/client"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import {
  DEFAULT_UNSAVED_MESSAGE,
  useFormDirtyState,
  useUnsavedChangesGuard,
} from "./useUnsavedChangesGuard"

const setGlobalActEnvironment = () => {
  globalThis.IS_REACT_ACT_ENVIRONMENT = true
}

describe("useUnsavedChangesGuard", () => {
  let container
  let root
  let latest

  const Probe = ({ dirty, options }) => {
    const api = useUnsavedChangesGuard(dirty, options)
    React.useEffect(() => {
      latest = api
    }, [api])
    return null
  }

  beforeEach(() => {
    setGlobalActEnvironment()
    document.body.innerHTML = ""
    container = document.createElement("div")
    document.body.appendChild(container)
    root = createRoot(container)
    latest = null
  })

  afterEach(() => {
    act(() => root.unmount())
    container.remove()
    vi.restoreAllMocks()
    vi.unstubAllGlobals()
  })

  const render = (dirty, options) => {
    act(() => root.render(<Probe dirty={dirty} options={options} />))
  }

  it("does not register beforeunload when the form is pristine", () => {
    const addSpy = vi.spyOn(window, "addEventListener")
    render(false)
    expect(addSpy).not.toHaveBeenCalledWith("beforeunload", expect.any(Function))
    expect(latest.isDirty).toBe(false)
  })

  it("registers beforeunload while dirty", () => {
    const addSpy = vi.spyOn(window, "addEventListener")
    render(true)
    expect(latest.isDirty).toBe(true)
    expect(addSpy).toHaveBeenCalledWith("beforeunload", expect.any(Function))
  })

  it("sets returnValue on beforeunload so the browser prompts", () => {
    render(true, { message: "Unsaved work" })
    const event = new Event("beforeunload", { cancelable: true })
    window.dispatchEvent(event)
    expect(event.defaultPrevented).toBe(true)
    expect(event.returnValue).toBe("Unsaved work")
  })

  it("runs the action immediately when the form is pristine", () => {
    render(false)
    const action = vi.fn()
    expect(latest.confirmLeave(action)).toBe(true)
    expect(action).toHaveBeenCalledTimes(1)
  })

  it("blocks the action when the user cancels the confirm dialog", () => {
    render(true)
    vi.stubGlobal("confirm", vi.fn(() => false))
    const action = vi.fn()
    expect(latest.confirmLeave(action)).toBe(false)
    expect(action).not.toHaveBeenCalled()
  })

  it("runs the action when the user accepts the confirm dialog", () => {
    render(true)
    vi.stubGlobal("confirm", vi.fn(() => true))
    const action = vi.fn()
    expect(latest.confirmLeave(action)).toBe(true)
    expect(action).toHaveBeenCalledTimes(1)
  })

  it("respects the enabled flag", () => {
    render(true, { enabled: false })
    expect(latest.isDirty).toBe(false)
    const action = vi.fn()
    latest.confirmLeave(action)
    expect(action).toHaveBeenCalledTimes(1)
  })

  it("exposes a localized fallback message constant", () => {
    expect(DEFAULT_UNSAVED_MESSAGE.length).toBeGreaterThan(0)
  })
})

describe("useFormDirtyState", () => {
  let container
  let root

  const DirtyProbe = ({ snapshot, options, onValue }) => {
    const dirty = useFormDirtyState(snapshot, options)
    React.useEffect(() => {
      onValue(dirty)
    }, [dirty, onValue])
    return null
  }

  beforeEach(() => {
    setGlobalActEnvironment()
    document.body.innerHTML = ""
    container = document.createElement("div")
    document.body.appendChild(container)
    root = createRoot(container)
  })

  afterEach(() => {
    act(() => root.unmount())
    container.remove()
  })

  const render = (snapshot, options) => {
    const onValue = vi.fn()
    act(() => {
      root.render(
        <DirtyProbe snapshot={snapshot} options={options} onValue={onValue} />,
      )
    })
    return onValue
  }

  it("stays clean until the snapshot changes", () => {
    const first = render({ title: "" }, { ready: true })
    expect(first).toHaveBeenLastCalledWith(false)

    const second = render({ title: "Bài kiểm tra" }, { ready: true })
    expect(second).toHaveBeenLastCalledWith(true)
  })

  it("waits for ready before capturing the baseline", () => {
    const hidden = render({ title: "" }, { ready: false })
    expect(hidden).toHaveBeenLastCalledWith(false)

    const hydrated = render({ title: "Hydrated" }, { ready: true })
    expect(hydrated).toHaveBeenLastCalledWith(false)

    const edited = render({ title: "Hydrated + edit" }, { ready: true })
    expect(edited).toHaveBeenLastCalledWith(true)
  })
})

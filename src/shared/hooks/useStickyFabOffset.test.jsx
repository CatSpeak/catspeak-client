// @vitest-environment happy-dom
import React, { act, useRef } from "react"
import { createRoot } from "react-dom/client"
import { afterAll, afterEach, beforeEach, describe, expect, it } from "vitest"
import useStickyFabOffset from "./useStickyFabOffset"

globalThis.IS_REACT_ACT_ENVIRONMENT = true

const originalGetBoundingClientRect = Element.prototype.getBoundingClientRect
const originalInnerHeight = window.innerHeight

const Harness = ({ active = true, label = "bar" }) => {
  const ref = useRef(null)
  useStickyFabOffset(ref, active)

  return (
    <div ref={ref} data-testid={label}>
      sticky bar
    </div>
  )
}

const mount = (element) => {
  const container = document.createElement("div")
  document.body.appendChild(container)
  const root = createRoot(container)
  act(() => {
    root.render(element)
  })
  return { container, root }
}

const unmount = ({ container, root }) => {
  act(() => root.unmount())
  container.remove()
}

describe("useStickyFabOffset", () => {
  beforeEach(() => {
    Object.defineProperty(window, "innerHeight", {
      configurable: true,
      value: 800,
    })
    Element.prototype.getBoundingClientRect = () => ({
      top: 736,
      height: 64,
      bottom: 800,
      left: 0,
      right: 0,
      width: 0,
      x: 0,
      y: 736,
      toJSON: () => ({}),
    })
    document.documentElement.style.removeProperty("--catspeak-fab-bottom")
  })

  afterEach(() => {
    document.documentElement.style.removeProperty("--catspeak-fab-bottom")
  })

  afterAll(() => {
    Element.prototype.getBoundingClientRect = originalGetBoundingClientRect
    Object.defineProperty(window, "innerHeight", {
      configurable: true,
      value: originalInnerHeight,
    })
  })

  it("publishes the measured sticky bar offset", () => {
    const harness = mount(<Harness />)

    expect(
      document.documentElement.style.getPropertyValue("--catspeak-fab-bottom"),
    ).toBe("76px")

    unmount(harness)
  })

  it("keeps the variable while another bar is still active", () => {
    const first = mount(<Harness label="first" />)
    const second = mount(<Harness label="second" />)

    unmount(first)
    expect(
      document.documentElement.style.getPropertyValue("--catspeak-fab-bottom"),
    ).toBe("76px")

    unmount(second)
    expect(
      document.documentElement.style.getPropertyValue("--catspeak-fab-bottom"),
    ).toBe("")
  })

  it("does nothing while inactive", () => {
    const harness = mount(<Harness active={false} />)

    expect(
      document.documentElement.style.getPropertyValue("--catspeak-fab-bottom"),
    ).toBe("")

    unmount(harness)
  })
})

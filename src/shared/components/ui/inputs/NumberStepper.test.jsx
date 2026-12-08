// @vitest-environment happy-dom
import React, { act } from "react"
import { createRoot } from "react-dom/client"
import { renderToStaticMarkup } from "react-dom/server"
import { afterEach, describe, expect, it, vi } from "vitest"
import NumberStepper from "./NumberStepper"

globalThis.IS_REACT_ACT_ENVIRONMENT = true

let container
let root

afterEach(async () => {
  await act(async () => {
    root?.unmount()
  })
  container?.remove()
  root = null
  container = null
})

const mount = async (props = {}) => {
  container = document.createElement("div")
  document.body.appendChild(container)
  root = createRoot(container)
  const onChange = props.onChange || vi.fn()
  await act(async () => {
    root.render(
      <NumberStepper value={5} onChange={onChange} min={2} max={599} {...props} />,
    )
  })
  return { container, onChange }
}

describe("RC-11: NumberStepper dark mode + hover contrast", () => {
  it("keeps every light-only surface paired with an explicit dark counterpart", () => {
    const html = renderToStaticMarkup(<NumberStepper value={3} onChange={() => {}} />)

    // Field surface, border hover/focus and text must all flip in dark mode.
    expect(html).toContain("bg-white dark:bg-[#1A1A1A]")
    expect(html).toContain("dark:hover:border-[#FF6B6B]")
    expect(html).toContain("dark:focus-within:border-[#FF6B6B]")
    expect(html).toContain("text-gray-900 dark:text-white")

    // The − / + hits target needs a visible hover circle in BOTH themes.
    // Light: #E6E6E6 circle + near-black icon; dark: #3D3D3D circle + white icon.
    expect(html).toContain("group-hover:bg-[#E6E6E6]")
    expect(html).toContain("group-hover:text-[#111827]")
    expect(html).toContain("dark:group-hover:bg-[#3D3D3D]")
    expect(html).toContain("dark:group-hover:text-white")
    expect(html).not.toContain("group-hover:bg-primaryBg")
  })

  it("increments and decrements through onChange", async () => {
    const { container: node, onChange } = await mount()
    const [minus, plus] = node.querySelectorAll("button")

    await act(async () => {
      plus.click()
    })
    expect(onChange).toHaveBeenLastCalledWith(6)

    await act(async () => {
      minus.click()
    })
    expect(onChange).toHaveBeenLastCalledWith(4)
  })

  it("disables the decrement button at min and never emits below it", async () => {
    const onChange = vi.fn()
    const { container: node } = await mount({ value: 2, onChange })
    const [minus, plus] = node.querySelectorAll("button")

    expect(minus.disabled).toBe(true)
    expect(plus.disabled).toBe(false)

    await act(async () => {
      minus.click()
    })
    expect(onChange).not.toHaveBeenCalled()
  })

  it("disables the increment button at max and never emits above it", async () => {
    const onChange = vi.fn()
    const { container: node } = await mount({ value: 599, onChange })
    const [minus, plus] = node.querySelectorAll("button")

    expect(plus.disabled).toBe(true)
    expect(minus.disabled).toBe(false)

    await act(async () => {
      plus.click()
    })
    expect(onChange).not.toHaveBeenCalled()
  })

  it("clamps a typed out-of-range value on blur", async () => {
    const onChange = vi.fn()
    const { container: node } = await mount({ value: 5, onChange })
    const input = node.querySelector("input")
    const setValue = Object.getOwnPropertyDescriptor(
      window.HTMLInputElement.prototype,
      "value",
    ).set

    await act(async () => {
      setValue.call(input, "1")
      input.dispatchEvent(new Event("input", { bubbles: true }))
    })
    await act(async () => {
      input.dispatchEvent(new FocusEvent("focusout", { bubbles: true }))
    })

    expect(onChange).toHaveBeenLastCalledWith(2)
  })
})

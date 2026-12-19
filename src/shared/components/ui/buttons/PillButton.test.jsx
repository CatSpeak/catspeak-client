// @vitest-environment happy-dom
import React, { act } from "react"
import { createRoot } from "react-dom/client"
import { renderToStaticMarkup } from "react-dom/server"
import { afterEach, describe, expect, it, vi } from "vitest"
import PillButton from "./PillButton"

globalThis.IS_REACT_ACT_ENVIRONMENT = true

let root = null
afterEach(() => {
  if (root) {
    act(() => root.unmount())
    root = null
  }
  document.body.innerHTML = ""
})

describe("ISS-30: PillButton disabled state is grey, not brand red", () => {
  it("drops the primary red background when disabled", () => {
    const html = renderToStaticMarkup(
      <PillButton variant="primary" disabled>
        Confirm
      </PillButton>,
    )

    expect(html).toContain("bg-[#BFBFBF]")
    expect(html).toContain("dark:bg-[#3A3A3A]")
    expect(html).toContain("text-neutral-800")
    expect(html).toContain("dark:text-neutral-400")
    expect(html).not.toContain("bg-cath-red-700")
    expect(html).toContain("disabled")
  })

  it("keeps the brand background for an enabled primary button", () => {
    const html = renderToStaticMarkup(
      <PillButton variant="primary">Confirm</PillButton>,
    )

    expect(html).toContain("bg-cath-red-700")
    expect(html).not.toContain("bg-[#BFBFBF]")
  })

  it("keeps the secondary variant readable with a dimmed look when disabled", () => {
    const html = renderToStaticMarkup(
      <PillButton variant="secondary" disabled>
        Cancel
      </PillButton>,
    )

    expect(html).toContain("opacity-50")
    expect(html).not.toContain("bg-[#BFBFBF]")
  })

  it("consumes fullWidth prop cleanly as w-full without spreading fullWidth onto DOM button", () => {
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {})
    const container = document.createElement("div")
    document.body.appendChild(container)
    root = createRoot(container)

    act(() => {
      root.render(<PillButton fullWidth>Confirm Payment</PillButton>)
    })

    const btn = container.querySelector("button")
    expect(btn).toBeTruthy()
    expect(btn.getAttribute("fullWidth")).toBeNull()
    expect(btn.getAttribute("fullwidth")).toBeNull()
    expect(btn.className).toContain("w-full")
    const fullWidthWarnings = errorSpy.mock.calls.filter((call) =>
      String(call[0] || "").toLowerCase().includes("fullwidth"),
    )
    expect(fullWidthWarnings).toEqual([])
    errorSpy.mockRestore()
  })
})

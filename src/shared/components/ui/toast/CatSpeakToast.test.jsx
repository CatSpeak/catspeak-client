// @vitest-environment happy-dom
import React, { act } from "react"
import { createRoot } from "react-dom/client"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

globalThis.IS_REACT_ACT_ENVIRONMENT = true

import { CatSpeakToast } from "./CatSpeakToast"

let mounted = null

const renderToast = async (props = {}) => {
  const container = document.createElement("div")
  document.body.appendChild(container)
  const root = createRoot(container)
  await act(async () => {
    root.render(
      <CatSpeakToast title="Room is locked" onDismiss={vi.fn()} {...props} />,
    )
  })
  mounted = { container, root }
  return mounted
}

beforeEach(() => {
  mounted = null
})

afterEach(async () => {
  if (mounted?.root) {
    await act(async () => mounted.root.unmount())
    mounted.container.remove()
  }
  mounted = null
})

// RC-11: Sonner already wraps the toast in <li role="status">. The inner card
// must NOT declare its own live region, otherwise one toast counts as two.
describe("CatSpeakToast a11y (RC-11)", () => {
  it("does not nest a second role=status / aria-live region", async () => {
    const { container } = await renderToast()

    expect(container.querySelector('[role="status"]')).toBeNull()
    expect(container.querySelector("[aria-live]")).toBeNull()
    expect(container.textContent).toContain("Room is locked")
  })

  it("still renders the close control", async () => {
    const { container } = await renderToast()

    const close = container.querySelector('button[aria-label="Close notification"]')
    expect(close).not.toBeNull()
  })
})

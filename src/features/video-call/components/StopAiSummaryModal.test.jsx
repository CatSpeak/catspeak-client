// @vitest-environment happy-dom
import React, { act } from "react"
import { createRoot } from "react-dom/client"
import { afterEach, describe, expect, it, vi } from "vitest"

globalThis.IS_REACT_ACT_ENVIRONMENT = true

vi.mock("@/shared/context/LanguageContext", () => ({
  useLanguage: () => ({ t: {} }),
}))

vi.mock("@/shared/components/ui/Modal", () => ({
  default: ({ open, title, children, footer }) =>
    open ? (
      <div data-testid="modal">
        <h2>{title}</h2>
        <div>{children}</div>
        <div>{footer}</div>
      </div>
    ) : null,
}))

import StopAiSummaryModal from "./StopAiSummaryModal"

let mounted = null

const renderModal = async (props) => {
  const container = document.createElement("div")
  document.body.appendChild(container)
  const root = createRoot(container)
  await act(async () => {
    root.render(<StopAiSummaryModal {...props} />)
  })
  mounted = { container, root }
  return container
}

afterEach(async () => {
  if (mounted?.root) {
    await act(async () => mounted.root.unmount())
    mounted.container.remove()
  }
  mounted = null
})

describe("StopAiSummaryModal", () => {
  it("submits deleteAssets=false by default and deleteAssets=true when checkbox ticked", async () => {
    const onConfirm = vi.fn()
    const container = await renderModal({
      open: true,
      onClose: vi.fn(),
      onConfirm,
      isPending: false,
    })

    const checkbox = container.querySelector("input[type='checkbox']")
    expect(checkbox).not.toBeNull()
    expect(checkbox.checked).toBe(false)

    const confirmBtn = container.querySelector("button[data-testid='confirm-stop-ai-summary']")
    await act(async () => confirmBtn.click())
    expect(onConfirm).toHaveBeenLastCalledWith(false)

    await act(async () => {
      checkbox.click()
    })
    expect(checkbox.checked).toBe(true)

    await act(async () => confirmBtn.click())
    expect(onConfirm).toHaveBeenLastCalledWith(true)
  })
})

// @vitest-environment happy-dom
import React, { act } from "react"
import { createRoot } from "react-dom/client"
import { afterEach, describe, expect, it, vi } from "vitest"

globalThis.IS_REACT_ACT_ENVIRONMENT = true

import AiSummaryQuickBar from "./AiSummaryQuickBar"

let mounted = null

const renderBar = async (props) => {
  const container = document.createElement("div")
  document.body.appendChild(container)
  const root = createRoot(container)
  await act(async () => {
    root.render(<AiSummaryQuickBar {...props} />)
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

describe("AiSummaryQuickBar", () => {
  it("renders nothing when AI summary listening is disabled", async () => {
    const container = await renderBar({
      isAiSummaryEnabled: false,
      onTriggerSummary: vi.fn(),
      t: {},
    })
    expect(container.textContent).toBe("")
  })

  it("renders all 4 quick summary chips and fires mode callbacks on click", async () => {
    const onTriggerSummary = vi.fn()
    const container = await renderBar({
      isAiSummaryEnabled: true,
      aiSummaryStartedAt: Date.now() - 60_000,
      joinedAt: Date.now(),
      disabled: false,
      onTriggerSummary,
      t: {},
    })

    const chips = [...container.querySelectorAll("button[data-summary-mode]")]
    expect(chips.map((c) => c.getAttribute("data-summary-mode"))).toEqual([
      "catch_up",
      "recent_15m",
      "action_items",
      "language_recap",
    ])

    await act(async () => chips[2].click())
    expect(onTriggerSummary).toHaveBeenCalledWith("action_items")
  })

  it("shows late-joiner catch-up banner when user joined >5 minutes after AI started", async () => {
    const onTriggerSummary = vi.fn()
    const now = Date.now()
    const container = await renderBar({
      isAiSummaryEnabled: true,
      aiSummaryStartedAt: now - 12 * 60_000,
      joinedAt: now,
      disabled: false,
      onTriggerSummary,
      t: {},
    })

    const bannerBtn = container.querySelector("button[data-testid='late-joiner-catchup-btn']")
    expect(bannerBtn).not.toBeNull()
    expect(container.textContent).toContain("12")

    await act(async () => bannerBtn.click())
    expect(onTriggerSummary).toHaveBeenCalledWith("catch_up")
  })
})

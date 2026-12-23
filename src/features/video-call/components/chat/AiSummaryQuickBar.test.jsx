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

describe("AiSummaryQuickBar (BYO External AI Agent)", () => {
  it("shows CTA prompt to add external AI agent when none is connected", async () => {
    const onOpenAgentModal = vi.fn()
    const container = await renderBar({
      connectedExternalAgents: [],
      onTriggerSummary: vi.fn(),
      onOpenAgentModal,
      t: {},
    })
    const addBtn = container.querySelector("button[data-testid='open-add-agent-cta']")
    expect(addBtn).not.toBeNull()
    await act(async () => addBtn.click())
    expect(onOpenAgentModal).toHaveBeenCalledTimes(1)
  })

  it("renders 4 canonical modes with Lucide SVG icons, scrollable strip with localized aria-label, no custom input or OS emojis, and triggers each mode", async () => {
    const onTriggerSummary = vi.fn()
    const agent = {
      agentId: "a1",
      agentIdentity: "ext-agent-101-20-a1",
      agentName: "OpenClaw Bot",
      ownerName: "Quang",
      isConnected: true,
    }
    const container = await renderBar({
      connectedExternalAgents: [agent],
      disabled: false,
      onTriggerSummary,
      onOpenAgentModal: vi.fn(),
      t: {
        rooms: {
          videoCall: {
            externalAiAgent: {
              ariaQuickSummaryBar: "Thanh tóm tắt AI nhanh",
            },
          },
        },
      },
    })

    // No custom instruction input
    expect(container.querySelector("input, textarea")).toBeNull()

    // Single-row horizontally scrollable strip with localized aria-label
    const groupStrip = container.querySelector('[role="group"]')
    expect(groupStrip).not.toBeNull()
    expect(groupStrip.getAttribute("aria-label")).toBe("Thanh tóm tắt AI nhanh")
    expect(groupStrip.className).toContain("flex-nowrap")
    expect(groupStrip.className).toContain("overflow-x-auto")

    // Exactly 4 canonical modes
    const chips = [...container.querySelectorAll("button[data-summary-mode]")]
    const expectedModes = ["catch_up", "recent_15m", "action_items", "language_recap"]
    expect(chips.map((c) => c.getAttribute("data-summary-mode"))).toEqual(expectedModes)

    // Lucide SVG icons rendered, no OS emojis
    for (const chip of chips) {
      const svg = chip.querySelector("svg")
      expect(svg).not.toBeNull()
      expect(svg.getAttribute("aria-hidden")).toBe("true")
    }
    ;["📝", "⏱️", "✅", "📚"].forEach((emoji) => {
      expect(container.textContent).not.toContain(emoji)
    })

    // Clicking each chip invokes onTriggerSummary(mode, activeAgent)
    for (let i = 0; i < expectedModes.length; i += 1) {
      await act(async () => chips[i].click())
      expect(onTriggerSummary).toHaveBeenNthCalledWith(i + 1, expectedModes[i], agent)
    }
    expect(onTriggerSummary).toHaveBeenCalledTimes(4)
  })
})

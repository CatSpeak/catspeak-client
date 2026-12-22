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

  it("renders all 4 quick summary chips and passes target external agent on click", async () => {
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
      t: {},
    })

    const chips = [...container.querySelectorAll("button[data-summary-mode]")]
    expect(chips.map((c) => c.getAttribute("data-summary-mode"))).toEqual([
      "catch_up",
      "recent_15m",
      "action_items",
      "language_recap",
    ])

    await act(async () => chips[0].click())
    expect(onTriggerSummary).toHaveBeenCalledWith("catch_up", agent)
  })
})

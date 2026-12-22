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
      <div data-testid="external-agent-modal">
        <h2>{title}</h2>
        <div>{children}</div>
        <div>{footer}</div>
      </div>
    ) : null,
}))

import ExternalAiAgentModal from "./ExternalAiAgentModal"

let mounted = null

const renderModal = async (props) => {
  const container = document.createElement("div")
  document.body.appendChild(container)
  const root = createRoot(container)
  await act(async () => {
    root.render(<ExternalAiAgentModal {...props} />)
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

describe("ExternalAiAgentModal", () => {
  it("lists connected/waiting agents, allows Host/Owner removal, and displays issued credentials & starter snippet", async () => {
    const onRegister = vi.fn().mockResolvedValue(true)
    const onRemove = vi.fn().mockResolvedValue(true)
    const onRefresh = vi.fn().mockResolvedValue(true)

    const container = await renderModal({
      open: true,
      onClose: vi.fn(),
      externalAgents: [
        {
          agentId: "a1",
          agentIdentity: "ext-agent-101-20-a1",
          agentName: "OpenClaw Notes",
          ownerAccountId: 20,
          ownerName: "Quang",
          isConnected: true,
        },
      ],
      canRemoveAgent: () => true,
      myExternalAgent: null,
      lastIssuedCredentials: {
        agentId: "a1",
        agentIdentity: "ext-agent-101-20-a1",
        agentName: "OpenClaw Notes",
        serverUrl: "wss://livekit.catspeak.test",
        roomName: "cs-session-101",
        botToken: "TOP_SECRET_BOT_JWT",
        tokenExpiresAt: Date.now() + 600_000,
        requestTopic: "external-agent-request",
        responseTopic: "external-agent-response",
      },
      onRegister,
      onRefresh,
      onRemove,
      isRegistering: false,
      isRefreshing: false,
      isRemoving: false,
    })

    expect(container.textContent).toContain("OpenClaw Notes")
    expect(container.textContent).toContain("wss://livekit.catspeak.test")
    expect(container.textContent).toContain("cs-session-101")
    // Token masked by default until user clicks reveal
    expect(container.textContent).not.toContain("TOP_SECRET_BOT_JWT")

    const removeBtn = container.querySelector("button[data-testid='remove-agent-a1']")
    expect(removeBtn).not.toBeNull()
    await act(async () => removeBtn.click())
    expect(onRemove).toHaveBeenCalledWith("a1")

    const refreshBtn = container.querySelector("button[data-testid='refresh-agent-token']")
    expect(refreshBtn).not.toBeNull()
    await act(async () => refreshBtn.click())
    expect(onRefresh).toHaveBeenCalledWith("a1")
  })

  it("allows owner to refresh token directly from the agent row after F5 reload and renders safe Python starter code", async () => {
    const onRefresh = vi.fn().mockResolvedValue(true)

    // Case 1: Post-F5 reload — myExternalAgent exists, lastIssuedCredentials is null
    const container = await renderModal({
      open: true,
      onClose: vi.fn(),
      externalAgents: [
        {
          agentId: "a1",
          agentIdentity: "ext-agent-101-20-a1",
          agentName: 'Quang\'s "Super" Bot',
          ownerAccountId: 20,
          ownerName: "Quang",
          isConnected: false,
        },
      ],
      canRemoveAgent: () => true,
      myExternalAgent: {
        agentId: "a1",
        agentIdentity: "ext-agent-101-20-a1",
        agentName: 'Quang\'s "Super" Bot',
        ownerAccountId: 20,
      },
      lastIssuedCredentials: null,
      onRefresh,
      onRemove: vi.fn(),
    })

    const rowRefreshBtn = container.querySelector("button[data-testid='refresh-agent-row-a1']")
    expect(rowRefreshBtn).not.toBeNull()
    await act(async () => rowRefreshBtn.click())
    expect(onRefresh).toHaveBeenCalledWith("a1")

    // Case 2: Credentials issued -> starter snippet safely escapes quotes and uses [] for public broadcast
    await act(async () => mounted.root.unmount())
    mounted.container.remove()
    mounted = null

    const container2 = await renderModal({
      open: true,
      onClose: vi.fn(),
      externalAgents: [],
      lastIssuedCredentials: {
        agentId: "a1",
        agentIdentity: "ext-agent-101-20-a1",
        agentName: 'Quang\'s "Super" Bot',
        serverUrl: "wss://livekit.catspeak.test",
        roomName: "cs-session-101",
        botToken: "SECRET_JWT",
        requestTopic: "external-agent-request",
        responseTopic: "external-agent-response",
      },
      onRefresh,
      onRemove: vi.fn(),
    })

    const toggleCodeBtn = Array.from(container2.querySelectorAll("button")).find((b) =>
      b.textContent.includes("Python"),
    )
    expect(toggleCodeBtn).toBeDefined()
    await act(async () => toggleCodeBtn.click())

    const codeBlock = container2.querySelector("pre code")
    expect(codeBlock).not.toBeNull()
    expect(codeBlock.textContent).toContain("rtc.AudioStream(track, sample_rate=16000, num_channels=1)")
    expect(codeBlock.textContent).toContain('dest = [] if reply["is_public"] else [str(req.get("requester_id"))]')
    expect(codeBlock.textContent).toContain('"agent_name": "Quang\'s \\"Super\\" Bot"')
    expect(codeBlock.textContent).not.toContain("SECRET_JWT")
  })
})

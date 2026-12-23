// @vitest-environment happy-dom
import React, { act } from "react"
import { createRoot } from "react-dom/client"
import { afterEach, describe, expect, it, vi } from "vitest"

globalThis.IS_REACT_ACT_ENVIRONMENT = true

const mockTranslations = vi.hoisted(() => ({ current: {} }))

vi.mock("@/shared/context/LanguageContext", () => ({
  useLanguage: () => ({ t: mockTranslations.current }),
}))

vi.mock("@/shared/components/ui/Modal", () => ({
  default: ({ open, title, children, footer, fullScreenOnMobile }) =>
    open ? (
      <div
        data-testid="external-agent-modal"
        data-fullscreen-mobile={String(Boolean(fullScreenOnMobile))}
      >
        {typeof title === "string" ? <h2>{title}</h2> : title}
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
  mockTranslations.current = {}
  vi.useRealTimers()
})

describe("ExternalAiAgentModal", () => {
  it("lists connected agent with /1 cap, receive-only privacy notice, credentials, motion-reduce classes, and removal confirmation", async () => {
    const onRegister = vi.fn().mockResolvedValue(true)
    const onRemove = vi.fn().mockResolvedValue(true)
    const onRefresh = vi.fn().mockResolvedValue(true)

    const container = await renderModal({
      open: true,
      onClose: vi.fn(),
      canManageExternalAgent: true,
      isExternalAgentSupported: true,
      currentUserId: 20,
      sessionId: 101,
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
        ownerAccountId: 20,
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
      isRefreshing: true,
      isRemoving: false,
    })

    // /1 cap displayed and add form hidden when at cap
    expect(container.textContent).toContain("(1/1)")
    expect(container.textContent).not.toContain("/5")
    expect(container.querySelector("#external-agent-name-input")).toBeNull()

    // Truthful receive-only privacy notice (audio, camera video, screen share)
    expect(container.textContent).toContain("chỉ nhận dữ liệu")
    expect(container.textContent).toContain("âm thanh")
    expect(container.textContent).toContain("video camera")
    expect(container.textContent).toContain("chia sẻ màn hình")

    // Main modal uses fullScreenOnMobile={true}; motion-reduce:animate-none on pulse/spin
    const mainModal = container.querySelector('[data-testid="external-agent-modal"]')
    expect(mainModal?.getAttribute("data-fullscreen-mobile")).toBe("true")
    expect(container.querySelector(".animate-pulse.motion-reduce\\:animate-none")).not.toBeNull()
    expect(container.querySelector(".animate-spin.motion-reduce\\:animate-none")).not.toBeNull()

    expect(container.textContent).toContain("OpenClaw Notes")
    expect(container.textContent).toContain("wss://livekit.catspeak.test")
    expect(container.textContent).toContain("cs-session-101")
    // Token masked by default until user clicks reveal
    expect(container.textContent).not.toContain("TOP_SECRET_BOT_JWT")

    // Clicking remove opens confirmation modal first (does not call onRemove immediately)
    const removeBtn = container.querySelector("button[data-testid='remove-agent-a1']")
    expect(removeBtn).not.toBeNull()
    await act(async () => removeBtn.click())
    expect(onRemove).not.toHaveBeenCalled()

    const modals = container.querySelectorAll('[data-testid="external-agent-modal"]')
    expect(modals.length).toBe(2)
    expect(modals[1].getAttribute("data-fullscreen-mobile")).toBe("false")
    expect(modals[1].textContent).toContain("OpenClaw Notes")

    const confirmBtn = Array.from(modals[1].querySelectorAll("button")).find((b) =>
      b.textContent.includes("Gỡ agent"),
    )
    expect(confirmBtn).toBeDefined()
    await act(async () => confirmBtn.click())
    expect(onRemove).toHaveBeenCalledWith("a1")

    const refreshBtn = container.querySelector("button[data-testid='refresh-agent-token']")
    expect(refreshBtn).not.toBeNull()
    expect(refreshBtn.disabled).toBe(true)
  })

  it("shows 0/1 cap and allows registering a new agent when room has no external agent", async () => {
    const onRegister = vi.fn().mockResolvedValue(true)
    const container = await renderModal({
      open: true,
      onClose: vi.fn(),
      canManageExternalAgent: true,
      isExternalAgentSupported: true,
      currentUserId: 20,
      sessionId: 101,
      externalAgents: [],
      onRegister,
    })

    expect(container.textContent).toContain("(0/1)")
    const input = container.querySelector("#external-agent-name-input")
    expect(input).not.toBeNull()
  })

  it("renders read-only mode when canManageExternalAgent is false", async () => {
    const container = await renderModal({
      open: true,
      onClose: vi.fn(),
      canManageExternalAgent: false,
      isExternalAgentSupported: true,
      currentUserId: 20,
      sessionId: 101,
      externalAgents: [
        {
          agentId: "a1",
          agentIdentity: "ext-agent-101-30-a1",
          agentName: "Minh Bot",
          ownerAccountId: 30,
          ownerName: "Minh",
          isConnected: true,
        },
      ],
      canRemoveAgent: () => true,
      myExternalAgent: {
        agentId: "a1",
        agentIdentity: "ext-agent-101-30-a1",
      },
      lastIssuedCredentials: {
        agentId: "a1",
        serverUrl: "wss://livekit.catspeak.test",
        roomName: "cs-session-101",
        botToken: "SECRET",
      },
      onRegister: vi.fn(),
      onRefresh: vi.fn(),
      onRemove: vi.fn(),
    })

    const notice = container.querySelector('[data-testid="external-agent-readonly-notice"]')
    expect(notice).not.toBeNull()
    expect(notice.textContent).toContain("chế độ chỉ đọc")
    expect(notice.textContent).toContain("Minh Bot")
    expect(notice.textContent).toContain("Minh")

    expect(container.querySelector("#external-agent-name-input")).toBeNull()
    expect(container.querySelector("button[data-testid='refresh-agent-token']")).toBeNull()
    expect(container.querySelector("button[data-testid='refresh-agent-row-a1']")).toBeNull()
    expect(container.querySelector("button[data-testid='remove-agent-a1']")).toBeNull()
    expect(container.textContent).not.toContain("Bot Token (JWT)")
    expect(container.textContent).not.toContain("wss://livekit.catspeak.test")
  })

  it("shows confirmRemoveOtherOwnerMessage mentioning owner name and supports cancel", async () => {
    const onRemove = vi.fn().mockResolvedValue(true)
    const container = await renderModal({
      open: true,
      onClose: vi.fn(),
      canManageExternalAgent: true,
      isExternalAgentSupported: true,
      currentUserId: 20,
      sessionId: 101,
      externalAgents: [
        {
          agentId: "a2",
          agentIdentity: "ext-agent-101-30-a2",
          agentName: "Shared Notes Bot",
          ownerAccountId: 30,
          ownerName: "Minh",
          isConnected: true,
        },
      ],
      canRemoveAgent: () => true,
      onRemove,
    })

    const removeBtn = container.querySelector("button[data-testid='remove-agent-a2']")
    expect(removeBtn).not.toBeNull()
    await act(async () => removeBtn.click())

    const modals = container.querySelectorAll('[data-testid="external-agent-modal"]')
    expect(modals.length).toBe(2)
    expect(modals[1].textContent).toContain("This agent was added by Minh.")

    const cancelBtn = Array.from(modals[1].querySelectorAll("button")).find((b) =>
      b.textContent.includes("Hủy"),
    )
    expect(cancelBtn).toBeDefined()
    await act(async () => cancelBtn.click())
    expect(onRemove).not.toHaveBeenCalled()
    expect(container.querySelectorAll('[data-testid="external-agent-modal"]').length).toBe(1)

    await act(async () => removeBtn.click())
    const modalsAfterReopen = container.querySelectorAll('[data-testid="external-agent-modal"]')
    const confirmBtn = Array.from(modalsAfterReopen[1].querySelectorAll("button")).find((b) =>
      b.textContent.includes("Gỡ agent"),
    )
    await act(async () => confirmBtn.click())
    expect(onRemove).toHaveBeenCalledWith("a2")
  })

  it("renders mm:ss countdown for future tokenExpiresAt and expired text for past tokenExpiresAt", async () => {
    vi.useFakeTimers()
    const baseNow = 1_700_000_000_000
    vi.setSystemTime(baseNow)

    const container = await renderModal({
      open: true,
      onClose: vi.fn(),
      canManageExternalAgent: true,
      isExternalAgentSupported: true,
      currentUserId: 20,
      sessionId: 101,
      externalAgents: [],
      lastIssuedCredentials: {
        agentId: "a1",
        ownerAccountId: 20,
        serverUrl: "wss://livekit.catspeak.test",
        roomName: "cs-session-101",
        botToken: "SECRET_JWT",
        tokenExpiresAt: baseNow + 125_000,
      },
    })

    const futureCountdown = container.querySelector('[data-testid="token-expiry-countdown"]')
    expect(futureCountdown).not.toBeNull()
    expect(futureCountdown.textContent).toContain("02:05")

    await act(async () => mounted.root.unmount())
    mounted.container.remove()
    mounted = null

    const expiredContainer = await renderModal({
      open: true,
      onClose: vi.fn(),
      canManageExternalAgent: true,
      isExternalAgentSupported: true,
      currentUserId: 20,
      sessionId: 101,
      externalAgents: [],
      lastIssuedCredentials: {
        agentId: "a1",
        ownerAccountId: 20,
        serverUrl: "wss://livekit.catspeak.test",
        roomName: "cs-session-101",
        botToken: "SECRET_JWT",
        tokenExpiresAt: baseNow - 10_000,
      },
    })

    const expiredCountdown = expiredContainer.querySelector('[data-testid="token-expiry-countdown"]')
    expect(expiredCountdown).not.toBeNull()
    expect(expiredCountdown.textContent).toContain("Join token expired")
  })

  it("allows owner to refresh token from agent row after reload and renders hardened Python starter snippet", async () => {
    const onRefresh = vi.fn().mockResolvedValue(true)

    // Case 1: Post-F5 reload — myExternalAgent exists, lastIssuedCredentials is null
    const container = await renderModal({
      open: true,
      onClose: vi.fn(),
      canManageExternalAgent: true,
      isExternalAgentSupported: true,
      currentUserId: 20,
      sessionId: 101,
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

    // Case 2: Credentials issued -> hardened Python starter snippet
    await act(async () => mounted.root.unmount())
    mounted.container.remove()
    mounted = null

    const container2 = await renderModal({
      open: true,
      onClose: vi.fn(),
      canManageExternalAgent: true,
      isExternalAgentSupported: true,
      currentUserId: 20,
      sessionId: 101,
      externalAgents: [],
      lastIssuedCredentials: {
        agentId: "a1",
        agentIdentity: "ext-agent-101-20-a1",
        agentName: 'Quang\'s "Super" Bot',
        ownerAccountId: 20,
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
    const snippet = codeBlock.textContent
    expect(snippet).toContain("MAX_TRANSCRIPT_ITEMS = 200")
    expect(snippet).toContain("deque(maxlen=MAX_TRANSCRIPT_ITEMS)")
    expect(snippet).toContain("try:")
    expect(snippet).toContain("except (UnicodeDecodeError, json.JSONDecodeError):")
    expect(snippet).toContain("AUTHORIZED_IDENTITIES = ")
    expect(snippet).toContain("if packet.participant is None:")
    expect(snippet).toContain("if not sender_id or sender_id not in authorized_identities:")
    expect(snippet).toContain("if not is_public and not requester_id:")
    expect(snippet).toContain("dest = [] if is_public else [requester_id]")
    expect(snippet).not.toContain('str(req.get("requester_id"))')
    expect(snippet).toContain('"agent_name": "Quang\'s \\"Super\\" Bot"')
    expect(snippet).not.toContain("SECRET_JWT")
    expect(/[\u{1F300}-\u{1FAFF}]/u.test(snippet)).toBe(false)
  })

  it("renders localized aria-labels on icon buttons", async () => {
    mockTranslations.current = {
      rooms: {
        videoCall: {
          externalAiAgent: {
            ariaRemoveAgent: "Remove agent {{name}}",
            ariaCopyServerUrl: "Localized copy server URL",
            ariaCopyRoomName: "Localized copy room name",
            ariaShowToken: "Localized show token",
            ariaHideToken: "Localized hide token",
            ariaCopyBotToken: "Localized copy token",
            ariaCopySnippet: "Localized copy snippet",
          },
        },
      },
    }

    const container = await renderModal({
      open: true,
      onClose: vi.fn(),
      canManageExternalAgent: true,
      isExternalAgentSupported: true,
      currentUserId: 20,
      sessionId: 101,
      externalAgents: [
        {
          agentId: "a1",
          agentIdentity: "ext-agent-101-20-a1",
          agentName: "OpenClaw Notes",
          ownerAccountId: 20,
          isConnected: true,
        },
      ],
      canRemoveAgent: () => true,
      lastIssuedCredentials: {
        agentId: "a1",
        ownerAccountId: 20,
        serverUrl: "wss://livekit.catspeak.test",
        roomName: "cs-session-101",
        botToken: "SECRET_JWT",
      },
    })

    expect(
      container
        .querySelector("button[data-testid='remove-agent-a1']")
        ?.getAttribute("aria-label"),
    ).toBe("Remove agent OpenClaw Notes")
    expect(container.querySelector('button[aria-label="Localized copy server URL"]')).not.toBeNull()
    expect(container.querySelector('button[aria-label="Localized copy room name"]')).not.toBeNull()
    expect(container.querySelector('button[aria-label="Localized copy token"]')).not.toBeNull()

    const showTokenBtn = container.querySelector('button[aria-label="Localized show token"]')
    expect(showTokenBtn).not.toBeNull()
    await act(async () => showTokenBtn.click())
    expect(container.querySelector('button[aria-label="Localized hide token"]')).not.toBeNull()

    const toggleCodeBtn = Array.from(container.querySelectorAll("button")).find((b) =>
      b.textContent.includes("Python"),
    )
    await act(async () => toggleCodeBtn.click())
    expect(container.querySelector('button[aria-label="Localized copy snippet"]')).not.toBeNull()
  })
})

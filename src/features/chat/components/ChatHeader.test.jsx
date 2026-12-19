// @vitest-environment happy-dom
import React, { act } from "react"
import { createRoot } from "react-dom/client"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

globalThis.IS_REACT_ACT_ENVIRONMENT = true

vi.mock("react-router-dom", () => ({
  useNavigate: () => vi.fn(),
}))

vi.mock("react-redux", () => ({
  useSelector: (selector) =>
    selector({
      notification: { friendOnlineStatus: {}, friendLastSeen: {} },
    }),
}))

vi.mock("@/shared/context/LanguageContext", () => ({
  useLanguage: () => ({
    t: {
      chat: {
        memberCount: "{{count}} members",
        online: "Online",
        call: { voiceCall: "Voice call", videoCall: "Video call" },
        searchMessages: "Search messages",
        toggleInfoPanel: "Toggle info panel",
      },
    },
  }),
}))

vi.mock("@/shared/hooks/useTimezone", () => ({
  useTimezone: () => ({ formatRelative: () => "2 hours ago" }),
}))

import ChatHeader from "./ChatHeader"

const noop = () => {}

const renderHeader = (conversation) => {
  const container = document.createElement("div")
  document.body.appendChild(container)
  const root = createRoot(container)
  act(() => {
    root.render(
      <ChatHeader
        conversation={conversation}
        onBack={noop}
        onToggleInfo={noop}
        onToggleSearch={noop}
        onStartCall={noop}
      />,
    )
  })
  return { container, root }
}

describe("ChatHeader mobile title layout (C9a-05)", () => {
  let rendered

  beforeEach(() => {
    rendered = null
  })

  afterEach(() => {
    if (rendered) {
      act(() => rendered.root.unmount())
      rendered.container.remove()
    }
  })

  it("gives the conversation title flex space and exposes the full name as a tooltip", () => {
    const name = "Class - Lớp Giao Tiếp Nâng Cao Cho Người Mới"
    rendered = renderHeader({
      name,
      friend: { id: 15, username: "co_linh", isOnline: true },
    })

    const { container } = rendered
    const header = container.firstElementChild
    expect(header.className).toContain("px-2")
    expect(header.className).toContain("sm:px-4")

    const title = container.querySelector("h2")
    expect(title.textContent).toBe(name)
    expect(title.getAttribute("title")).toBe(name)
    expect(title.className).toContain("truncate")

    const titleWrap = title.parentElement
    expect(titleWrap.className).toContain("min-w-0")
    expect(titleWrap.className).toContain("flex-1")
  })

  it("compacts mobile actions so the title is not squeezed by call buttons", () => {
    rendered = renderHeader({
      name: "co_linh",
      friend: { id: 15, username: "co_linh", isOnline: true },
    })

    const { container } = rendered
    const voiceButton = container.querySelector('[aria-label="Voice call"]')
    const videoButton = container.querySelector('[aria-label="Video call"]')

    expect(voiceButton.className).toContain("hidden")
    expect(voiceButton.className).toContain("xs:inline-flex")
    expect(videoButton.className).toContain("hidden")
    expect(videoButton.className).toContain("xs:inline-flex")

    const actionGroup = voiceButton.parentElement
    expect(actionGroup.className).toContain("shrink-0")
    expect(actionGroup.className).toContain("gap-0")
    expect(actionGroup.className).toContain("sm:gap-1")
  })

  it("exposes the full group name as a tooltip too", () => {
    const name = "Lớp Giao Tiếp Nhóm Nâng Cao"
    rendered = renderHeader({
      isGroup: true,
      name,
      participants: [{ id: 1 }, { id: 2 }],
    })

    const { container } = rendered
    const title = container.querySelector("h2")
    expect(title.textContent).toBe(name)
    expect(title.getAttribute("title")).toBe(name)
    expect(container.textContent).toContain("2 members")
  })
})

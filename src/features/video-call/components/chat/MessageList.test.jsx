// @vitest-environment happy-dom
import React, { act } from "react"
import { createRoot } from "react-dom/client"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

globalThis.IS_REACT_ACT_ENVIRONMENT = true

vi.mock("./MessageBubble", () => ({
  default: ({ msg, index, isGroupedWithPrev }) => (
    <div
      data-testid="message-bubble"
      data-index={index}
      data-grouped={String(Boolean(isGroupedWithPrev))}
    >
      {msg.text}
    </div>
  ),
}))

import MessageList from "./MessageList"

const makeMessages = (count) => {
  const baseTime = new Date("2026-01-01T10:00:00Z").getTime()
  return Array.from({ length: count }, (_, i) => ({
    id: `m-${i}`,
    text: `Message ${i}`,
    from: { identity: "sender-1", name: "Alice", isLocal: false },
    timestamp: new Date(baseTime + i * 1000).toISOString(),
  }))
}

const t = {
  rooms: {
    chatBox: {
      loadOlder: "Load older ({{count}})",
      scrollToBottom: "Scroll to bottom",
    },
  },
}

describe("MessageList windowing", () => {
  let container
  let root

  beforeEach(() => {
    container = document.createElement("div")
    document.body.appendChild(container)
    root = createRoot(container)
  })

  afterEach(() => {
    act(() => root.unmount())
    container.remove()
  })

  it("renders only the latest 80 messages and a Load older button with remaining count 40", () => {
    act(() => {
      root.render(<MessageList messages={makeMessages(120)} t={t} />)
    })

    const bubbles = container.querySelectorAll(
      '[data-testid="message-bubble"]',
    )
    expect(bubbles).toHaveLength(80)
    expect(bubbles[0].textContent).toBe("Message 40")
    expect(bubbles[79].textContent).toBe("Message 119")

    const loadOlder = container.querySelector(
      '[data-testid="chat-load-older"]',
    )
    expect(loadOlder).not.toBeNull()
    expect(loadOlder.textContent).toBe("Load older (40)")
  })

  it("renders all 120 messages and hides the Load older button after clicking it", () => {
    act(() => {
      root.render(<MessageList messages={makeMessages(120)} t={t} />)
    })

    const loadOlder = container.querySelector(
      '[data-testid="chat-load-older"]',
    )
    expect(loadOlder).not.toBeNull()

    act(() => {
      loadOlder.dispatchEvent(new MouseEvent("click", { bubbles: true }))
    })

    expect(
      container.querySelectorAll('[data-testid="message-bubble"]'),
    ).toHaveLength(120)
    expect(
      container.querySelector('[data-testid="chat-load-older"]'),
    ).toBeNull()
  })

  it("uses plain div wrappers without per-message framer-motion wrapper overhead", () => {
    act(() => {
      root.render(<MessageList messages={makeMessages(120)} t={t} />)
    })

    const bubbles = container.querySelectorAll(
      '[data-testid="message-bubble"]',
    )
    expect(bubbles).toHaveLength(80)
    bubbles.forEach((bubble) => {
      const wrapper = bubble.parentElement
      expect(wrapper.tagName).toBe("DIV")
      expect(wrapper.getAttribute("style")).toBeNull()
    })
  })

  it("preserves isGroupedWithPrev across the window boundary", () => {
    act(() => {
      root.render(<MessageList messages={makeMessages(120)} t={t} />)
    })

    const firstVisible = container.querySelector(
      '[data-testid="message-bubble"]',
    )
    expect(firstVisible.getAttribute("data-index")).toBe("40")
    expect(firstVisible.getAttribute("data-grouped")).toBe("true")
    expect(firstVisible.parentElement.className).toBe("mt-1")

    const secondVisible = firstVisible.parentElement.nextElementSibling
    expect(secondVisible.querySelector('[data-index="41"]')).not.toBeNull()
  })
})

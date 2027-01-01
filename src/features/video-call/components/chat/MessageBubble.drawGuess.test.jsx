// @vitest-environment happy-dom
import React, { act } from "react"
import { createRoot } from "react-dom/client"
import { afterEach, describe, expect, it, vi } from "vitest"

globalThis.IS_REACT_ACT_ENVIRONMENT = true

vi.mock("@/shared/hooks/useTimezone", () => ({
  useTimezone: () => ({ formatTime: () => "10:00" }),
}))

vi.mock("@/shared/utils/linkUtils", () => ({
  FormattedText: ({ text }) => <span>{text}</span>,
  findUrlsInText: () => [],
}))

import MessageBubble from "./MessageBubble"

let mounted = null

afterEach(async () => {
  if (mounted?.root) {
    await act(async () => mounted.root.unmount())
    mounted.container.remove()
  }
  mounted = null
})

describe("MessageBubble CatSketch correct answer styling", () => {
  it("highlights a correct guess bubble in emerald green with badge and points", async () => {
    const container = document.createElement("div")
    document.body.appendChild(container)
    const root = createRoot(container)
    await act(async () => {
      root.render(
        <MessageBubble
          msg={{
            id: "ok-1",
            message: "con mèo",
            timestamp: Date.now(),
            isCorrectGuess: true,
            pointsEarned: 175,
            from: { identity: "3", name: "Alice", isLocal: true },
          }}
          t={{ rooms: { game: { drawGuess: { correctAnswerBadge: "Đáp án chính xác!" } } } }}
        />,
      )
    })
    mounted = { container, root }

    expect(container.innerHTML).toContain("bg-emerald-600")
    expect(container.textContent).toContain("Đáp án chính xác!")
    expect(container.textContent).toContain("+175")
    expect(container.textContent).toContain("con mèo")
  })
})

// @vitest-environment happy-dom
import React from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { describe, expect, it, vi } from "vitest"

vi.mock("@/features/video-call/context/GlobalVideoCallProvider", () => ({
  useGlobalVideoCall: () => ({ user: { fullName: "Tester" } }),
}))

vi.mock("@/shared/hooks/useTimezone", () => ({
  useTimezone: () => ({ formatTime: () => "10:00" }),
}))

import MessageBubble from "./MessageBubble"

const t = {
  rooms: {
    chatBox: {
      aiAssistant: "Trợ lý Cat Speak",
      aiFollowUpHeader: "GỢI Ý CÂU HỎI TIẾP THEO CHO AI:",
      aiErrorTitle: "Không thể kết nối trợ lý",
      aiErrorResponse: "Vui lòng thử lại.",
      aiTypingResponse: "AI đang soạn câu trả lời...",
      aiRetry: "Thử lại",
      reply: "Trả lời",
      you: "Bạn",
    },
  },
}

describe("MessageBubble", () => {
  it("renders an unwrapped AI answer instead of raw JSON", () => {
    const html = renderToStaticMarkup(
      <MessageBubble
        t={t}
        msg={{
          id: "ai-1",
          message: '{"answer": "Apple là quả táo."}',
          from: { name: "Public AI", isAi: true },
          status: "done",
          followUpSuggestions: ["Cách phát âm?"],
        }}
      />,
    )

    expect(html).toContain("Apple là quả táo.")
    expect(html).not.toContain('{"answer"')
    expect(html).toContain("Cách phát âm?")
  })

  it("renders starter greeting suggestions in light mode", () => {
    const html = renderToStaticMarkup(
      <MessageBubble
        t={t}
        msg={{
          isStarterGreeting: true,
          suggestions: [{ id: "s1", vi: "Xin chào", targetText: "Hello" }],
          topicInfo: { topicNameVi: "Chào hỏi" },
        }}
      />,
    )

    expect(html).toContain("Xin chào")
    expect(html).toContain("Hello")
  })

  it("hides the retry button for terminal quota errors", () => {
    const html = renderToStaticMarkup(
      <MessageBubble
        t={t}
        onRetryAi={() => {}}
        msg={{
          id: "err-429",
          message: "Bạn đã đạt giới hạn sử dụng AI hôm nay.",
          status: "error",
          from: {
            name: "Cat Speak",
            isSystem: true,
            isAi: true,
            errorCode: "AI_DAILY_TOKEN_LIMIT_EXCEEDED",
            retryable: false,
          },
        }}
      />,
    )

    expect(html).not.toContain("Thử lại")
  })

  it("hides the retry button for policy denial errors", () => {
    const html = renderToStaticMarkup(
      <MessageBubble
        t={t}
        onRetryAi={() => {}}
        msg={{
          id: "err-403",
          message: "Host đã tắt quyền sử dụng AI Chat riêng tư.",
          status: "error",
          from: {
            name: "Cat Speak",
            isSystem: true,
            isAi: true,
            errorCode: "PRIVATE_AI_DISABLED_BY_HOST",
            retryable: false,
          },
        }}
      />,
    )

    expect(html).not.toContain("Thử lại")
  })

  it("keeps the retry button for transient errors", () => {
    const html = renderToStaticMarkup(
      <MessageBubble
        t={t}
        onRetryAi={() => {}}
        msg={{
          id: "err-network",
          message: "Kết nối bị gián đoạn.",
          status: "error",
          from: {
            name: "Cat Speak",
            isSystem: true,
            isAi: true,
            errorCode: "AI_NETWORK_ERROR",
            retryable: true,
          },
        }}
      />,
    )

    expect(html).toContain("Thử lại")
  })
})

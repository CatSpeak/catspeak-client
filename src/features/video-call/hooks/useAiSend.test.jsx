// @vitest-environment happy-dom
import React, { act, useEffect } from "react"
import { createRoot } from "react-dom/client"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

globalThis.IS_REACT_ACT_ENVIRONMENT = true

const mockChatPublicAi = vi.hoisted(() => vi.fn())
const mockChatPrivateAi = vi.hoisted(() => vi.fn())
const mockGenerateRoomSummary = vi.hoisted(() => vi.fn())
const mockShareRoomSummary = vi.hoisted(() => vi.fn())

vi.mock("react-redux", () => ({
  useSelector: (selector) =>
    selector({
      videoCall: {
        callInfo: {
          apiRoomId: 353,
          roomId: 353,
          sessionId: 3081,
          user: { accountId: 101 },
        },
      },
    }),
}))

vi.mock("@livekit/components-react", () => ({
  useChat: () => ({ chatMessages: [], send: vi.fn() }),
}))

vi.mock("@/store/api/aiApi", async (importOriginal) => {
  const actual = await importOriginal()
  return {
    ...actual,
    useChatPublicAiMutation: () => [mockChatPublicAi],
    useChatPrivateAiMutation: () => [mockChatPrivateAi],
    useGenerateRoomSummaryMutation: () => [mockGenerateRoomSummary],
    useShareRoomSummaryMutation: () => [mockShareRoomSummary],
  }
})

vi.mock("@/store/api/roomsApi", () => ({
  useGetRoomStateQuery: () => ({
    data: { settings: { allowMemberPrivateAi: true } },
  }),
}))

vi.mock("@/shared/context/LanguageContext", () => ({
  useLanguage: () => ({
    t: {
      rooms: {
        chatBox: {
          you: "Bạn",
          aiErrorResponse:
            "Timeout hoặc lỗi mạng khi trợ lý AI xử lý câu hỏi. Vui lòng thử lại.",
          aiTimeout:
            "Kết nối tới trợ lý AI bị gián đoạn. Vui lòng kiểm tra mạng và thử lại.",
        },
      },
    },
  }),
}))

vi.mock("react-hot-toast", () => ({
  toast: { error: vi.fn(), success: vi.fn() },
}))

import {
  GlobalVideoCallContext,
  IDLE_VALUE,
} from "@/features/video-call/context/videoCallContext"
import { useChatManager } from "./useChatManager"
import { useAiSend } from "./useAiSend"

describe("AI chat room send flow (useAiMessages -> useChatManager -> Context -> useAiSend)", () => {
  let container
  let root

  beforeEach(() => {
    sessionStorage.clear()
    mockChatPublicAi.mockReset()
    mockChatPrivateAi.mockReset()
    mockGenerateRoomSummary.mockReset()
    mockShareRoomSummary.mockReset()
    container = document.createElement("div")
    document.body.appendChild(container)
    root = createRoot(container)
  })

  afterEach(() => {
    act(() => root.unmount())
    document.body.innerHTML = ""
    vi.restoreAllMocks()
  })

  it("exposes appendAssistantTurn through IDLE_VALUE and useChatManager, preserves HTTP 200 answer, and carries thread context to follow-ups", async () => {
    expect(typeof IDLE_VALUE.appendAssistantTurn).toBe("function")

    mockChatPrivateAi
      .mockReturnValueOnce({
        unwrap: async () => ({
          status: "success",
          message: "Message processed successfully.",
          answer: "📌 你 (nǐ) → Nghĩa: bạn",
          follow_up_questions: ["Đặt câu với 你?"],
        }),
      })
      .mockReturnValueOnce({
        unwrap: async () => ({
          status: "success",
          message: "Message processed successfully.",
          answer: "你好！(Nǐ hǎo!)",
          follow_up_questions: [],
        }),
      })

    let latestChatMgr = null
    let latestSendAiMessage = null

    const InnerConsumer = () => {
      const { sendAiMessage } = useAiSend()
      useEffect(() => {
        latestSendAiMessage = sendAiMessage
      }, [sendAiMessage])
      return null
    }

    const Harness = () => {
      const chatMgr = useChatManager({
        lkRoom: null,
        receiveSystemMsgs: false,
        currentUserId: 101,
        participants: [],
        panelState: {
          showChat: true,
          isChatCollapsed: true,
          isAiCollapsed: false,
        },
      })

      useEffect(() => {
        latestChatMgr = chatMgr
      }, [chatMgr])

      const contextValue = {
        ...IDLE_VALUE,
        currentUserId: 101,
        lkRoomName: "room_353",
        room: { id: 353, languageType: "zh", name: "Brief Meeting" },
        id: 353,
        user: { accountId: 101, tier: "Free" },
        isHost: false,
        aiMessages: chatMgr.combinedAiMessages,
        addOptimisticAiMessage: chatMgr.addOptimisticAiMessage,
        updateAiInteraction: chatMgr.updateAiInteraction,
        isCurrentUserPrompting: chatMgr.isCurrentUserPrompting,
        startNewThread: chatMgr.startNewThread,
        continueThread: chatMgr.continueThread,
        appendAssistantTurn: chatMgr.appendAssistantTurn,
        getConversationThread: chatMgr.getConversationThread,
        chatPublicAi: chatMgr.chatPublicAi,
        chatPrivateAi: chatMgr.chatPrivateAi,
      }

      return (
        <GlobalVideoCallContext.Provider value={contextValue}>
          <InnerConsumer />
        </GlobalVideoCallContext.Provider>
      )
    }

    await act(async () => {
      root.render(<Harness />)
    })

    expect(typeof latestChatMgr.appendAssistantTurn).toBe("function")

    // Turn 1
    await act(async () => {
      await latestSendAiMessage('Gợi ý từ vựng cho câu "你最喜欢的菜是什么？"', {
        isPrivateAi: true,
      })
    })

    const responseBubble = latestChatMgr.combinedAiMessages.find((m) =>
      m.id.endsWith("-response"),
    )
    expect(responseBubble).toBeDefined()
    expect(responseBubble.status).toBe("done")
    expect(responseBubble.message).toBe("📌 你 (nǐ) → Nghĩa: bạn")
    expect(responseBubble.followUpSuggestions).toEqual(["Đặt câu với 你?"])

    // Flush requestAnimationFrame guard before Turn 2
    await act(async () => {
      await new Promise((r) => setTimeout(r, 20))
    })

    // Turn 2 must carry the recorded Turn 1 user + assistant conversation history
    await act(async () => {
      await latestSendAiMessage("Đặt câu với 你?", { isPrivateAi: true })
    })

    expect(mockChatPrivateAi).toHaveBeenCalledTimes(2)
    const secondPayload = mockChatPrivateAi.mock.calls[1][0]
    expect(secondPayload.conversations).toEqual([
      { role: "user", content: 'Gợi ý từ vựng cho câu "你最喜欢的菜是什么？"' },
      { role: "assistant", content: "📌 你 (nǐ) → Nghĩa: bạn" },
    ])
  })

  it("never overwrites a completed HTTP 200 AI response with an error card if appendAssistantTurn is missing", async () => {
    const updateAiInteraction = vi.fn()
    const addOptimisticAiMessage = vi.fn()
    mockChatPrivateAi.mockReturnValueOnce({
      unwrap: async () => ({
        status: "success",
        answer: "Câu trả lời hợp lệ từ AI",
        follow_up_questions: [],
      }),
    })

    let sendFn = null
    const Probe = () => {
      const { sendAiMessage } = useAiSend()
      useEffect(() => {
        sendFn = sendAiMessage
      }, [sendAiMessage])
      return null
    }

    const brokenContext = {
      ...IDLE_VALUE,
      appendAssistantTurn: undefined, // simulate missing provider wiring
      currentUserId: 101,
      lkRoomName: "room_353",
      room: { id: 353, languageType: "zh" },
      id: 353,
      user: { accountId: 101, tier: "Free" },
      addOptimisticAiMessage,
      updateAiInteraction,
      chatPrivateAi: mockChatPrivateAi,
      chatPublicAi: mockChatPublicAi,
      startNewThread: vi.fn(),
      continueThread: vi.fn(),
      getConversationThread: vi.fn(() => [{ role: "user", content: "Xin chào" }]),
    }

    await act(async () => {
      root.render(
        <GlobalVideoCallContext.Provider value={brokenContext}>
          <Probe />
        </GlobalVideoCallContext.Provider>,
      )
    })

    await act(async () => {
      await sendFn("Xin chào", { isPrivateAi: true })
    })

    expect(updateAiInteraction).toHaveBeenCalledTimes(1)
    expect(updateAiInteraction.mock.calls[0][1]).toMatchObject({
      status: "done",
      response: "Câu trả lời hợp lệ từ AI",
    })
  })

  it("maps genuine TIMEOUT_ERROR rejections to AI_NETWORK_ERROR with the timeout message", async () => {
    const updateAiInteraction = vi.fn()
    const consoleErrSpy = vi.spyOn(console, "error").mockImplementation(() => {})
    mockChatPrivateAi.mockReturnValueOnce({
      unwrap: async () => {
        throw {
          status: "TIMEOUT_ERROR",
          error: "Error: CATSPEAK_REQUEST_TIMEOUT:45000",
        }
      },
    })

    let sendFn = null
    const Probe = () => {
      const { sendAiMessage } = useAiSend()
      useEffect(() => {
        sendFn = sendAiMessage
      }, [sendAiMessage])
      return null
    }

    const ctx = {
      ...IDLE_VALUE,
      currentUserId: 101,
      lkRoomName: "room_353",
      room: { id: 353, languageType: "zh" },
      id: 353,
      user: { accountId: 101, tier: "Free" },
      addOptimisticAiMessage: vi.fn(),
      updateAiInteraction,
      chatPrivateAi: mockChatPrivateAi,
      chatPublicAi: mockChatPublicAi,
      startNewThread: vi.fn(),
      continueThread: vi.fn(),
      appendAssistantTurn: vi.fn(),
      getConversationThread: vi.fn(() => [{ role: "user", content: "Chậm quá" }]),
    }

    await act(async () => {
      root.render(
        <GlobalVideoCallContext.Provider value={ctx}>
          <Probe />
        </GlobalVideoCallContext.Provider>,
      )
    })

    await act(async () => {
      await sendFn("Chậm quá", { isPrivateAi: true })
    })

    expect(consoleErrSpy).toHaveBeenCalled()
    expect(updateAiInteraction).toHaveBeenCalledWith(
      expect.any(String),
      expect.objectContaining({
        status: "error",
        errorCode: "AI_NETWORK_ERROR",
        response:
          "Kết nối tới trợ lý AI bị gián đoạn. Vui lòng kiểm tra mạng và thử lại.",
      }),
    )
  })

  it("generates a private in-meeting summary via sendRoomSummary and shares via shareSummaryMessage", async () => {
    const addOptimisticAiMessage = vi.fn()
    const updateAiInteraction = vi.fn()
    mockGenerateRoomSummary.mockReturnValueOnce({
      unwrap: async () => ({
        status: "success",
        summary: "📌 Tóm tắt nhanh\n• Đã chốt lịch ra mắt.",
        follow_up_questions: ["Ai phụ trách QA?"],
        mode: "catch_up",
        window_label: "Từ đầu phiên AI nghe",
        speech_count: 14,
        cached: false,
      }),
    })
    mockShareRoomSummary.mockReturnValueOnce({
      unwrap: async () => ({ status: "success", shared: true }),
    })

    let hookApi = null
    const Probe = () => {
      const api = useAiSend()
      useEffect(() => {
        hookApi = api
      }, [api])
      return null
    }

    const ctx = {
      ...IDLE_VALUE,
      currentUserId: 101,
      lkRoomName: "room_353",
      room: { id: 353, languageType: "zh", name: "Brief Meeting" },
      id: 353,
      user: { accountId: 101, tier: "Pro" },
      addOptimisticAiMessage,
      updateAiInteraction,
      generateRoomSummary: mockGenerateRoomSummary,
      shareRoomSummary: mockShareRoomSummary,
    }

    await act(async () => {
      root.render(
        <GlobalVideoCallContext.Provider value={ctx}>
          <Probe />
        </GlobalVideoCallContext.Provider>,
      )
    })

    await act(async () => {
      await hookApi.sendRoomSummary("catch_up")
    })

    expect(mockGenerateRoomSummary).toHaveBeenCalledWith(
      expect.objectContaining({
        roomName: "room_353",
        mode: "catch_up",
        isPublic: false,
      }),
    )
    expect(updateAiInteraction).toHaveBeenCalledWith(
      expect.any(String),
      expect.objectContaining({
        status: "done",
        isSummary: true,
        summaryMode: "catch_up",
        speechCount: 14,
        followUpSuggestions: ["Ai phụ trách QA?"],
      }),
    )

    await act(async () => {
      await hookApi.shareSummaryMessage({
        message: "📌 Tóm tắt nhanh\n• Đã chốt lịch ra mắt.",
        summaryMode: "catch_up",
        windowLabel: "Từ đầu phiên AI nghe",
      })
    })
    expect(mockShareRoomSummary).toHaveBeenCalledWith({
      roomName: "room_353",
      summary: "📌 Tóm tắt nhanh\n• Đã chốt lịch ra mắt.",
      mode: "catch_up",
      windowLabel: "Từ đầu phiên AI nghe",
    })
  })
})

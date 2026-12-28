// @vitest-environment happy-dom
import React, { act, useEffect } from "react"
import { createRoot } from "react-dom/client"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

globalThis.IS_REACT_ACT_ENVIRONMENT = true

const mockChatPublicAi = vi.hoisted(() => vi.fn())
const mockChatPrivateAi = vi.hoisted(() => vi.fn())
const mockToastError = vi.hoisted(() => vi.fn())
const mockToastSuccess = vi.hoisted(() => vi.fn())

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
  toast: { error: mockToastError, success: mockToastSuccess },
}))

import { RoomEvent } from "livekit-client"
import {
  GlobalVideoCallContext,
  IDLE_VALUE,
} from "@/features/video-call/context/videoCallContext"
import { useChatManager } from "./useChatManager"
import {
  EXTERNAL_AGENT_RESPONSE_TIMEOUT_MS,
  MAX_DATA_PACKET_BYTES,
  useAiSend,
} from "./useAiSend"

const OS_EMOJI_REGEX = /[\p{Emoji_Presentation}\p{Extended_Pictographic}]/u

describe("AI chat room send flow (useAiMessages -> useChatManager -> Context -> useAiSend)", () => {
  let container
  let root

  beforeEach(() => {
    sessionStorage.clear()
    mockChatPublicAi.mockReset()
    mockChatPrivateAi.mockReset()
    mockToastError.mockReset()
    mockToastSuccess.mockReset()
    container = document.createElement("div")
    document.body.appendChild(container)
    root = createRoot(container)
  })

  afterEach(() => {
    vi.useRealTimers()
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

  it("publishes summary trigger directly to a user's External AI Agent over LiveKit DataChannel and shares via DataChannel", async () => {
    const addOptimisticAiMessage = vi.fn()
    const updateAiInteraction = vi.fn()
    const publishData = vi.fn().mockResolvedValue(undefined)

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
      localParticipant: { identity: "101", name: "Quang", publishData },
      room: { id: 353, languageType: "zh", name: "Brief Meeting" },
      id: 353,
      user: { accountId: 101, fullName: "Quang", tier: "Free" },
      isExternalAgentSupported: true,
      canManageExternalAgent: true,
      addOptimisticAiMessage,
      updateAiInteraction,
    }

    await act(async () => {
      root.render(
        <GlobalVideoCallContext.Provider value={ctx}>
          <Probe />
        </GlobalVideoCallContext.Provider>,
      )
    })

    const targetAgent = {
      agentId: "a1",
      agentIdentity: "ext-agent-353-101-a1",
      agentName: "OpenClaw Bot",
    }

    await act(async () => {
      await hookApi.sendExternalAgentSummary("catch_up", targetAgent)
    })

    expect(publishData).toHaveBeenCalledTimes(1)
    const [reqBytes, reqOpts] = publishData.mock.calls[0]
    expect(reqOpts.topic).toBe("external-agent-request")
    expect(reqOpts.destinationIdentities).toEqual(["ext-agent-353-101-a1"])
    const reqJson = JSON.parse(new TextDecoder().decode(reqBytes))
    expect(reqJson.mode).toBe("catch_up")
    expect(reqJson.is_public).toBe(false)
    expect(addOptimisticAiMessage).toHaveBeenCalledWith(
      expect.objectContaining({
        isSummary: true,
        agentName: "OpenClaw Bot",
        agentIdentity: "ext-agent-353-101-a1",
      }),
    )

    await act(async () => {
      await hookApi.shareSummaryMessage({
        message: "📌 Tóm tắt nhanh từ OpenClaw Bot",
        summaryMode: "catch_up",
        agentName: "OpenClaw Bot",
      })
    })
    expect(publishData).toHaveBeenCalledTimes(2)
    const [shareBytes, shareOpts] = publishData.mock.calls[1]
    expect(shareOpts.topic).toBe("external-agent-response")
    const shareJson = JSON.parse(new TextDecoder().decode(shareBytes))
    expect(shareJson.is_public).toBe(true)
    expect(shareJson.summary).toBe("📌 Tóm tắt nhanh từ OpenClaw Bot")
  })

  it("unblocks loading state after 30s timeout if External AI Agent does not reply, and heals in place on late response", async () => {
    vi.useFakeTimers()
    const listeners = new Map()
    const mockLkRoom = {
      on: (event, fn) => listeners.set(event, fn),
      off: (event) => listeners.delete(event),
    }
    const publishData = vi.fn().mockResolvedValue(undefined)

    let latestChatMgr = null
    let latestHookApi = null

    const Inner = () => {
      const api = useAiSend()
      useEffect(() => {
        latestHookApi = api
      }, [api])
      return null
    }

    const Harness = () => {
      const chatMgr = useChatManager({
        lkRoom: mockLkRoom,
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

      const ctx = {
        ...IDLE_VALUE,
        currentUserId: 101,
        lkRoomName: "room_353",
        localParticipant: { identity: "101", name: "Quang", publishData },
        room: { id: 353, languageType: "zh", name: "Brief Meeting" },
        id: 353,
        user: { accountId: 101, fullName: "Quang", tier: "Free" },
        isExternalAgentSupported: true,
        canManageExternalAgent: true,
        aiMessages: chatMgr.combinedAiMessages,
        addOptimisticAiMessage: chatMgr.addOptimisticAiMessage,
        updateAiInteraction: chatMgr.updateAiInteraction,
        isCurrentUserPrompting: chatMgr.isCurrentUserPrompting,
        appendAssistantTurn: chatMgr.appendAssistantTurn,
      }

      return (
        <GlobalVideoCallContext.Provider value={ctx}>
          <Inner />
        </GlobalVideoCallContext.Provider>
      )
    }

    await act(async () => {
      root.render(<Harness />)
    })

    await act(async () => {
      await latestHookApi.sendExternalAgentSummary("catch_up", {
        agentId: "a1",
        agentIdentity: "ext-agent-353-101-a1",
        agentName: "OpenClaw Bot",
      })
    })

    expect(latestChatMgr.isCurrentUserPrompting).toBe(true)
    const sentReq = JSON.parse(
      new TextDecoder().decode(publishData.mock.calls[0][0]),
    )

    // Advance 30s without bot reply -> must transition to timeout error & unblock prompting
    await act(async () => {
      vi.advanceTimersByTime(EXTERNAL_AGENT_RESPONSE_TIMEOUT_MS + 50)
    })

    expect(latestChatMgr.isCurrentUserPrompting).toBe(false)
    const errorBubble = latestChatMgr.combinedAiMessages.find((m) =>
      m.id.endsWith("-response"),
    )
    expect(errorBubble.status).toBe("error")
    expect(errorBubble.from.errorCode).toBe("EXTERNAL_AGENT_TIMEOUT")

    // Late response with matching request_id heals the timeout card in place (no duplicate)
    const handleData = listeners.get(RoomEvent.DataReceived)
    const latePayload = new TextEncoder().encode(
      JSON.stringify({
        request_id: sentReq.request_id,
        agent_name: "OpenClaw Bot",
        mode: "catch_up",
        summary: "Late summary arrived cleanly",
        questioner: "101",
        is_public: false,
      }),
    )
    await act(async () => {
      handleData(
        latePayload,
        { identity: "ext-agent-353-101-a1", name: "OpenClaw Bot" },
        null,
        "external-agent-response",
      )
    })

    const responseBubbles = latestChatMgr.combinedAiMessages.filter((m) =>
      m.id.endsWith("-response"),
    )
    expect(responseBubbles).toHaveLength(1)
    expect(responseBubbles[0].status).toBe("done")
    expect(responseBubbles[0].message).toBe("Late summary arrived cleanly")
    expect(responseBubbles[0].from.name).toBe("🤖 OpenClaw Bot")
  })

  it("does not overwrite a completed External AI Agent response when the 30s timer fires", async () => {
    vi.useFakeTimers()
    const listeners = new Map()
    const mockLkRoom = {
      on: (event, fn) => listeners.set(event, fn),
      off: (event) => listeners.delete(event),
    }
    const publishData = vi.fn().mockResolvedValue(undefined)

    let latestChatMgr = null
    let latestHookApi = null

    const Inner = () => {
      const api = useAiSend()
      useEffect(() => {
        latestHookApi = api
      }, [api])
      return null
    }

    const Harness = () => {
      const chatMgr = useChatManager({
        lkRoom: mockLkRoom,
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

      const ctx = {
        ...IDLE_VALUE,
        currentUserId: 101,
        lkRoomName: "room_353",
        localParticipant: { identity: "101", name: "Quang", publishData },
        room: { id: 353, languageType: "zh", name: "Brief Meeting" },
        id: 353,
        user: { accountId: 101, fullName: "Quang", tier: "Free" },
        isExternalAgentSupported: true,
        canManageExternalAgent: true,
        aiMessages: chatMgr.combinedAiMessages,
        addOptimisticAiMessage: chatMgr.addOptimisticAiMessage,
        updateAiInteraction: chatMgr.updateAiInteraction,
        isCurrentUserPrompting: chatMgr.isCurrentUserPrompting,
        appendAssistantTurn: chatMgr.appendAssistantTurn,
      }

      return (
        <GlobalVideoCallContext.Provider value={ctx}>
          <Inner />
        </GlobalVideoCallContext.Provider>
      )
    }

    await act(async () => {
      root.render(<Harness />)
    })

    await act(async () => {
      await latestHookApi.sendExternalAgentSummary("action_items", {
        agentId: "a1",
        agentIdentity: "ext-agent-353-101-a1",
        agentName: "My Gemini Bot",
      })
    })

    const sentReq = JSON.parse(
      new TextDecoder().decode(publishData.mock.calls[0][0]),
    )
    const handleData = listeners.get(RoomEvent.DataReceived)
    const fastPayload = new TextEncoder().encode(
      JSON.stringify({
        request_id: sentReq.request_id,
        agent_name: "My Gemini Bot",
        mode: "action_items",
        summary: "✅ Action items ready",
        questioner: "101",
        is_public: false,
      }),
    )

    await act(async () => {
      handleData(
        fastPayload,
        { identity: "ext-agent-353-101-a1", name: "My Gemini Bot" },
        null,
        "external-agent-response",
      )
    })

    // Fire the 30s timeout after completion -> must NOT overwrite `done`
    await act(async () => {
      vi.advanceTimersByTime(EXTERNAL_AGENT_RESPONSE_TIMEOUT_MS + 500)
    })

    const responseBubble = latestChatMgr.combinedAiMessages.find((m) =>
      m.id.endsWith("-response"),
    )
    expect(responseBubble.status).toBe("done")
    expect(responseBubble.message).toBe("✅ Action items ready")
  })

  it("caps shareSummaryMessage UTF-8 payload at <= 14336 bytes for oversized Vietnamese and emoji content", async () => {
    const publishData = vi.fn().mockResolvedValue(undefined)
    const hookApiRef = { current: null }
    const Probe = () => {
      const api = useAiSend()
      useEffect(() => {
        hookApiRef.current = api
      }, [api])
      return null
    }

    const ctx = {
      ...IDLE_VALUE,
      currentUserId: 101,
      localParticipant: { identity: "101", name: "Quang", publishData },
      user: { accountId: 101, fullName: "Quang" },
      isExternalAgentSupported: true,
      canManageExternalAgent: true,
    }

    await act(async () => {
      root.render(
        <GlobalVideoCallContext.Provider value={ctx}>
          <Probe />
        </GlobalVideoCallContext.Provider>,
      )
    })

    // Multi-byte Vietnamese + emoji string well over 14 KiB
    const oversizedSummary = "Tiếng Việt có dấu 🚀 ".repeat(1100)
    expect(new TextEncoder().encode(oversizedSummary).byteLength).toBeGreaterThan(
      MAX_DATA_PACKET_BYTES,
    )

    let ok = false
    await act(async () => {
      ok = await hookApiRef.current.shareSummaryMessage({
        message: oversizedSummary,
        summaryMode: "catch_up",
        agentName: "OpenClaw Bot",
        agentIdentity: "ext-agent-353-101-a1",
        followUpSuggestions: ["Câu hỏi 1", "Câu hỏi 2"],
      })
    })

    expect(ok).toBe(true)
    expect(publishData).toHaveBeenCalledTimes(1)
    const [encodedBytes] = publishData.mock.calls[0]
    expect(encodedBytes.byteLength).toBeLessThanOrEqual(MAX_DATA_PACKET_BYTES)

    // Fatal: false UTF-8 decoder ensures no split multi-byte sequences
    const decodedText = new TextDecoder("utf-8", { fatal: true }).decode(
      encodedBytes,
    )
    const parsed = JSON.parse(decodedText)
    expect(parsed.is_public).toBe(true)
    expect(parsed.summary.length).toBeGreaterThan(0)
    expect(parsed.summary.length).toBeLessThan(oversizedSummary.length)
  })

  it("denies shareSummaryMessage when canManageExternalAgent is false", async () => {
    const publishData = vi.fn().mockResolvedValue(undefined)
    const hookApiRef = { current: null }
    const Probe = () => {
      const api = useAiSend()
      useEffect(() => {
        hookApiRef.current = api
      }, [api])
      return null
    }

    const ctx = {
      ...IDLE_VALUE,
      currentUserId: 101,
      localParticipant: { identity: "101", name: "Member", publishData },
      user: { accountId: 101, fullName: "Member" },
      isExternalAgentSupported: true,
      canManageExternalAgent: false,
    }

    await act(async () => {
      root.render(
        <GlobalVideoCallContext.Provider value={ctx}>
          <Probe />
        </GlobalVideoCallContext.Provider>,
      )
    })

    let ok = true
    await act(async () => {
      ok = await hookApiRef.current.shareSummaryMessage({
        message: "Tóm tắt nội dung",
        summaryMode: "catch_up",
        agentName: "OpenClaw Bot",
      })
    })

    expect(ok).toBe(false)
    expect(publishData).not.toHaveBeenCalled()
    expect(mockToastError).toHaveBeenCalled()
  })

  it("avoids OS emojis in optimistic external summary labels and aiFrom.name and preserves metadata fields", async () => {
    vi.useFakeTimers()
    const addOptimisticAiMessage = vi.fn()
    const updateAiInteraction = vi.fn()
    const publishData = vi.fn().mockResolvedValue(undefined)

    const hookApiRef = { current: null }
    const Probe = () => {
      const api = useAiSend()
      useEffect(() => {
        hookApiRef.current = api
      }, [api])
      return null
    }

    const ctx = {
      ...IDLE_VALUE,
      currentUserId: 101,
      sessionId: 3081,
      localParticipant: { identity: "101", name: "Quang", publishData },
      user: { accountId: 101, fullName: "Quang" },
      isExternalAgentSupported: true,
      canManageExternalAgent: true,
      addOptimisticAiMessage,
      updateAiInteraction,
    }

    await act(async () => {
      root.render(
        <GlobalVideoCallContext.Provider value={ctx}>
          <Probe />
        </GlobalVideoCallContext.Provider>,
      )
    })

    const targetAgent = {
      agentId: "a1",
      agentIdentity: "ext-agent-353-101-a1",
      agentName: "OpenClaw Bot",
    }

    await act(async () => {
      await hookApiRef.current.sendExternalAgentSummary("action_items", targetAgent, {
        isPublic: true,
      })
    })

    expect(addOptimisticAiMessage).toHaveBeenCalledTimes(1)
    const optimisticArg = addOptimisticAiMessage.mock.calls[0][0]
    expect(optimisticArg).toMatchObject({
      isSummary: true,
      summaryMode: "action_items",
      agentIdentity: "ext-agent-353-101-a1",
      targetAgentIdentity: "ext-agent-353-101-a1",
      isPublic: true,
      agentName: "OpenClaw Bot",
    })
    expect(optimisticArg.prompt).not.toMatch(OS_EMOJI_REGEX)
    expect(optimisticArg.agentName).not.toMatch(OS_EMOJI_REGEX)

    // Advance timeout so aiFrom.name is emitted too -> no OS emojis
    await act(async () => {
      vi.advanceTimersByTime(EXTERNAL_AGENT_RESPONSE_TIMEOUT_MS + 50)
    })

    expect(updateAiInteraction).toHaveBeenCalledTimes(1)
    const updater = updateAiInteraction.mock.calls[0][1]
    const patched = updater({ status: "loading" })
    expect(patched.aiFrom.name).toBe("OpenClaw Bot")
    expect(patched.aiFrom.name).not.toMatch(OS_EMOJI_REGEX)
    expect(patched).toMatchObject({
      isSummary: true,
      summaryMode: "action_items",
      agentIdentity: "ext-agent-353-101-a1",
      targetAgentIdentity: "ext-agent-353-101-a1",
      isPublic: true,
    })
  })

  it("clears pendingExternalTimersRef when sessionId changes so stale timeout never fires in new session", async () => {
    vi.useFakeTimers()
    const addOptimisticAiMessage = vi.fn()
    const updateAiInteraction = vi.fn()
    const publishData = vi.fn().mockResolvedValue(undefined)

    const hookApiRef = { current: null }
    const Probe = () => {
      const api = useAiSend()
      useEffect(() => {
        hookApiRef.current = api
      }, [api])
      return null
    }

    const makeCtx = (sessionId) => ({
      ...IDLE_VALUE,
      currentUserId: 101,
      sessionId,
      localParticipant: { identity: "101", name: "Quang", publishData },
      user: { accountId: 101, fullName: "Quang" },
      isExternalAgentSupported: true,
      canManageExternalAgent: true,
      addOptimisticAiMessage,
      updateAiInteraction,
    })

    await act(async () => {
      root.render(
        <GlobalVideoCallContext.Provider value={makeCtx(3081)}>
          <Probe />
        </GlobalVideoCallContext.Provider>,
      )
    })

    await act(async () => {
      await hookApiRef.current.sendExternalAgentSummary("catch_up", {
        agentId: "a1",
        agentIdentity: "ext-agent-353-101-a1",
        agentName: "OpenClaw Bot",
      })
    })

    // Switch session before 30s timeout elapses
    await act(async () => {
      root.render(
        <GlobalVideoCallContext.Provider value={makeCtx(3082)}>
          <Probe />
        </GlobalVideoCallContext.Provider>,
      )
    })

    await act(async () => {
      vi.advanceTimersByTime(EXTERNAL_AGENT_RESPONSE_TIMEOUT_MS + 1000)
    })

    expect(updateAiInteraction).not.toHaveBeenCalled()
  })
})

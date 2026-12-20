// @vitest-environment happy-dom
import React, { act } from "react"
import { createRoot } from "react-dom/client"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

vi.mock("@/shared/context/LanguageContext", () => ({
  useLanguage: () => ({
    t: {
      rooms: {
        chatBox: {
          connectingPlaceholder: "Đang kết nối...",
          inputPlaceholder: "Nhập gì đó...",
          aiPlaceholderDynamic: "Hỏi về {language}...",
        },
        languages: {
          English: "Tiếng Anh",
        },
      },
    },
  }),
}))

vi.mock("@/features/video-call/context/GlobalVideoCallProvider", () => ({
  useGlobalVideoCall: () => ({
    room: { id: 353, languageType: "en" },
    id: 353,
    user: { accountId: 5 },
    participants: [],
    isHost: false,
    isChatRestricted: false,
  }),
}))

vi.mock("@/features/video-call/hooks/useAiSend", () => ({
  useAiSend: () => ({
    sendAiMessage: vi.fn(),
    isBlocked: false,
  }),
}))

vi.mock("@/shared/hooks/useEmojiPicker", () => ({
  default: () => ({ addRecent: vi.fn() }),
}))

vi.mock("@/store/api/roomsApi", () => ({
  useGetRoomStateQuery: () => ({
    data: { settings: { allowMemberPrivateAi: true } },
  }),
}))

vi.mock("@/features/video-call/utils/roomSettingHelpers", () => ({
  getRoomSetting: () => true,
  ROOM_SETTING_KEYS: { MEMBER_PRIVATE_AI: "memberPrivateAi" },
}))

import ChatInput from "./ChatInput"

describe("ChatInput — LiveKit connection gating (RC-1D)", () => {
  let container
  let root

  beforeEach(() => {
    globalThis.IS_REACT_ACT_ENVIRONMENT = true
    container = document.createElement("div")
    document.body.appendChild(container)
    root = createRoot(container)
  })

  afterEach(() => {
    act(() => root.unmount())
    container.remove()
  })

  it("disables Room Chat with connecting placeholder when !isConnected and enables when isConnected=true", async () => {
    await act(async () => {
      root.render(
        <ChatInput
          onSendMessage={vi.fn()}
          isConnected={false}
          isAiInput={false}
        />,
      )
    })

    const editable = container.querySelector("[data-placeholder]")
    expect(editable.getAttribute("data-placeholder")).toBe("Đang kết nối...")
    expect(editable.getAttribute("contenteditable")).toBe("false")

    await act(async () => {
      root.render(
        <ChatInput
          onSendMessage={vi.fn()}
          isConnected={true}
          isAiInput={false}
        />,
      )
    })

    expect(editable.getAttribute("data-placeholder")).toBe("Nhập gì đó...")
    expect(editable.getAttribute("contenteditable")).toBe("true")
  })

  it("keeps Private AI Chat input enabled over HTTP even while LiveKit isConnected is false", async () => {
    await act(async () => {
      root.render(
        <ChatInput
          onSendMessage={vi.fn()}
          isConnected={false}
          isAiInput={true}
        />,
      )
    })

    const editable = container.querySelector("[data-placeholder]")
    expect(editable.getAttribute("contenteditable")).toBe("true")
    expect(editable.getAttribute("data-placeholder")).toBe("Hỏi về Tiếng Anh...")
  })
})

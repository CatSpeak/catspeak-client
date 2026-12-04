// @vitest-environment happy-dom
import React, { act } from "react"
import { createRoot } from "react-dom/client"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

vi.mock("@/shared/context/LanguageContext", () => ({
  useLanguage: () => ({ t: { chat: {} } }),
}))

vi.mock("@/shared/components/ui/buttons", () => ({
  IconButton: (props) => {
    const { children, variant: _variant, ...rest } = props
    return (
      <button type="button" {...rest}>
        {children}
      </button>
    )
  },
}))

vi.mock("@/shared/components/ui/Popover", () => ({
  default: ({ trigger }) => trigger,
}))

vi.mock("@/shared/components/ui/MenuList", () => ({ default: () => null }))
vi.mock("@/shared/components/ui/MenuItem", () => ({ default: () => null }))
vi.mock("@/shared/components/ui/EmojiPickerWrapper", () => ({
  default: () => null,
}))
vi.mock("@/shared/components/ui/RepliedMessage", () => ({ default: () => null }))
vi.mock("./ChatInputPreview", () => ({ default: () => null }))
vi.mock("./mentions/MentionAutocomplete", () => ({ default: () => null }))
vi.mock("./ChatInputVoiceBar", () => ({ default: () => null }))

vi.mock("@/shared/hooks/useEmojiPicker", () => ({
  default: () => ({ insertEmoji: vi.fn(), addRecent: vi.fn() }),
}))

vi.mock("@/shared/hooks/useSubmitLock", () => ({
  useSubmitLock: () => ({ runLocked: (fn) => fn() }),
}))

vi.mock("../hooks/useVoiceRecorder", () => ({
  default: () => ({
    isRecording: false,
    isReviewing: false,
    recordingSeconds: 0,
    visualizerBars: [],
    reviewBars: [],
    isPlaying: false,
    playbackCurrentTime: 0,
    startRecording: vi.fn(),
    stopRecording: vi.fn(),
    cancelRecording: vi.fn(),
    sendVoiceRecording: vi.fn(),
    togglePlayPreview: vi.fn(),
    seekPreview: vi.fn(),
  }),
}))

vi.mock("../hooks/useTypingDebounce", () => ({
  default: () => ({
    handleTypingActivity: vi.fn(),
    stopTypingImmediately: vi.fn(),
  }),
}))

vi.mock("@/store/api/social/conversationsApi", () => ({
  useGetConversationMembersQuery: () => ({ data: [] }),
}))

import ChatInput from "./ChatInput"

const pressEnter = (textarea, overrides = {}) => {
  const event = new KeyboardEvent("keydown", {
    key: "Enter",
    bubbles: true,
    cancelable: true,
    ...overrides,
  })
  if (overrides.isComposing) {
    Object.defineProperty(event, "isComposing", { value: true })
  }
  textarea.dispatchEvent(event)
  return event
}

describe("ChatInput keyboard behaviour", () => {
  let container
  let root

  beforeEach(() => {
    globalThis.IS_REACT_ACT_ENVIRONMENT = true
    document.body.innerHTML = ""
    container = document.createElement("div")
    document.body.appendChild(container)
    root = createRoot(container)
  })

  afterEach(() => {
    act(() => root.unmount())
    container.remove()
  })

  const renderInput = (value, onSend) => {
    act(() => {
      root.render(
        <ChatInput value={value} onChange={() => {}} onSend={onSend} />,
      )
    })
    return container.querySelector("textarea")
  }

  it("sends on plain Enter (mention popup closed does not swallow it)", async () => {
    const onSend = vi.fn().mockResolvedValue(undefined)
    const textarea = renderInput("Hello", onSend)

    let event
    await act(async () => {
      event = pressEnter(textarea)
    })

    expect(event.defaultPrevented).toBe(true)
    expect(onSend).toHaveBeenCalledTimes(1)
    expect(onSend.mock.calls[0][0]).toBe("Hello")
    expect(onSend.mock.calls[0][1]).toBeNull()
  })

  it("does not send on Shift+Enter and leaves the event to insert a newline", () => {
    const onSend = vi.fn()
    const textarea = renderInput("Hello", onSend)

    let event
    act(() => {
      event = pressEnter(textarea, { shiftKey: true })
    })

    expect(onSend).not.toHaveBeenCalled()
    expect(event.defaultPrevented).toBe(false)
  })

  it("does not send while an IME composition commits with Enter", () => {
    const onSend = vi.fn()
    const textarea = renderInput("Xin chào", onSend)

    let event
    act(() => {
      event = pressEnter(textarea, { isComposing: true })
    })

    expect(onSend).not.toHaveBeenCalled()
    expect(event.defaultPrevented).toBe(false)
  })

  it("does not send on Enter when there is no content", async () => {
    const onSend = vi.fn()
    const textarea = renderInput("   ", onSend)

    await act(async () => {
      pressEnter(textarea)
    })

    expect(onSend).not.toHaveBeenCalled()
  })
})

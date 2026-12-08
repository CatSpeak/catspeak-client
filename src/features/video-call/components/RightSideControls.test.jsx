// @vitest-environment happy-dom
import React, { act } from "react"
import { createRoot } from "react-dom/client"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

globalThis.IS_REACT_ACT_ENVIRONMENT = true

const callState = vi.hoisted(() => ({
  current: {},
}))

vi.mock("@/features/video-call/context/GlobalVideoCallProvider", () => ({
  useGlobalVideoCall: () => callState.current,
}))

vi.mock("@/shared/context/LanguageContext", () => ({
  useLanguage: () => ({ t: { rooms: { videoCall: { controls: {} } } } }),
}))

vi.mock("./ChooseLayoutModal", () => ({ default: () => null }))

import RightSideControls from "./RightSideControls"

let mounted = null

const renderControls = async (state) => {
  callState.current = {
    showParticipants: false,
    setShowParticipants: vi.fn(),
    showChat: false,
    setShowChat: vi.fn(),
    participants: [],
    unreadRoomChat: 0,
    unreadAiChat: 0,
    ...state,
  }
  const container = document.createElement("div")
  document.body.appendChild(container)
  const root = createRoot(container)
  await act(async () => {
    root.render(<RightSideControls />)
  })
  mounted = { container, root }
  return mounted
}

beforeEach(() => {
  mounted = null
})

afterEach(async () => {
  if (mounted?.root) {
    await act(async () => mounted.root.unmount())
    mounted.container.remove()
  }
  mounted = null
})

// RC-11: the desktop chat badge must appear only while the chat is closed, and
// must reflect the actual unread count when it does.
describe("RightSideControls unread badge", () => {
  it("shows the combined unread count while chat is closed", async () => {
    const { container } = await renderControls({
      showChat: false,
      unreadRoomChat: 2,
      unreadAiChat: 1,
    })

    expect(container.textContent).toContain("3")
  })

  it("hides the badge while the chat panel is open", async () => {
    const { container } = await renderControls({
      showChat: true,
      unreadRoomChat: 2,
      unreadAiChat: 1,
    })

    expect(container.textContent).not.toContain("3")
  })
})

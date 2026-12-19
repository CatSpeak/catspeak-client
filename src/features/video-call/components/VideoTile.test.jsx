// @vitest-environment happy-dom
import React, { act } from "react"
import { createRoot } from "react-dom/client"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

globalThis.IS_REACT_ACT_ENVIRONMENT = true

const harness = vi.hoisted(() => ({
  setPinnedParticipantId: vi.fn(),
  context: {
    room: { creatorId: 1 },
    user: { accountId: 99 },
    isHost: false,
    pinnedParticipantId: null,
    setPinnedParticipantId: vi.fn(),
  },
}))

vi.mock("@/features/video-call/context/GlobalVideoCallProvider", () => ({
  useGlobalVideoCall: () => harness.context,
}))

vi.mock("@livekit/components-react", () => ({
  useIsSpeaking: () => false,
}))

vi.mock("@/shared/context/LanguageContext", () => ({
  useLanguage: () => ({
    t: {
      rooms: {
        videoCall: {
          videoTile: { pin: "Pin", unpin: "Unpin" },
          participantList: { youSuffix: "(You)" },
        },
      },
    },
  }),
}))

import VideoTile from "./VideoTile"

const makeParticipant = (overrides = {}) => ({
  identity: "remote-2",
  name: "Remote Two",
  isLocal: false,
  isMicrophoneEnabled: true,
  isCameraEnabled: false,
  isScreenShareEnabled: false,
  metadata: "{}",
  getTrackPublication: () => undefined,
  trackPublications: new Map(),
  on: vi.fn(),
  off: vi.fn(),
  ...overrides,
})

let container
let root

beforeEach(() => {
  container = document.createElement("div")
  document.body.appendChild(container)
  root = createRoot(container)
  harness.context.pinnedParticipantId = null
  harness.context.setPinnedParticipantId = harness.setPinnedParticipantId
  harness.setPinnedParticipantId.mockClear()
})

afterEach(() => {
  act(() => root.unmount())
  container.remove()
})

describe("VideoTile pin control", () => {
  it("shows a Pin button on a remote desktop tile and pins the participant", () => {
    const participant = makeParticipant()
    act(() => {
      root.render(<VideoTile participant={participant} />)
    })

    const pinButton = container.querySelector('button[title="Pin"]')
    expect(pinButton).not.toBeNull()

    act(() => {
      pinButton.dispatchEvent(new MouseEvent("click", { bubbles: true }))
    })
    expect(harness.setPinnedParticipantId).toHaveBeenCalledWith("remote-2")
  })

  it("does not render the pin control for the local participant", () => {
    act(() => {
      root.render(<VideoTile participant={makeParticipant({ isLocal: true })} />)
    })
    expect(container.querySelector('button[title="Pin"]')).toBeNull()
    expect(container.querySelector('button[title="Unpin"]')).toBeNull()
  })

  it("unpins when the tile is already pinned", () => {
    harness.context.pinnedParticipantId = "remote-2"
    act(() => {
      root.render(<VideoTile participant={makeParticipant()} />)
    })

    const unpinButton = container.querySelector('button[title="Unpin"]')
    expect(unpinButton).not.toBeNull()
    act(() => {
      unpinButton.dispatchEvent(new MouseEvent("click", { bubbles: true }))
    })
    expect(harness.setPinnedParticipantId).toHaveBeenCalledWith(null)
  })
})

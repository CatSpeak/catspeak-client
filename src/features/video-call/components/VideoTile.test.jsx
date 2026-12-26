// @vitest-environment happy-dom
import React, { act, useState } from "react"
import { createRoot } from "react-dom/client"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { VideoTilePinContext } from "@/features/video-call/context/videoCallContext"

globalThis.IS_REACT_ACT_ENVIRONMENT = true

const harness = vi.hoisted(() => ({
  setPinnedParticipantId: vi.fn(),
  pinnedParticipantId: null,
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
          network: {
            statusExcellent: "Excellent connection",
            statusGood: "Good connection",
            statusPoor: "Weak connection",
            statusLost: "Connection lost",
            statusUnknown: "Connection quality unknown",
            participantDegraded: "{{name}}: {{status}}",
          },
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

const renderWithPinContext = (node) =>
  root.render(
    <VideoTilePinContext.Provider
      value={{
        pinnedParticipantId: harness.pinnedParticipantId,
        setPinnedParticipantId: harness.setPinnedParticipantId,
      }}
    >
      {node}
    </VideoTilePinContext.Provider>,
  )

let container
let root

beforeEach(() => {
  container = document.createElement("div")
  document.body.appendChild(container)
  root = createRoot(container)
  harness.pinnedParticipantId = null
  harness.setPinnedParticipantId.mockClear()
})

afterEach(() => {
  act(() => root.unmount())
  container.remove()
})

describe("VideoTile pin control, network badge & React.memo", () => {
  it("shows a Pin button on a remote desktop tile and pins the participant", () => {
    const participant = makeParticipant()
    act(() => {
      renderWithPinContext(<VideoTile participant={participant} />)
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
      renderWithPinContext(
        <VideoTile participant={makeParticipant({ isLocal: true })} />,
      )
    })
    expect(container.querySelector('button[title="Pin"]')).toBeNull()
    expect(container.querySelector('button[title="Unpin"]')).toBeNull()
  })

  it("unpins when the tile is already pinned", () => {
    harness.pinnedParticipantId = "remote-2"
    act(() => {
      renderWithPinContext(<VideoTile participant={makeParticipant()} />)
    })

    const unpinButton = container.querySelector('button[title="Unpin"]')
    expect(unpinButton).not.toBeNull()
    act(() => {
      unpinButton.dispatchEvent(new MouseEvent("click", { bubbles: true }))
    })
    expect(harness.setPinnedParticipantId).toHaveBeenCalledWith(null)
  })

  it("renders NetworkQualityBadge with participant-named tooltip on poor/lost", () => {
    act(() => {
      renderWithPinContext(
        <VideoTile participant={makeParticipant()} quality="poor" />,
      )
    })
    const poorBadge = container.querySelector('[data-quality="poor"]')
    expect(poorBadge).not.toBeNull()
    expect(poorBadge.getAttribute("aria-label")).toBe(
      "Remote Two: Weak connection",
    )
    expect(poorBadge.getAttribute("title")).toBe("Remote Two: Weak connection")

    act(() => {
      renderWithPinContext(
        <VideoTile participant={makeParticipant()} quality="lost" />,
      )
    })
    const lostBadge = container.querySelector('[data-quality="lost"]')
    expect(lostBadge).not.toBeNull()
    expect(lostBadge.getAttribute("aria-label")).toBe(
      "Remote Two: Connection lost",
    )
  })

  it("skips re-rendering VideoTile when parent updates unrelated state (React.memo)", () => {
    const participant = makeParticipant()

    function Parent() {
      const [tick, setTick] = useState(0)
      return (
        <div data-tick={tick}>
          <button
            type="button"
            data-testid="inc-tick"
            onClick={() => setTick((v) => v + 1)}
          />
          <VideoTile participant={participant} quality="good" />
        </div>
      )
    }

    act(() => {
      renderWithPinContext(<Parent />)
    })

    // getTrackPublication is called once per VideoTileInner render
    const spy = vi.spyOn(participant, "getTrackPublication")
    spy.mockClear()

    act(() => {
      container.querySelector('[data-testid="inc-tick"]').click()
    })

    expect(container.querySelector('[data-tick="1"]')).not.toBeNull()
    expect(spy).not.toHaveBeenCalled()
  })
})

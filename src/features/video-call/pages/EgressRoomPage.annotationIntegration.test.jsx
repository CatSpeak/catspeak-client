// @vitest-environment happy-dom
import React, { act } from "react"
import { createRoot } from "react-dom/client"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import {
  ANNOTATION_TOPIC,
  buildPresentationSurfaceKey,
  buildStrokeEndPacket,
  buildSyncSnapshotChunks,
  encodeAnnotationPacket,
} from "@/features/video-call/utils/annotationProtocol"

globalThis.IS_REACT_ACT_ENVIRONMENT = true

const harness = vi.hoisted(() => ({
  roomInstances: [],
  canvasProps: [],
  fetchEgressPresentationState: vi.fn(),
  fetchEgressSlideBlobUrl: vi.fn(),
}))

vi.mock("livekit-client", () => {
  const RoomEvent = {
    Connected: "connected",
    Disconnected: "disconnected",
    ParticipantConnected: "participantConnected",
    ParticipantDisconnected: "participantDisconnected",
    TrackSubscribed: "trackSubscribed",
    TrackUnsubscribed: "trackUnsubscribed",
    TrackMuted: "trackMuted",
    TrackUnmuted: "trackUnmuted",
    TrackPublished: "trackPublished",
    TrackUnpublished: "trackUnpublished",
    ActiveSpeakersChanged: "activeSpeakersChanged",
    DataReceived: "dataReceived",
  }

  const Track = {
    Source: {
      Camera: "camera",
      Microphone: "microphone",
      ScreenShare: "screen_share",
    },
    Kind: {
      Audio: "audio",
      Video: "video",
    },
  }

  const DataPacket_Kind = {
    RELIABLE: 0,
    LOSSY: 1,
  }

  class MockRoom {
    constructor() {
      this.listeners = new Map()
      this.remoteParticipants = new Map()
      this.localParticipant = {
        identity: "egress-bot",
        publishData: vi.fn().mockResolvedValue(undefined),
      }
      this.activeSpeakers = []
      this.connect = vi.fn().mockResolvedValue(undefined)
      this.disconnect = vi.fn()
      harness.roomInstances.push(this)
    }

    on(event, listener) {
      if (!this.listeners.has(event)) this.listeners.set(event, new Set())
      this.listeners.get(event).add(listener)
      return this
    }

    off(event, listener) {
      this.listeners.get(event)?.delete(listener)
      return this
    }

    emit(event, ...args) {
      for (const listener of this.listeners.get(event) ?? []) {
        listener(...args)
      }
    }
  }

  return { Room: MockRoom, RoomEvent, Track, DataPacket_Kind }
})

vi.mock("@/features/video-call/components/annotation/AnnotationCanvas", () => ({
  default: (props) => {
    harness.canvasProps.push(props)
    return React.createElement("div", {
      "data-testid": "egress-annotation-canvas",
      "data-item-count": String(props.items?.length ?? 0),
    })
  },
}))

vi.mock("@/features/video-call/utils/egressProtocol", async () => {
  const actual = await vi.importActual("@/features/video-call/utils/egressProtocol")
  return {
    ...actual,
    fetchEgressPresentationState: (...args) => harness.fetchEgressPresentationState(...args),
    fetchEgressSlideBlobUrl: (...args) => harness.fetchEgressSlideBlobUrl(...args),
    signalEgressStartRecording: vi.fn(),
    signalEgressEndRecording: vi.fn(),
  }
})

import EgressRoomPage from "./EgressRoomPage"

describe("EgressRoomPage + real useScreenAnnotation integration", () => {
  let container
  let root

  beforeEach(() => {
    harness.roomInstances.length = 0
    harness.canvasProps.length = 0
    harness.fetchEgressPresentationState.mockReset()
    harness.fetchEgressSlideBlobUrl.mockReset()
    container = document.createElement("div")
    document.body.appendChild(container)
    root = createRoot(container)
    window.history.replaceState(
      {},
      "",
      "/egress/room?url=wss%3A%2F%2Flivekit2.catspeak.com.vn&token=eg-tok&sessionId=10&egressAssetToken=asset-tok",
    )
  })

  afterEach(() => {
    act(() => {
      root.unmount()
    })
    container.remove()
    window.history.replaceState({}, "", "/")
  })

  it("renders strokes received from real screen-annotation sync-snap and stroke-end packets", async () => {
    const presentationId = "pres-int-1"
    const surfaceKey = buildPresentationSurfaceKey(presentationId, 1)

    harness.fetchEgressPresentationState.mockResolvedValue({
      active: true,
      sessionId: 10,
      presentationId,
      sourceType: 1,
      deckId: 5,
      sourceId: 5,
      title: "Integration Deck",
      presenterAccountId: 42,
      currentPage: 1,
      pageCount: 2,
      pages: [
        { pageIndex: 1, width: 1280, height: 720 },
        { pageIndex: 2, width: 1280, height: 720 },
      ],
    })
    harness.fetchEgressSlideBlobUrl.mockResolvedValue("blob:http://localhost/slide-1")

    await act(async () => {
      root.render(<EgressRoomPage />)
      await Promise.resolve()
      await Promise.resolve()
    })

    const room = harness.roomInstances[0]
    expect(room).toBeTruthy()

    const sender = {
      identity: "teacher-42",
      metadata: JSON.stringify({ accountId: 42, role: "host", isHost: true }),
    }

    const snapItem = {
      id: "stroke-snap-1",
      kind: "stroke",
      tool: "pen",
      color: "#ef4444",
      width: 4,
      authorId: "42",
      authorName: "Teacher",
      pts: [
        [0.1, 0.2],
        [0.3, 0.4],
      ],
      createdAt: Date.now(),
    }

    const snapChunks = buildSyncSnapshotChunks({
      trackSid: surfaceKey,
      surfaceKey,
      presentationId,
      snapshotId: "snap-1",
      items: [snapItem],
      presenterLocked: false,
      senderId: "42",
    })

    await act(async () => {
      for (const chunk of snapChunks) {
        room.emit("dataReceived", encodeAnnotationPacket(chunk), sender, 0, ANNOTATION_TOPIC)
      }
      await Promise.resolve()
    })

    const afterSnap = harness.canvasProps[harness.canvasProps.length - 1]
    expect(afterSnap?.items?.map((i) => i.id)).toContain("stroke-snap-1")

    const liveItem = {
      id: "stroke-end-2",
      kind: "stroke",
      tool: "highlighter",
      color: "#facc15",
      width: 8,
      authorId: "42",
      authorName: "Teacher",
      pts: [
        [0.2, 0.5],
        [0.6, 0.5],
      ],
      createdAt: Date.now(),
    }

    const strokeEndPacket = buildStrokeEndPacket({
      trackSid: surfaceKey,
      surfaceKey,
      presentationId,
      item: liveItem,
    })

    await act(async () => {
      room.emit("dataReceived", encodeAnnotationPacket(strokeEndPacket), sender, 0, ANNOTATION_TOPIC)
      await Promise.resolve()
    })

    const afterStrokeEnd = harness.canvasProps[harness.canvasProps.length - 1]
    expect(afterStrokeEnd?.items?.map((i) => i.id)).toEqual(
      expect.arrayContaining(["stroke-snap-1", "stroke-end-2"]),
    )
  })
})

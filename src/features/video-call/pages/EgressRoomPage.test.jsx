// @vitest-environment happy-dom
import React, { act } from "react"
import { createRoot } from "react-dom/client"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

globalThis.IS_REACT_ACT_ENVIRONMENT = true

const harness = vi.hoisted(() => ({
  roomInstances: [],
  roomConstructorCalls: [],
  useScreenAnnotationCalls: [],
  canvasProps: [],
  annotationItems: [],
  requestSync: vi.fn(),
  fetchEgressPresentationState: vi.fn(),
  fetchEgressSlideBlobUrl: vi.fn(),
  signalStartCalls: 0,
  signalEndCalls: 0,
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

  class MockRoom {
    constructor(options) {
      harness.roomConstructorCalls.push(options)
      this.options = options
      this.listeners = new Map()
      this.remoteParticipants = new Map()
      this.activeSpeakers = []
      this.connect = vi.fn().mockResolvedValue(undefined)
      this.disconnect = vi.fn()
      harness.roomInstances.push(this)
    }

    on(event, listener) {
      if (!this.listeners.has(event)) {
        this.listeners.set(event, new Set())
      }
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

  return { Room: MockRoom, RoomEvent, Track }
})

vi.mock("@/features/video-call/hooks/useScreenAnnotation", () => ({
  useScreenAnnotation: (options) => {
    harness.useScreenAnnotationCalls.push(options)
    return {
      items: harness.annotationItems,
      liveStrokes: [],
      draftShape: null,
      lasers: [],
      requestSync: harness.requestSync,
    }
  },
}))

vi.mock("@/features/video-call/components/annotation/AnnotationCanvas", () => ({
  default: (props) => {
    harness.canvasProps.push(props)
    return React.createElement("div", {
      "data-testid": "mock-annotation-canvas",
      "data-readonly": String(props.readOnly),
    })
  },
}))

vi.mock("@/features/video-call/utils/egressProtocol", async (importOriginal) => {
  const actual = await importOriginal()
  return {
    ...actual,
    fetchEgressPresentationState: (...args) =>
      harness.fetchEgressPresentationState(...args),
    fetchEgressSlideBlobUrl: (...args) =>
      harness.fetchEgressSlideBlobUrl(...args),
    signalEgressStartRecording: () => {
      harness.signalStartCalls += 1
      actual.signalEgressStartRecording()
    },
    signalEgressEndRecording: () => {
      harness.signalEndCalls += 1
      actual.signalEgressEndRecording()
    },
  }
})

import {
  PRESENTATION_SYNC_TOPIC,
  encodePresentationSyncPacket,
} from "@/features/video-call/utils/presentationSyncProtocol"
import EgressRoomPage from "./EgressRoomPage"

const flushMicrotasks = async () => {
  for (let i = 0; i < 6; i += 1) {
    await act(async () => {
      await Promise.resolve()
    })
  }
}

const createMockTrack = (sid, kind = "video") => ({
  sid,
  kind,
  attach: vi.fn(),
  detach: vi.fn(),
})

const buildSearch = (params) => `?${new URLSearchParams(params).toString()}`

let mounted = []

const renderEgressPage = async (search) => {
  window.history.replaceState({}, "", `/egress/room${search}`)
  const container = document.createElement("div")
  document.body.appendChild(container)
  const root = createRoot(container)
  await act(async () => {
    root.render(React.createElement(EgressRoomPage))
  })
  await flushMicrotasks()
  const entry = { container, root }
  mounted.push(entry)
  return entry
}

beforeEach(() => {
  harness.roomInstances = []
  harness.roomConstructorCalls = []
  harness.useScreenAnnotationCalls = []
  harness.canvasProps = []
  harness.annotationItems = []
  harness.requestSync.mockReset()
  harness.fetchEgressPresentationState.mockReset()
  harness.fetchEgressSlideBlobUrl.mockReset()
  harness.signalStartCalls = 0
  harness.signalEndCalls = 0

  window.START_RECORDING = vi.fn()
  window.END_RECORDING = vi.fn()
  vi.spyOn(console, "log").mockImplementation(() => {})

  vi.stubGlobal(
    "Image",
    class MockImage {
      constructor() {
        this.naturalWidth = 1920
        this.naturalHeight = 1080
        this.onload = null
        this.onerror = null
      }

      set src(value) {
        this._src = value
        queueMicrotask(() => {
          this.onload?.()
        })
      }

      get src() {
        return this._src
      }
    },
  )
})

afterEach(async () => {
  for (const entry of mounted) {
    await act(async () => {
      entry.root.unmount()
    })
    entry.container.remove()
  }
  mounted = []
  delete window.START_RECORDING
  delete window.END_RECORDING
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

describe("EgressRoomPage", () => {
  it("renders inert invalid-params state and does not connect LiveKit Room or fetch when params are missing or invalid", async () => {
    const { container } = await renderEgressPage(
      buildSearch({ url: "ws://remote.example.com", token: "bad-tok" }),
    )

    const rootEl = container.querySelector('[data-egress-status="invalid-params"]')
    expect(rootEl).not.toBeNull()
    expect(harness.roomInstances).toHaveLength(0)
    expect(harness.fetchEgressPresentationState).not.toHaveBeenCalled()
    expect(harness.fetchEgressSlideBlobUrl).not.toHaveBeenCalled()
    expect(window.START_RECORDING).not.toHaveBeenCalled()
  })

  it("connects Room, hydrates presentation state, emits START_RECORDING once, requests presentation sync, and renders Spotlight stage with readOnly AnnotationCanvas", async () => {
    const slideBlobUrl = `blob:${window.location.origin}/slide-2`
    harness.annotationItems = [
      { id: "stroke-1", kind: "stroke", points: [[0.1, 0.1], [0.5, 0.5]] },
    ]
    harness.fetchEgressPresentationState.mockResolvedValue({
      active: true,
      presentationId: "pres-42",
      deckId: 42,
      presenterAccountId: 7,
      currentPage: 2,
      pageCount: 5,
      title: "Lesson Deck",
    })
    harness.fetchEgressSlideBlobUrl.mockResolvedValue(slideBlobUrl)

    const { container } = await renderEgressPage(
      buildSearch({
        url: "wss://livekit2.catspeak.com.vn",
        token: "lk-token",
        sessionId: "42",
        egressAssetToken: "asset-token",
        layout: "speaker-dark",
      }),
    )

    expect(harness.roomConstructorCalls).toEqual([
      { adaptiveStream: false, dynacast: false },
    ])
    expect(harness.roomInstances).toHaveLength(1)
    const room = harness.roomInstances[0]
    expect(room.connect).toHaveBeenCalledWith(
      "wss://livekit2.catspeak.com.vn/",
      "lk-token",
      { autoSubscribe: true },
    )

    expect(harness.fetchEgressPresentationState).toHaveBeenCalledWith(
      expect.objectContaining({
        sessionId: 42,
        egressAssetToken: "asset-token",
      }),
    )
    expect(harness.fetchEgressSlideBlobUrl).toHaveBeenCalledWith(
      expect.objectContaining({
        sessionId: 42,
        pageIndex: 2,
        deckId: 42,
        egressAssetToken: "asset-token",
      }),
    )

    expect(harness.signalStartCalls).toBe(1)
    expect(window.START_RECORDING).toHaveBeenCalledTimes(1)
    expect(harness.requestSync).toHaveBeenCalledWith("presentation")

    const lastHookCall =
      harness.useScreenAnnotationCalls[harness.useScreenAnnotationCalls.length - 1]
    expect(lastHookCall).toMatchObject({
      surfaceKey: "pres:pres-42:p2",
      presentationId: "pres-42",
      isPrimary: false,
      isHost: false,
      isPresenter: false,
      allowAnnotation: true,
      moderatorAccountIds: [7],
    })

    const slideImg = container.querySelector("img")
    expect(slideImg).not.toBeNull()
    expect(slideImg.getAttribute("src")).toBe(slideBlobUrl)
    expect(container.textContent).toContain("2 / 5")

    const lastCanvasProps =
      harness.canvasProps[harness.canvasProps.length - 1]
    expect(lastCanvasProps).toMatchObject({
      readOnly: true,
      isLowPower: false,
      mediaNaturalSize: { width: 1920, height: 1080 },
      items: harness.annotationItems,
    })
  })

  it("derives deduplicated moderatorAccountIds from presenterAccountId, screen-sharer, and host/co-host metadata while filtering non-human participants", async () => {
    harness.fetchEgressPresentationState.mockResolvedValue({
      active: true,
      presentationId: "pres-10",
      deckId: 10,
      presenterAccountId: 101,
      currentPage: 1,
      pageCount: 4,
    })
    harness.fetchEgressSlideBlobUrl.mockResolvedValue(
      `blob:${window.location.origin}/slide-1`,
    )

    const { container } = await renderEgressPage(
      buildSearch({
        url: "wss://livekit2.catspeak.com.vn",
        token: "lk-token",
        sessionId: "42",
        egressAssetToken: "asset-token",
      }),
    )

    const room = harness.roomInstances[0]
    const screenTrack = createMockTrack("TR_SC_MOD", "video")

    room.remoteParticipants.set("teacher-sharer", {
      identity: "teacher-sharer",
      sid: "PA_SHARER",
      name: "Sharer",
      metadata: JSON.stringify({ accountId: 202, role: "member" }),
      trackPublications: new Map([
        [
          "TR_SC_MOD",
          {
            source: "screen_share",
            track: screenTrack,
            trackSid: "TR_SC_MOD",
            isMuted: false,
            isSubscribed: true,
          },
        ],
      ]),
    })
    room.remoteParticipants.set("host-user", {
      identity: "host-user",
      sid: "PA_HOST",
      name: "Host User",
      metadata: JSON.stringify({ accountId: 101, role: "Host" }),
      trackPublications: new Map(),
    })
    room.remoteParticipants.set("cohost-user", {
      identity: "cohost-user",
      sid: "PA_COHOST",
      name: "CoHost User",
      metadata: JSON.stringify({ accountId: 303, role: "Co-Host" }),
      trackPublications: new Map(),
    })
    room.remoteParticipants.set("cohost-flag-user", {
      identity: "cohost-flag-user",
      sid: "PA_COHOST2",
      name: "CoHost Flag",
      metadata: JSON.stringify({ isCoHost: true }),
      trackPublications: new Map(),
    })
    room.remoteParticipants.set("student-user", {
      identity: "student-user",
      sid: "PA_STUDENT",
      name: "Student",
      metadata: JSON.stringify({ accountId: 404, role: "member" }),
      trackPublications: new Map(),
    })
    room.remoteParticipants.set("agent-stt", {
      identity: "room-stt-1",
      sid: "PA_BOT",
      name: "STT Bot",
      isAgent: true,
      metadata: JSON.stringify({ accountId: 999, isHost: true }),
      trackPublications: new Map(),
    })

    await act(async () => {
      room.emit("participantConnected")
    })
    await flushMicrotasks()

    const lastHookCall =
      harness.useScreenAnnotationCalls[harness.useScreenAnnotationCalls.length - 1]
    expect(lastHookCall.allowAnnotation).toBe(true)
    expect(lastHookCall.moderatorAccountIds).toEqual([
      101,
      202,
      303,
      "cohost-flag-user",
    ])
    expect(lastHookCall.moderatorAccountIds).not.toContain(404)
    expect(lastHookCall.moderatorAccountIds).not.toContain(999)
    expect(container.textContent).not.toContain("STT Bot")
  })

  it("preserves deckId and presenterAccountId on page-change DataChannel packet, refreshes on different presentationId, and clears state on active: false", async () => {
    vi.useFakeTimers()
    try {
      const slide2Url = `blob:${window.location.origin}/slide-2`
      const slide3Url = `blob:${window.location.origin}/slide-3`
      const slide99Url = `blob:${window.location.origin}/slide-99`

      harness.fetchEgressPresentationState
        .mockResolvedValueOnce({
          active: true,
          presentationId: "pres-42",
          deckId: 42,
          presenterAccountId: 7,
          currentPage: 2,
          pageCount: 5,
          title: "Deck 42",
          pages: [{ pageIndex: 1 }, { pageIndex: 2 }, { pageIndex: 3 }],
        })
        .mockResolvedValueOnce({
          active: true,
          presentationId: "pres-99",
          deckId: 99,
          presenterAccountId: 8,
          currentPage: 1,
          pageCount: 3,
          title: "Deck 99",
        })
        .mockResolvedValueOnce({
          active: false,
          presentationId: "pres-99",
        })

      harness.fetchEgressSlideBlobUrl
        .mockResolvedValueOnce(slide2Url)
        .mockResolvedValueOnce(slide3Url)
        .mockResolvedValueOnce(slide99Url)

      const { container } = await renderEgressPage(
        buildSearch({
          url: "wss://livekit2.catspeak.com.vn",
          token: "lk-token",
          sessionId: "42",
          egressAssetToken: "asset-token",
        }),
      )

      const room = harness.roomInstances[0]
      expect(harness.fetchEgressSlideBlobUrl).toHaveBeenLastCalledWith(
        expect.objectContaining({
          sessionId: 42,
          pageIndex: 2,
          deckId: 42,
        }),
      )

      // Same presentationId page-change preserves numeric deckId=42 and presenterAccountId=7
      const samePresPacket = encodePresentationSyncPacket({
        v: 1,
        t: "page-change",
        sessionId: 42,
        presentationId: "pres-42",
        currentPage: 3,
        pageCount: 5,
      })
      await act(async () => {
        room.emit("dataReceived", samePresPacket, null, null, PRESENTATION_SYNC_TOPIC)
      })
      await flushMicrotasks()

      expect(harness.fetchEgressPresentationState).toHaveBeenCalledTimes(1)
      expect(harness.fetchEgressSlideBlobUrl).toHaveBeenLastCalledWith(
        expect.objectContaining({
          sessionId: 42,
          pageIndex: 3,
          deckId: 42,
        }),
      )
      expect(
        harness.useScreenAnnotationCalls[harness.useScreenAnnotationCalls.length - 1],
      ).toMatchObject({
        surfaceKey: "pres:pres-42:p3",
        presentationId: "pres-42",
        allowAnnotation: true,
        moderatorAccountIds: [7],
      })
      expect(container.textContent).toContain("3 / 5")

      // Different presentationId triggers immediate fetchEgressPresentationState refresh
      const diffPresPacket = encodePresentationSyncPacket({
        v: 1,
        t: "page-change",
        sessionId: 42,
        presentationId: "pres-99",
        currentPage: 1,
        pageCount: 3,
      })
      await act(async () => {
        room.emit("dataReceived", diffPresPacket, null, null, PRESENTATION_SYNC_TOPIC)
      })
      await flushMicrotasks()

      expect(harness.fetchEgressPresentationState).toHaveBeenCalledTimes(2)
      expect(harness.fetchEgressSlideBlobUrl).toHaveBeenLastCalledWith(
        expect.objectContaining({
          sessionId: 42,
          pageIndex: 1,
          deckId: 99,
        }),
      )
      expect(
        harness.useScreenAnnotationCalls[harness.useScreenAnnotationCalls.length - 1],
      ).toMatchObject({
        surfaceKey: "pres:pres-99:p1",
        presentationId: "pres-99",
        moderatorAccountIds: [8],
      })

      // Next poll returning active: false clears presentation state cleanly
      await act(async () => {
        vi.advanceTimersByTime(5000)
      })
      await flushMicrotasks()

      expect(harness.fetchEgressPresentationState).toHaveBeenCalledTimes(3)
      expect(container.querySelector("img")).toBeNull()
      expect(
        harness.useScreenAnnotationCalls[harness.useScreenAnnotationCalls.length - 1],
      ).toMatchObject({
        surfaceKey: null,
        presentationId: null,
        enabled: false,
      })
    } finally {
      vi.useRealTimers()
    }
  })

  it("does not call fetchEgressSlideBlobUrl when deckId is missing/null", async () => {
    harness.fetchEgressPresentationState.mockResolvedValue({
      active: true,
      presentationId: "pres-no-deck",
      deckId: null,
      currentPage: 1,
      pageCount: 2,
    })

    const { container } = await renderEgressPage(
      buildSearch({
        url: "wss://livekit2.catspeak.com.vn",
        token: "lk-token",
        sessionId: "42",
        egressAssetToken: "asset-token",
      }),
    )

    expect(harness.fetchEgressSlideBlobUrl).not.toHaveBeenCalled()
    expect(container.querySelector("img")).toBeNull()
    expect(container.textContent).toContain("Slide 1 / 2")
  })

  it("renders Screen Share Spotlight stage with readOnly AnnotationCanvas and calls requestSync('page') when screen share is active without presentation", async () => {
    harness.fetchEgressPresentationState.mockResolvedValue(null)
    const screenTrack = createMockTrack("TR_SC_1", "video")

    const { container } = await renderEgressPage(
      buildSearch({
        url: "wss://livekit2.catspeak.com.vn",
        token: "lk-token",
        sessionId: "42",
        egressAssetToken: "asset-token",
      }),
    )

    const room = harness.roomInstances[0]
    room.remoteParticipants.set("teacher-1", {
      identity: "teacher-1",
      sid: "PA_1",
      name: "Teacher",
      trackPublications: new Map([
        [
          "TR_SC_1",
          {
            source: "screen_share",
            track: screenTrack,
            trackSid: "TR_SC_1",
            isMuted: false,
            isSubscribed: true,
          },
        ],
      ]),
    })

    await act(async () => {
      room.emit("trackSubscribed")
    })
    await flushMicrotasks()

    expect(harness.requestSync).toHaveBeenCalledWith("page")
    expect(screenTrack.attach).toHaveBeenCalled()
    expect(container.textContent).toContain("Screen")

    const lastCanvasProps =
      harness.canvasProps[harness.canvasProps.length - 1]
    expect(lastCanvasProps).toMatchObject({
      readOnly: true,
      isLowPower: false,
      mediaNaturalSize: null,
      items: [],
    })
  })

  it("emits END_RECORDING on room disconnect and revokes cached blob URLs on unmount", async () => {
    const slideBlobUrl = `blob:${window.location.origin}/slide-1`
    const revokeSpy = vi
      .spyOn(URL, "revokeObjectURL")
      .mockImplementation(() => {})
    harness.fetchEgressPresentationState.mockResolvedValue({
      active: true,
      presentationId: "pres-9",
      deckId: 9,
      currentPage: 1,
      pageCount: 3,
    })
    harness.fetchEgressSlideBlobUrl.mockResolvedValue(slideBlobUrl)

    const entry = await renderEgressPage(
      buildSearch({
        url: "wss://livekit2.catspeak.com.vn",
        token: "lk-token",
        sessionId: "42",
        egressAssetToken: "asset-token",
      }),
    )

    const room = harness.roomInstances[0]
    await act(async () => {
      room.emit("disconnected")
    })

    expect(harness.signalEndCalls).toBe(1)
    expect(window.END_RECORDING).toHaveBeenCalledTimes(1)

    await act(async () => {
      entry.root.unmount()
    })
    entry.container.remove()
    mounted = []

    expect(room.disconnect).toHaveBeenCalledTimes(1)
    expect(revokeSpy).toHaveBeenCalledWith(slideBlobUrl)
  })

  it("does not render Captions, WatchTogether, Games, or Toast UI", async () => {
    harness.fetchEgressPresentationState.mockResolvedValue(null)

    const { container } = await renderEgressPage(
      buildSearch({
        url: "wss://livekit2.catspeak.com.vn",
        token: "lk-token",
      }),
    )

    expect(container.querySelector('[data-testid="egress-captions"]')).toBeNull()
    expect(container.querySelector('[data-testid="watch-together"]')).toBeNull()
    expect(container.querySelector('[data-testid="games-panel"]')).toBeNull()
    expect(container.querySelector("[data-sonner-toaster]")).toBeNull()
    expect(container.querySelector("button")).toBeNull()
    expect(container.textContent).not.toMatch(
      /watch together|captions|subtitles|mini.?games/i,
    )
  })

  it("uses Focus layout during presentation: active speaker with cam ON wins PiP, presenter fallback, no empty avatar boxes", async () => {
    harness.fetchEgressPresentationState.mockResolvedValue({
      active: true,
      presentationId: "pres-focus",
      deckId: 77,
      presenterAccountId: 101,
      currentPage: 1,
      pageCount: 10,
    })
    harness.fetchEgressSlideBlobUrl.mockResolvedValue(
      `blob:${window.location.origin}/slide-focus`,
    )

    const { container } = await renderEgressPage(
      buildSearch({
        url: "wss://livekit2.catspeak.com.vn",
        token: "lk-token",
        sessionId: "42",
        egressAssetToken: "asset-token",
      }),
    )

    const room = harness.roomInstances[0]
    const teacherCam = createMockTrack("TR_CAM_T", "video")
    const studentCam = createMockTrack("TR_CAM_S", "video")

    const teacher = {
      identity: "teacher-101",
      sid: "PA_T",
      name: "Teacher",
      metadata: JSON.stringify({ accountId: 101, role: "Host" }),
      trackPublications: new Map([
        [
          "TR_CAM_T",
          {
            source: "camera",
            track: teacherCam,
            trackSid: "TR_CAM_T",
            isMuted: false,
            isSubscribed: true,
          },
        ],
      ]),
    }
    const studentCamOff = {
      identity: "student-off",
      sid: "PA_OFF",
      name: "Student Off",
      metadata: JSON.stringify({ accountId: 202, role: "member" }),
      trackPublications: new Map(),
    }
    const studentCamOn = {
      identity: "student-on",
      sid: "PA_ON",
      name: "Student On",
      metadata: JSON.stringify({ accountId: 303, role: "member" }),
      trackPublications: new Map([
        [
          "TR_CAM_S",
          {
            source: "camera",
            track: studentCam,
            trackSid: "TR_CAM_S",
            isMuted: false,
            isSubscribed: true,
          },
        ],
      ]),
    }

    room.remoteParticipants.set(studentCamOff.identity, studentCamOff)
    room.remoteParticipants.set(teacher.identity, teacher)
    room.remoteParticipants.set(studentCamOn.identity, studentCamOn)
    room.activeSpeakers = []

    await act(async () => {
      room.emit("participantConnected")
    })
    await flushMicrotasks()

    // Presenter with cam ON wins when nobody is actively speaking; cam-off student hidden.
    let pip = container.querySelector('[data-testid="egress-focus-pip"]')
    expect(pip).not.toBeNull()
    expect(pip.textContent).toContain("Teacher")
    expect(container.textContent).not.toContain("Student Off")
    expect(container.querySelector("button")).toBeNull()

    // Active speaker with cam ON overrides presenter.
    room.activeSpeakers = [studentCamOn]
    await act(async () => {
      room.emit("activeSpeakersChanged")
    })
    await flushMicrotasks()

    pip = container.querySelector('[data-testid="egress-focus-pip"]')
    expect(pip).not.toBeNull()
    expect(pip.textContent).toContain("Student On")

    // When all cameras are OFF and someone speaks, show only compact speaker pill (no empty box).
    room.remoteParticipants.clear()
    room.remoteParticipants.set(studentCamOff.identity, studentCamOff)
    room.activeSpeakers = [studentCamOff]
    await act(async () => {
      room.emit("participantDisconnected")
    })
    await flushMicrotasks()

    expect(container.querySelector('[data-testid="egress-focus-pip"]')).toBeNull()
    const pill = container.querySelector('[data-testid="egress-focus-speaker-pill"]')
    expect(pill).not.toBeNull()
    expect(pill.textContent).toContain("Student Off")
    expect(container.querySelector("button")).toBeNull()
  })
})

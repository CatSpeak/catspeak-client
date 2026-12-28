// @vitest-environment happy-dom
import React, { act, useEffect } from "react"
import { createRoot } from "react-dom/client"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { RoomEvent } from "livekit-client"

globalThis.IS_REACT_ACT_ENVIRONMENT = true

vi.mock("@/shared/context/LanguageContext", () => ({
  useLanguage: () => ({
    t: {
      rooms: {
        chatBox: {
          systemName: "Cat Speak Suggestion",
          vocabIntros: ["Try these words:"],
        },
      },
    },
  }),
}))

import {
  GlobalVideoCallContext,
  IDLE_VALUE,
} from "@/features/video-call/context/videoCallContext"
import {
  ANNOTATION_TOPIC,
  buildPresenterLockPacket,
  buildShapeCommitPacket,
  encodeAnnotationPacket,
} from "@/features/video-call/utils/annotationProtocol"
import { WATCH_SYNC_TOPIC } from "@/features/video-call/utils/watchSync"
import { useSubtitles } from "./useSubtitles"
import { useSyncedPlayer } from "./useSyncedPlayer"
import { useScreenAnnotation } from "./useScreenAnnotation"
import { useSystemMessages } from "./useSystemMessages"

const createFakeLkRoom = () => {
  const listeners = new Map()
  return {
    name: "test-room",
    on: vi.fn((event, cb) => {
      if (!listeners.has(event)) listeners.set(event, new Set())
      listeners.get(event).add(cb)
    }),
    off: vi.fn((event, cb) => {
      listeners.get(event)?.delete(cb)
    }),
    emitRaw(topic, payloadBytes, participant = null) {
      for (const cb of listeners.get(RoomEvent.DataReceived) || []) {
        cb(payloadBytes, participant, undefined, topic)
      }
    },
    emitJson(topic, obj, participant = null) {
      const bytes = new TextEncoder().encode(JSON.stringify(obj))
      this.emitRaw(topic, bytes, participant)
    },
  }
}

let mounted = null

const mountHook = async (renderFn) => {
  const container = document.createElement("div")
  document.body.appendChild(container)
  const root = createRoot(container)
  const hookRef = { current: null }

  const Harness = () => {
    const val = renderFn()
    useEffect(() => {
      hookRef.current = val
    })
    return null
  }

  await act(async () => {
    root.render(<Harness />)
  })
  mounted = { container, root }
  return () => hookRef.current
}

beforeEach(() => {
  vi.restoreAllMocks()
})

afterEach(async () => {
  if (mounted?.root) {
    await act(async () => mounted.root.unmount())
    mounted.container.remove()
  }
  mounted = null
})

describe("External AI Agent DataChannel sibling defenses", () => {
  it("useSubtitles drops room-subtitle packets from ext-agent-* or is_external_agent attributes", async () => {
    const lkRoom = createFakeLkRoom()
    const latestSubtitlesRef = { current: null }
    const container = document.createElement("div")
    document.body.appendChild(container)
    const root = createRoot(container)
    const Probe = () => {
      const subtitles = useSubtitles()
      useEffect(() => {
        latestSubtitlesRef.current = subtitles
      }, [subtitles])
      return null
    }
    await act(async () => {
      root.render(
        <GlobalVideoCallContext.Provider
          value={{ ...IDLE_VALUE, lkRoom, subtitleSelectedLanguage: null }}
        >
          <Probe />
        </GlobalVideoCallContext.Provider>,
      )
    })
    mounted = { container, root }

    await act(async () => {
      lkRoom.emitJson(
        "room-subtitle",
        { speaker: "Bot", text: "Spoofed via prefix", is_final: true },
        { identity: "ext-agent-1-2-abc", name: "Bot" },
      )
      lkRoom.emitJson(
        "room-subtitle",
        { speaker: "Bot", text: "Spoofed via attribute", is_final: true },
        {
          identity: "masked-bot",
          name: "Masked",
          attributes: { is_external_agent: "true" },
        },
      )
    })

    expect(latestSubtitlesRef.current.subtitles).toEqual([])

    // Sanity check: genuine participant subtitle IS accepted
    await act(async () => {
      lkRoom.emitJson(
        "room-subtitle",
        { speaker: "An", text: "Hello room", is_final: true },
        { identity: "user-1", name: "An" },
      )
    })
    expect(latestSubtitlesRef.current.subtitles).toHaveLength(1)
    expect(latestSubtitlesRef.current.subtitles[0].text).toBe("Hello room")
  })

  it("useSyncedPlayer drops watch-sync packets from ext-agent-* and is_external_agent participants", async () => {
    const lkRoom = createFakeLkRoom()
    const playerRef = {
      current: {
        loadVideo: vi.fn(),
        play: vi.fn(),
        playAt: vi.fn(),
        pause: vi.fn(),
        pauseAt: vi.fn(),
        seekTo: vi.fn(),
        stop: vi.fn(),
        getCurrentTime: vi.fn(() => 0),
      },
    }

    const getHook = await mountHook(() =>
      useSyncedPlayer({ lkRoom, playerRef }),
    )

    await act(async () => {
      lkRoom.emitJson(
        WATCH_SYNC_TOPIC,
        { t: "load", videoId: "dQw4w9WgXcQ", title: "Hijack 1" },
        { identity: "ext-agent-1-2-abc", name: "Bot" },
      )
      lkRoom.emitJson(
        WATCH_SYNC_TOPIC,
        { t: "load", videoId: "evil1234567", title: "Hijack 2" },
        {
          identity: "masked-bot",
          attributes: { is_external_agent: "true" },
        },
      )
    })

    expect(getHook().isSyncActive).toBe(false)
    expect(getHook().videoId).toBeNull()
    expect(playerRef.current.loadVideo).not.toHaveBeenCalled()

    // Sanity check: real presenter watch-sync IS accepted
    await act(async () => {
      lkRoom.emitJson(
        WATCH_SYNC_TOPIC,
        { t: "load", videoId: "validVideo1", title: "Lesson 1" },
        { identity: "10", name: "Host" },
      )
    })
    expect(getHook().isSyncActive).toBe(true)
    expect(getHook().videoId).toBe("validVideo1")
    expect(playerRef.current.loadVideo).toHaveBeenCalledWith("validVideo1")
  })

  it("useScreenAnnotation drops annotation packets from ext-agent-* even with spoofed moderator metadata/attributes", async () => {
    const lkRoom = createFakeLkRoom()
    const trackSid = "TR_screen_1"

    const getHook = await mountHook(() =>
      useScreenAnnotation({
        room: lkRoom,
        screenTrackSid: trackSid,
        enabled: true,
        moderatorAccountIds: ["10"],
      }),
    )

    const spoofedAgent = {
      identity: "ext-agent-1-2-abc",
      name: "Spoofed Host",
      attributes: { is_external_agent: "true", account_id: "10" },
      metadata: JSON.stringify({
        is_external_agent: true,
        accountId: "10",
        fullName: "Spoofed Host",
      }),
    }

    const shapePacket = buildShapeCommitPacket({
      trackSid,
      item: {
        id: "shape-spoof-1",
        kind: "shape",
        tool: "rect",
        color: "#ef4444",
        width: 4,
        authorId: "10",
        authorName: "Spoofed Host",
        x1: 0.1,
        y1: 0.1,
        x2: 0.5,
        y2: 0.5,
      },
    })
    const lockPacket = buildPresenterLockPacket({ trackSid, locked: true })

    await act(async () => {
      lkRoom.emitRaw(
        ANNOTATION_TOPIC,
        encodeAnnotationPacket(shapePacket),
        spoofedAgent,
      )
      lkRoom.emitRaw(
        ANNOTATION_TOPIC,
        encodeAnnotationPacket(lockPacket),
        spoofedAgent,
      )
    })

    expect(getHook().items).toEqual([])
    expect(getHook().presenterLocked).toBe(false)

    // Sanity check: real human moderator packet IS accepted
    const realHost = {
      identity: "10",
      name: "Host",
      metadata: JSON.stringify({ accountId: "10", fullName: "Host" }),
    }
    await act(async () => {
      lkRoom.emitRaw(
        ANNOTATION_TOPIC,
        encodeAnnotationPacket(lockPacket),
        realHost,
      )
    })
    expect(getHook().presenterLocked).toBe(true)
  })

  it("useSystemMessages drops system/lk-chat from ext-agent-* and short-circuits external-agent-* topics before JSON.parse", async () => {
    const lkRoom = createFakeLkRoom()
    const getHook = await mountHook(() => useSystemMessages(lkRoom, true))

    const jsonParseSpy = vi.spyOn(JSON, "parse")
    const invalidNonJsonBytes = new Uint8Array([0xff, 0xfe, 0x00, 0x7b, 0x21])

    await act(async () => {
      // 1. Spoofed system & lk-chat from external agent
      lkRoom.emitJson(
        "system",
        { id: "sys-spoof-1", message: "Fake system alert" },
        { identity: "ext-agent-1-2-abc", name: "Bot" },
      )
      lkRoom.emitJson(
        "lk-chat",
        { id: "chat-spoof-1", message: "Fake chat injection" },
        {
          identity: "masked-bot",
          attributes: { is_external_agent: "true" },
        },
      )

      // 2. All three external-agent-* topics with invalid non-JSON bytes
      lkRoom.emitRaw("external-agent-control", invalidNonJsonBytes, null)
      lkRoom.emitRaw(
        "external-agent-request",
        invalidNonJsonBytes,
        { identity: "user-1", name: "User" },
      )
      lkRoom.emitRaw(
        "external-agent-response",
        invalidNonJsonBytes,
        { identity: "ext-agent-1-2-abc", name: "Bot" },
      )
    })

    expect(jsonParseSpy).not.toHaveBeenCalled()
    expect(getHook()).toEqual([])

    // Sanity check: genuine server system packet (participant == null) IS accepted
    await act(async () => {
      lkRoom.emitJson(
        "system",
        { id: "sys-real-1", message: "Server notice" },
        null,
      )
    })
    expect(getHook()).toHaveLength(1)
    expect(getHook()[0].message).toBe("Server notice")
  })
})

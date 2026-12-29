// @vitest-environment happy-dom
import React, { act, useEffect } from "react"
import { createRoot } from "react-dom/client"
import { RoomEvent } from "livekit-client"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import {
  JAMBOARD_TOPIC,
  STICKY_COLORS,
  buildJamboardSnapshotChunks,
  decodeJamboardPacket,
  encodeJamboardPacket,
} from "@/features/video-call/utils/jamboardProtocol"
import { useJamboard } from "./useJamboard"

globalThis.IS_REACT_ACT_ENVIRONMENT = true

vi.mock("react-hot-toast", () => ({
  toast: {
    error: vi.fn(),
    success: vi.fn(),
    info: vi.fn(),
  },
}))

const createFakeRoom = (name = "room-1", identity = "host-1") => {
  const listeners = new Map()
  const published = []
  return {
    name,
    published,
    remoteParticipants: new Map(),
    localParticipant: {
      identity,
      name: "Host",
      metadata: JSON.stringify({ accountId: 1, fullName: "Host" }),
      publishData: vi.fn((payload, options) => {
        published.push({ payload, options, packet: decodeJamboardPacket(payload) })
        return Promise.resolve()
      }),
    },
    on(event, fn) {
      const set = listeners.get(event) ?? new Set()
      set.add(fn)
      listeners.set(event, set)
    },
    off(event, fn) {
      listeners.get(event)?.delete(fn)
    },
    emitData(packet, participant, topic = JAMBOARD_TOPIC) {
      const payload = encodeJamboardPacket(packet)
      for (const fn of listeners.get(RoomEvent.DataReceived) ?? []) {
        fn(payload, participant, undefined, topic)
      }
    },
  }
}

let mounted = null

const mountHook = async (props) => {
  const container = document.createElement("div")
  document.body.appendChild(container)
  const root = createRoot(container)
  const result = { current: null }

  const Harness = (hookProps) => {
    const value = useJamboard(hookProps)
    useEffect(() => {
      result.current = value
    })
    return null
  }

  await act(async () => {
    root.render(<Harness {...props} />)
  })

  mounted = {
    container,
    root,
    result,
    rerender: async (nextProps) => {
      await act(async () => {
        root.render(<Harness {...nextProps} />)
      })
    },
  }
  return mounted
}

beforeEach(() => {
  vi.useFakeTimers()
  mounted = null
})

afterEach(async () => {
  vi.useRealTimers()
  if (mounted?.root) {
    await act(async () => mounted.root.unmount())
    mounted.container.remove()
  }
  mounted = null
})

describe("useJamboard", () => {
  it("opens, creates stickies, undoes/redoes, and publishes over jamboard topic", async () => {
    const lkRoom = createFakeRoom()
    const { result } = await mountHook({
      lkRoom,
      sessionId: "sess-1",
      isConnected: true,
      roomData: { roomType: "Class", creatorId: 1 },
      user: { accountId: 1, fullName: "Host" },
      isHost: true,
      moderatorAccountIds: ["1"],
    })

    // Sent initial sync-req on connect
    expect(lkRoom.published[0].options.topic).toBe(JAMBOARD_TOPIC)
    expect(lkRoom.published[0].packet.t).toBe("sync-req")

    await act(async () => {
      result.current.openJamboard()
    })
    expect(result.current.isOpen).toBe(true)

    await act(async () => {
      result.current.upsertSticky({
        text: "Hello class",
        stickyColor: STICKY_COLORS[0],
        x: 0.2,
        y: 0.25,
      })
    })
    expect(result.current.currentPage.items).toHaveLength(1)

    await act(async () => {
      result.current.undo()
    })
    expect(result.current.currentPage.items).toHaveLength(0)

    await act(async () => {
      result.current.redo()
    })
    expect(result.current.currentPage.items).toHaveLength(1)
  })

  it("ignores packets from external AI agents and unresolvable senders", async () => {
    const lkRoom = createFakeRoom()
    const { result } = await mountHook({
      lkRoom,
      sessionId: "sess-2",
      isConnected: true,
      roomData: { roomType: "Custom", creatorId: 1 },
      user: { accountId: 2, fullName: "Alice" },
      isHost: false,
      moderatorAccountIds: ["1"],
    })

    // External AI agent tries to open board
    await act(async () => {
      lkRoom.emitData(
        { v: 1, t: "board-open" },
        {
          identity: "ext-agent-bot-1",
          metadata: JSON.stringify({ isExternalAgent: true, accountId: 999 }),
        },
      )
    })
    expect(result.current.isOpen).toBe(false)

    // Sender with no identity/accountId tries to open board
    await act(async () => {
      lkRoom.emitData({ v: 1, t: "board-open" }, { identity: "", metadata: "{}" })
    })
    expect(result.current.isOpen).toBe(false)

    // Valid host opens board
    await act(async () => {
      lkRoom.emitData(
        { v: 1, t: "board-open" },
        {
          identity: "host-1",
          metadata: JSON.stringify({ accountId: 1, fullName: "Host" }),
        },
      )
    })
    expect(result.current.isOpen).toBe(true)
  })

  it("hydrates late joiners via sync-snap and supports local page browsing + syncToLivePage", async () => {
    const lkRoom = createFakeRoom("room-late", "student-2")
    const { result } = await mountHook({
      lkRoom,
      sessionId: "sess-3",
      isConnected: true,
      roomData: { roomType: "Class", creatorId: 1 },
      user: { accountId: 2, fullName: "Student" },
      isHost: false,
      moderatorAccountIds: ["1"],
    })

    const chunks = buildJamboardSnapshotChunks({
      state: {
        isOpen: true,
        boardLocked: false,
        openedById: "1",
        openedByName: "Host",
        activePageId: "page-2",
        pages: [
          { id: "page-1", background: "blank", items: [] },
          {
            id: "page-2",
            background: "dots",
            items: [
              {
                id: "st-1",
                kind: "sticky",
                stickyColor: STICKY_COLORS[2],
                text: "Grammar",
                x: 0.2,
                y: 0.2,
                authorId: "1",
                authorName: "Host",
              },
            ],
          },
        ],
      },
      snapId: "snap-1",
    })

    await act(async () => {
      for (const chunk of chunks) {
        lkRoom.emitData(chunk, {
          identity: "host-1",
          metadata: JSON.stringify({ accountId: 1, fullName: "Host" }),
        })
      }
    })

    expect(result.current.isOpen).toBe(true)
    expect(result.current.pages).toHaveLength(2)
    expect(result.current.viewingPageId).toBe("page-2")
    expect(result.current.isFollowingLivePage).toBe(true)

    // Student browses page-1 locally without changing room activePageId
    await act(async () => {
      result.current.selectPage("page-1")
    })
    expect(result.current.viewingPageId).toBe("page-1")
    expect(result.current.isFollowingLivePage).toBe(false)

    // Sync back to live page
    await act(async () => {
      result.current.syncToLivePage()
    })
    expect(result.current.viewingPageId).toBe("page-2")
    expect(result.current.isFollowingLivePage).toBe(true)
  })

  it("opens Jamboard on live screen and snaps captured frame chunks to participants", async () => {
    const sampleDataUrl = `data:image/jpeg;base64,${"Z".repeat(128)}`
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue({
      fillStyle: "",
      fillRect: vi.fn(),
      drawImage: vi.fn(),
    })
    vi.spyOn(HTMLCanvasElement.prototype, "toDataURL").mockReturnValue(
      sampleDataUrl,
    )

    const hostRoom = createFakeRoom("room-snap", "host-1")
    const { result } = await mountHook({
      lkRoom: hostRoom,
      sessionId: "sess-snap",
      isConnected: true,
      roomData: { roomType: "Class", creatorId: 1 },
      user: { accountId: 1, fullName: "Host" },
      isHost: true,
      moderatorAccountIds: ["1"],
      screenShareTrackRef: {
        publication: {
          track: {
            attachedElements: [{ videoWidth: 1280, videoHeight: 720 }],
          },
        },
      },
    })

    await act(async () => {
      result.current.openJamboardOnLiveScreen()
    })
    expect(result.current.isOpen).toBe(true)
    expect(result.current.currentPage.background).toBe("screen")

    await act(async () => {
      await result.current.snapScreenShareToJamboard()
    })
    expect(result.current.pages).toHaveLength(2)
    expect(result.current.currentPage.background).toBe("image")
    expect(result.current.currentPage.backgroundImage).toBe(sampleDataUrl)
    const imgChunks = hostRoom.published.filter(
      (p) => p.packet?.t === "page-bg-img-chunk",
    )
    expect(imgChunks.length).toBeGreaterThanOrEqual(1)

    // Verify unauthorized remote member cannot overwrite page background image
    await act(async () => {
      hostRoom.emitData(
        {
          v: 1,
          t: "page-bg-img-chunk",
          pageId: result.current.currentPage.id,
          imageId: "evil-img",
          chunkIndex: 0,
          totalChunks: 1,
          dataChunk: `data:image/jpeg;base64,${"E".repeat(64)}`,
        },
        {
          identity: "student-9",
          metadata: JSON.stringify({ accountId: 9, fullName: "Student" }),
        },
      )
    })
    expect(result.current.currentPage.backgroundImage).toBe(sampleDataUrl)

    vi.restoreAllMocks()
  })
})

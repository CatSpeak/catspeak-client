// @vitest-environment happy-dom
import React, { act, useEffect } from "react"
import { createRoot } from "react-dom/client"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { RoomEvent, Track, VideoPreset } from "livekit-client"

globalThis.IS_REACT_ACT_ENVIRONMENT = true

const mocks = vi.hoisted(() => ({
  room: null,
  isScreenShareEnabled: false,
  tracks: [],
  toastInfo: vi.fn(),
  toastError: vi.fn(),
}))

vi.mock("@livekit/components-react", () => ({
  useRoomContext: () => mocks.room,
  useLocalParticipant: () => ({
    isScreenShareEnabled: mocks.isScreenShareEnabled,
  }),
  useTracks: () => mocks.tracks,
}))

vi.mock("react-hot-toast", () => ({
  toast: {
    info: mocks.toastInfo,
    error: mocks.toastError,
  },
}))

import { resolveCallPolicy } from "@/features/video-call/utils/callPolicy"
import { buildRoomOptions } from "@/features/video-call/utils/roomOptions"
import {
  buildScreenSharePublishOptions,
  useScreenShare,
} from "./useScreenShare"

function createMockRoom({
  identity = "user_20",
  name = "Quang",
  publishDefaults = {},
} = {}) {
  const listeners = new Map()
  return {
    options: { publishDefaults },
    localParticipant: {
      identity,
      name,
      setScreenShareEnabled: vi.fn().mockResolvedValue(undefined),
      publishData: vi.fn().mockResolvedValue(undefined),
    },
    on: vi.fn((evt, cb) => {
      if (!listeners.has(evt)) listeners.set(evt, new Set())
      listeners.get(evt).add(cb)
    }),
    off: vi.fn((evt, cb) => {
      listeners.get(evt)?.delete(cb)
    }),
    emitData(topic, obj, participant) {
      const payload = new TextEncoder().encode(JSON.stringify(obj))
      for (const cb of listeners.get(RoomEvent.DataReceived) || []) {
        cb(payload, participant, undefined, topic)
      }
    },
  }
}

let mounted = null

function Harness({ hookRef, ...props }) {
  const value = useScreenShare(props)
  useEffect(() => {
    hookRef.current = value
  })
  return null
}

async function renderHook(props) {
  const container = document.createElement("div")
  document.body.appendChild(container)
  const root = createRoot(container)
  const hookRef = { current: null }
  await act(async () => {
    root.render(<Harness hookRef={hookRef} {...props} />)
  })
  mounted = { container, root }
  const getHook = () => hookRef.current
  getHook.rerender = async (nextProps) => {
    await act(async () => {
      root.render(<Harness hookRef={hookRef} {...nextProps} />)
    })
  }
  return getHook
}

beforeEach(() => {
  mocks.room = null
  mocks.isScreenShareEnabled = false
  mocks.tracks = []
  mocks.toastInfo.mockReset()
  mocks.toastError.mockReset()
  delete window.catspeakDesktop
})

afterEach(async () => {
  if (mounted?.root) {
    await act(async () => mounted.root.unmount())
    mounted.container.remove()
  }
  mounted = null
  delete window.catspeakDesktop
})

describe("buildScreenSharePublishOptions", () => {
  it("always forces videoCodec=vp8 (never vp9 SVC) with 2-layer simulcast for VN full", () => {
    const policy = resolveCallPolicy("full", false)
    const roomOpts = buildRoomOptions(policy, {
      simulcast: true,
      isMobile: false,
    })
    const publishOpts = buildScreenSharePublishOptions(
      { options: roomOpts },
      policy,
    )

    expect(publishOpts.videoCodec).toBe("vp8")
    expect(publishOpts.scalabilityMode).toBeUndefined()
    expect(publishOpts.backupCodec).toBe(false)
    expect(publishOpts.simulcast).toBe(true)
    expect(publishOpts.screenShareEncoding).toEqual({
      maxBitrate: 1_500_000,
      maxFramerate: 12,
    })
    expect(publishOpts.screenShareSimulcastLayers).toHaveLength(1)
    expect(publishOpts.screenShareSimulcastLayers[0]).toBeInstanceOf(VideoPreset)
  })

  it("disables screen-share simulcast and caps to 700k@8fps for Foreign standard", () => {
    const policy = resolveCallPolicy("standard", false)
    const roomOpts = buildRoomOptions(policy, {
      simulcast: true,
      isMobile: false,
    })
    const publishOpts = buildScreenSharePublishOptions(
      { options: roomOpts },
      policy,
    )

    expect(publishOpts.videoCodec).toBe("vp8")
    expect(publishOpts.simulcast).toBe(false)
    expect(publishOpts.screenShareEncoding).toEqual({
      maxBitrate: 700_000,
      maxFramerate: 8,
    })
    expect(publishOpts.screenShareSimulcastLayers).toEqual([])
  })
})

describe("useScreenShare — VP8 publish options & single active takeover", () => {
  it("passes explicit VP8 publishOptions to setScreenShareEnabled in browser flow", async () => {
    const policy = resolveCallPolicy("full", false)
    const roomOpts = buildRoomOptions(policy, {
      simulcast: true,
      isMobile: false,
    })
    mocks.room = createMockRoom({ publishDefaults: roomOpts.publishDefaults })

    const getHook = await renderHook({
      roomData: { creatorId: 10 },
      user: { accountId: 20 },
      isHost: false,
      callPolicy: policy,
      t: {},
    })

    await act(async () => {
      await getHook().toggleScreenShare()
    })

    expect(mocks.room.localParticipant.setScreenShareEnabled).toHaveBeenCalledWith(
      true,
      { audio: true, contentHint: "detail" },
      expect.objectContaining({
        videoCodec: "vp8",
        scalabilityMode: undefined,
        backupCodec: false,
        simulcast: true,
        screenShareEncoding: { maxBitrate: 1_500_000, maxFramerate: 12 },
      }),
    )
    expect(mocks.room.localParticipant.publishData).not.toHaveBeenCalled()
  })

  it("sends unicast SCREEN_SHARE_TAKEOVER after local browser share starts, and NOT if user cancels getDisplayMedia", async () => {
    const policy = resolveCallPolicy("full", false)
    const roomOpts = buildRoomOptions(policy, {
      simulcast: true,
      isMobile: false,
    })
    mocks.room = createMockRoom({
      identity: "user_20",
      name: "Bob",
      publishDefaults: roomOpts.publishDefaults,
    })
    mocks.tracks = [
      {
        source: Track.Source.ScreenShare,
        participant: {
          identity: "user_30",
          name: "Alice",
          isLocal: false,
          metadata: JSON.stringify({ accountId: 30 }),
        },
        publication: { trackSid: "TR_SS_30", isMuted: false },
      },
    ]

    const getHook = await renderHook({
      roomData: { creatorId: 10 },
      user: { accountId: 20 },
      isHost: false,
      callPolicy: policy,
      t: {},
    })

    // First attempt: user cancels OS getDisplayMedia picker -> must NOT send takeover
    mocks.room.localParticipant.setScreenShareEnabled.mockRejectedValueOnce(
      new Error("Permission denied"),
    )
    await act(async () => {
      await expect(getHook().confirmTakeoverScreenShare()).rejects.toThrow(
        "Permission denied",
      )
    })
    expect(mocks.room.localParticipant.publishData).not.toHaveBeenCalled()

    // Second attempt: user accepts picker -> sends reliable unicast takeover packet
    mocks.room.localParticipant.setScreenShareEnabled.mockResolvedValueOnce(
      undefined,
    )
    await act(async () => {
      await getHook().confirmTakeoverScreenShare()
    })

    expect(mocks.room.localParticipant.publishData).toHaveBeenCalledTimes(1)
    const [encoded, opts] =
      mocks.room.localParticipant.publishData.mock.calls[0]
    expect(opts).toEqual({
      topic: "moderation",
      reliable: true,
      destinationIdentities: ["user_30"],
    })
    const packet = JSON.parse(new TextDecoder().decode(encoded))
    expect(packet).toEqual({
      action: "SCREEN_SHARE_TAKEOVER",
      targetIdentity: "user_30",
      newPresenterIdentity: "user_20",
      newPresenterName: "Bob",
    })
  })

  it("passes VP8 publishOptions and sends takeover only after desktop confirmScreenPicker succeeds", async () => {
    const policy = resolveCallPolicy("standard", false)
    const roomOpts = buildRoomOptions(policy, {
      simulcast: true,
      isMobile: false,
    })
    mocks.room = createMockRoom({
      identity: "user_20",
      name: "Bob",
      publishDefaults: roomOpts.publishDefaults,
    })
    mocks.tracks = [
      {
        source: Track.Source.ScreenShare,
        participant: {
          identity: "user_30",
          name: "Alice",
          isLocal: false,
          metadata: JSON.stringify({ accountId: 30 }),
        },
        publication: { trackSid: "TR_SS_30", isMuted: false },
      },
    ]

    window.catspeakDesktop = {
      isDesktop: true,
      platform: "win32",
      getScreenSources: vi.fn().mockResolvedValue({
        ok: true,
        sources: [{ id: "screen:0", name: "Screen 1", kind: "screen" }],
        permission: "granted",
      }),
      selectScreenSource: vi.fn().mockResolvedValue({ ok: true }),
      clearScreenSource: vi.fn().mockResolvedValue(undefined),
    }

    const getHook = await renderHook({
      roomData: { creatorId: 10 },
      user: { accountId: 20 },
      isHost: false,
      callPolicy: policy,
      t: {},
    })

    // Confirm takeover opens picker, then cancelling picker must clear pending takeover
    await act(async () => {
      await getHook().confirmTakeoverScreenShare()
    })
    expect(getHook().showScreenPicker).toBe(true)
    expect(mocks.room.localParticipant.publishData).not.toHaveBeenCalled()

    await act(async () => {
      getHook().closeScreenPicker()
    })
    expect(mocks.room.localParticipant.publishData).not.toHaveBeenCalled()

    // Confirm takeover again and pick a source -> publishes with VP8 + sends takeover
    await act(async () => {
      await getHook().confirmTakeoverScreenShare()
    })
    await act(async () => {
      await getHook().confirmScreenPicker({
        id: "screen:0",
        name: "Screen 1",
        kind: "screen",
      })
    })

    expect(mocks.room.localParticipant.setScreenShareEnabled).toHaveBeenCalledWith(
      true,
      { audio: true, contentHint: "detail" },
      expect.objectContaining({
        videoCodec: "vp8",
        simulcast: false,
        screenShareEncoding: { maxBitrate: 700_000, maxFramerate: 8 },
        screenShareSimulcastLayers: [],
      }),
    )
    expect(mocks.room.localParticipant.publishData).toHaveBeenCalledTimes(1)
  })

  it("stops local share and shows formatted toast on incoming SCREEN_SHARE_TAKEOVER", async () => {
    mocks.isScreenShareEnabled = true
    mocks.room = createMockRoom({ identity: "user_30", name: "Alice" })

    await renderHook({
      roomData: { creatorId: 10 },
      user: { accountId: 30 },
      isHost: false,
      t: {
        rooms: {
          videoCall: {
            screenShare: {
              takenOverByOther: "{{name}} took over ({{name}}).",
            },
          },
        },
      },
    })

    await act(async () => {
      mocks.room.emitData(
        "moderation",
        {
          action: "SCREEN_SHARE_TAKEOVER",
          targetIdentity: "user_30",
          newPresenterIdentity: "user_20",
          newPresenterName: "Minh $& $1",
        },
        { identity: "user_20", name: "Minh $& $1" },
      )
    })

    expect(mocks.room.localParticipant.setScreenShareEnabled).toHaveBeenCalledWith(
      false,
    )
    expect(mocks.toastInfo).toHaveBeenCalledWith(
      "Minh $& $1 took over (Minh $& $1).",
      { id: "screen-share-taken-over" },
    )
  })

  it("enforces Host Protection: ignores SCREEN_SHARE_TAKEOVER from non-host when local user is host", async () => {
    mocks.isScreenShareEnabled = true
    mocks.room = createMockRoom({ identity: "user_10", name: "Host" })

    await renderHook({
      roomData: { creatorId: 10 },
      user: { accountId: 10 },
      isHost: true,
      t: {},
    })

    // Non-host sends takeover (even with spoofed metadata claiming creatorId)
    await act(async () => {
      mocks.room.emitData(
        "moderation",
        {
          action: "SCREEN_SHARE_TAKEOVER",
          targetIdentity: "user_10",
          newPresenterIdentity: "user_99",
          newPresenterName: "Student",
        },
        {
          identity: "user_99",
          name: "Student",
          metadata: JSON.stringify({ accountId: 10 }),
        },
      )
    })

    expect(
      mocks.room.localParticipant.setScreenShareEnabled,
    ).not.toHaveBeenCalled()
    expect(mocks.toastInfo).not.toHaveBeenCalled()

    // Host on another device (identity user_10) is permitted
    await act(async () => {
      mocks.room.emitData(
        "moderation",
        {
          action: "SCREEN_SHARE_TAKEOVER",
          targetIdentity: "user_10",
          newPresenterIdentity: "user_10",
          newPresenterName: "Host Laptop",
        },
        { identity: "user_10", name: "Host Laptop" },
      )
    })

    expect(mocks.room.localParticipant.setScreenShareEnabled).toHaveBeenCalledWith(
      false,
    )
    expect(mocks.toastInfo).toHaveBeenCalledTimes(1)
  })
})

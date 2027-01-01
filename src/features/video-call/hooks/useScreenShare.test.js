// @vitest-environment happy-dom
import React, { act, useEffect } from "react"
import { createRoot } from "react-dom/client"
import { VideoPreset } from "livekit-client"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

globalThis.IS_REACT_ACT_ENVIRONMENT = true

const mocks = vi.hoisted(() => ({
  setScreenShareEnabled: vi.fn(async () => {}),
  createScreenTracks: null,
  publishTrack: null,
}))

vi.mock("@livekit/components-react", () => ({
  useRoomContext: () => ({
    localParticipant: {
      setScreenShareEnabled: mocks.setScreenShareEnabled,
      ...(mocks.createScreenTracks
        ? { createScreenTracks: mocks.createScreenTracks }
        : {}),
      ...(mocks.publishTrack ? { publishTrack: mocks.publishTrack } : {}),
    },
  }),
  useLocalParticipant: () => ({
    isScreenShareEnabled: false,
  }),
  useTracks: () => [],
}))

vi.mock("react-hot-toast", () => ({
  toast: { error: vi.fn(), success: vi.fn(), info: vi.fn() },
}))

import { useScreenShare } from "./useScreenShare"

describe("useScreenShare", () => {
  let container
  let root

  beforeEach(() => {
    mocks.setScreenShareEnabled.mockClear()
    mocks.createScreenTracks = null
    mocks.publishTrack = null
    container = document.createElement("div")
    document.body.appendChild(container)
    root = createRoot(container)
  })

  afterEach(() => {
    act(() => root.unmount())
    container.remove()
  })

  it("passes videoCodec: 'vp8', backupCodec: false, and a single 540p lower simulcast layer (2 total layers with 1080p top)", async () => {
    const hookRef = { current: null }

    function Harness({
      screenShareVideoMode = false,
      participantCount = 0,
    }) {
      const state = useScreenShare({
        roomData: { creatorId: 1 },
        user: { accountId: 1 },
        isHost: true,
        allowStudentShare: true,
        screenShareVideoMode,
        participantCount,
      })
      useEffect(() => {
        hookRef.current = state
      })
      return null
    }

    await act(async () => {
      root.render(
        React.createElement(Harness, {
          screenShareVideoMode: false,
          participantCount: 10,
        }),
      )
    })

    await act(async () => {
      await hookRef.current.toggleScreenShare()
    })

    expect(mocks.setScreenShareEnabled).toHaveBeenCalledTimes(1)
    const [enabled, captureOptions, publishOptions] =
      mocks.setScreenShareEnabled.mock.calls[0]
    expect(enabled).toBe(true)
    expect(captureOptions).toEqual({
      audio: true,
      resolution: { width: 1920, height: 1080, frameRate: 10 },
      contentHint: "detail",
      selfBrowserSurface: "exclude",
    })
    expect(publishOptions.videoCodec).toBe("vp8")
    expect(publishOptions.backupCodec).toBe(false)
    expect(publishOptions.screenShareEncoding).toEqual({
      maxBitrate: 1_500_000,
      maxFramerate: 10,
    })
    expect(publishOptions.videoEncoding).toEqual({
      maxBitrate: 1_500_000,
      maxFramerate: 10,
    })
    expect(publishOptions.screenShareSimulcastLayers).toHaveLength(1)
    expect(publishOptions.screenShareSimulcastLayers[0]).toBeInstanceOf(
      VideoPreset,
    )
    expect(publishOptions.screenShareSimulcastLayers[0]).toMatchObject({
      width: 960,
      height: 540,
      encoding: { maxBitrate: 350_000, maxFramerate: 5 },
    })
    // 1080p top (capture resolution) + one 540p lower layer = 2 total layers.
    expect(captureOptions.resolution).toMatchObject({
      width: 1920,
      height: 1080,
    })

    mocks.setScreenShareEnabled.mockClear()

    await act(async () => {
      root.render(
        React.createElement(Harness, {
          screenShareVideoMode: true,
          participantCount: 10,
        }),
      )
    })

    await act(async () => {
      await hookRef.current.toggleScreenShare()
    })

    const [, videoCapture, videoPublish] =
      mocks.setScreenShareEnabled.mock.calls[0]
    expect(videoCapture).toEqual({
      audio: true,
      resolution: { width: 1920, height: 1080, frameRate: 20 },
      contentHint: "motion",
      selfBrowserSurface: "exclude",
    })
    expect(videoPublish.videoCodec).toBe("vp8")
    expect(videoPublish.backupCodec).toBe(false)
    expect(videoPublish.screenShareEncoding).toEqual({
      maxBitrate: 2_200_000,
      maxFramerate: 20,
    })
    expect(videoPublish.screenShareSimulcastLayers[0]).toMatchObject({
      width: 960,
      height: 540,
      encoding: { maxBitrate: 500_000, maxFramerate: 8 },
    })
  })

  it("uses large-room (>25) screen share budgets while keeping 25 participants on normal budgets", async () => {
    const hookRef = { current: null }

    function Harness({
      screenShareVideoMode = false,
      participantCount = 0,
    }) {
      const state = useScreenShare({
        roomData: { creatorId: 1 },
        user: { accountId: 1 },
        isHost: true,
        allowStudentShare: true,
        screenShareVideoMode,
        participantCount,
      })
      useEffect(() => {
        hookRef.current = state
      })
      return null
    }

    await act(async () => {
      root.render(
        React.createElement(Harness, {
          screenShareVideoMode: false,
          participantCount: 25,
        }),
      )
    })
    await act(async () => {
      await hookRef.current.toggleScreenShare()
    })
    const [, thresholdCapture, thresholdPublish] =
      mocks.setScreenShareEnabled.mock.calls[0]
    expect(thresholdCapture.resolution).toEqual({
      width: 1920,
      height: 1080,
      frameRate: 10,
    })
    expect(thresholdPublish.screenShareEncoding).toEqual({
      maxBitrate: 1_500_000,
      maxFramerate: 10,
    })

    mocks.setScreenShareEnabled.mockClear()

    await act(async () => {
      root.render(
        React.createElement(Harness, {
          screenShareVideoMode: false,
          participantCount: 26,
        }),
      )
    })
    await act(async () => {
      await hookRef.current.toggleScreenShare()
    })
    const [, largeSlidesCapture, largeSlidesPublish] =
      mocks.setScreenShareEnabled.mock.calls[0]
    expect(largeSlidesCapture).toEqual({
      audio: true,
      resolution: { width: 1920, height: 1080, frameRate: 8 },
      contentHint: "detail",
      selfBrowserSurface: "exclude",
    })
    expect(largeSlidesPublish.videoCodec).toBe("vp8")
    expect(largeSlidesPublish.backupCodec).toBe(false)
    expect(largeSlidesPublish.screenShareEncoding).toEqual({
      maxBitrate: 1_100_000,
      maxFramerate: 8,
    })
    expect(largeSlidesPublish.screenShareSimulcastLayers[0]).toMatchObject({
      width: 960,
      height: 540,
      encoding: { maxBitrate: 350_000, maxFramerate: 5 },
    })

    mocks.setScreenShareEnabled.mockClear()

    await act(async () => {
      root.render(
        React.createElement(Harness, {
          screenShareVideoMode: true,
          participantCount: 26,
        }),
      )
    })
    await act(async () => {
      await hookRef.current.toggleScreenShare()
    })
    const [, largeVideoCapture, largeVideoPublish] =
      mocks.setScreenShareEnabled.mock.calls[0]
    expect(largeVideoCapture).toEqual({
      audio: true,
      resolution: { width: 1920, height: 1080, frameRate: 15 },
      contentHint: "motion",
      selfBrowserSurface: "exclude",
    })
    expect(largeVideoPublish.screenShareEncoding).toEqual({
      maxBitrate: 1_600_000,
      maxFramerate: 15,
    })
    expect(largeVideoPublish.screenShareSimulcastLayers[0]).toMatchObject({
      width: 960,
      height: 540,
      encoding: { maxBitrate: 500_000, maxFramerate: 8 },
    })
  })

  it("splits capture and publish via createScreenTracks -> onCaptureReady -> publishTrack", async () => {
    const order = []
    const videoTrack = { kind: "video", stop: vi.fn() }
    const audioTrack = { kind: "audio", stop: vi.fn() }
    mocks.createScreenTracks = vi.fn(async () => {
      order.push("createScreenTracks")
      return [videoTrack, audioTrack]
    })
    mocks.publishTrack = vi.fn(async (tr) => {
      order.push(`publish:${tr.kind}`)
      return { trackSid: `TR_${tr.kind}` }
    })

    const hookRef = { current: null }
    function Harness() {
      const state = useScreenShare({
        roomData: { creatorId: 1 },
        user: { accountId: 1 },
        isHost: true,
        allowStudentShare: true,
      })
      useEffect(() => {
        hookRef.current = state
      })
      return null
    }

    await act(async () => {
      root.render(React.createElement(Harness))
    })

    const onCaptureReady = vi.fn(() => {
      order.push("onCaptureReady")
    })

    let started
    await act(async () => {
      started = await hookRef.current.toggleScreenShare({ onCaptureReady })
    })

    expect(started).toBe(true)
    expect(mocks.setScreenShareEnabled).not.toHaveBeenCalled()
    expect(onCaptureReady).toHaveBeenCalledTimes(1)
    expect(order).toEqual([
      "createScreenTracks",
      "onCaptureReady",
      "publish:video",
      "publish:audio",
    ])
  })

  it("stops local screen tracks and rethrows when publishTrack rejects", async () => {
    const videoTrack = { kind: "video", stop: vi.fn() }
    const audioTrack = { kind: "audio", stop: vi.fn() }
    mocks.createScreenTracks = vi.fn(async () => [videoTrack, audioTrack])
    mocks.publishTrack = vi.fn(async () => {
      throw new Error("publish failed")
    })

    const hookRef = { current: null }
    function Harness() {
      const state = useScreenShare({
        roomData: { creatorId: 1 },
        user: { accountId: 1 },
        isHost: true,
        allowStudentShare: true,
      })
      useEffect(() => {
        hookRef.current = state
      })
      return null
    }

    await act(async () => {
      root.render(React.createElement(Harness))
    })

    await act(async () => {
      await expect(
        hookRef.current.confirmTakeoverScreenShare({
          onCaptureReady: vi.fn(),
        }),
      ).rejects.toThrow("publish failed")
    })

    expect(videoTrack.stop).toHaveBeenCalledTimes(1)
    expect(audioTrack.stop).toHaveBeenCalledTimes(1)
  })
})

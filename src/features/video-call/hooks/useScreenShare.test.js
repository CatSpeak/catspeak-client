// @vitest-environment happy-dom
import React, { act, useEffect } from "react"
import { createRoot } from "react-dom/client"
import { VideoPreset } from "livekit-client"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

globalThis.IS_REACT_ACT_ENVIRONMENT = true

const mocks = vi.hoisted(() => ({
  setScreenShareEnabled: vi.fn(async () => {}),
}))

vi.mock("@livekit/components-react", () => ({
  useRoomContext: () => ({
    localParticipant: {
      setScreenShareEnabled: mocks.setScreenShareEnabled,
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
    container = document.createElement("div")
    document.body.appendChild(container)
    root = createRoot(container)
  })

  afterEach(() => {
    act(() => root.unmount())
    container.remove()
  })

  it("passes videoCodec: 'vp8', backupCodec: false, and 540p lower simulcast layer when starting screen share", async () => {
    const hookRef = { current: null }

    function Harness({ screenShareVideoMode = false }) {
      const state = useScreenShare({
        roomData: { creatorId: 1 },
        user: { accountId: 1 },
        isHost: true,
        allowStudentShare: true,
        screenShareVideoMode,
      })
      useEffect(() => {
        hookRef.current = state
      })
      return null
    }

    await act(async () => {
      root.render(React.createElement(Harness, { screenShareVideoMode: false }))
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
      resolution: { width: 1920, height: 1080, frameRate: 8 },
      contentHint: "detail",
    })
    expect(publishOptions.videoCodec).toBe("vp8")
    expect(publishOptions.backupCodec).toBe(false)
    expect(publishOptions.screenShareEncoding).toEqual({
      maxBitrate: 900_000,
      maxFramerate: 8,
    })
    expect(publishOptions.screenShareSimulcastLayers).toHaveLength(1)
    expect(publishOptions.screenShareSimulcastLayers[0]).toBeInstanceOf(
      VideoPreset,
    )
    expect(publishOptions.screenShareSimulcastLayers[0]).toMatchObject({
      width: 960,
      height: 540,
      encoding: { maxBitrate: 300_000, maxFramerate: 5 },
    })

    mocks.setScreenShareEnabled.mockClear()

    await act(async () => {
      root.render(React.createElement(Harness, { screenShareVideoMode: true }))
    })

    await act(async () => {
      await hookRef.current.toggleScreenShare()
    })

    const [, videoCapture, videoPublish] =
      mocks.setScreenShareEnabled.mock.calls[0]
    expect(videoCapture).toEqual({
      audio: true,
      resolution: { width: 1920, height: 1080, frameRate: 15 },
      contentHint: "motion",
    })
    expect(videoPublish.videoCodec).toBe("vp8")
    expect(videoPublish.backupCodec).toBe(false)
    expect(videoPublish.screenShareEncoding).toEqual({
      maxBitrate: 1_500_000,
      maxFramerate: 15,
    })
    expect(videoPublish.screenShareSimulcastLayers[0]).toMatchObject({
      width: 960,
      height: 540,
      encoding: { maxBitrate: 450_000, maxFramerate: 8 },
    })
  })
})

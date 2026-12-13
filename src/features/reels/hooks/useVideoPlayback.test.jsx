// @vitest-environment happy-dom
import React, { act } from "react"
import { createRoot } from "react-dom/client"
import { describe, expect, it, vi } from "vitest"
import { useVideoPlayback } from "./useVideoPlayback"

function TestReelSlide({ reel, isActive = true }) {
  const { videoRef } = useVideoPlayback({
    reel,
    isActive,
    sharedMuted: false,
    setSharedMuted: vi.fn(),
    sharedVolume: 1,
    setSharedVolume: vi.fn(),
    hasUserInteracted: { current: true },
  })

  return <video ref={videoRef} src={reel.videoUrl} loop playsInline />
}

describe("useVideoPlayback unmount audio teardown", () => {
  it("immediately mutes, pauses, and releases video src + decoder when exiting an active Reel", async () => {
    globalThis.IS_REACT_ACT_ENVIRONMENT = true
    const container = document.createElement("div")
    document.body.appendChild(container)
    const root = createRoot(container)

    const playSpy = vi
      .spyOn(HTMLMediaElement.prototype, "play")
      .mockImplementation(() => Promise.resolve())
    const pauseSpy = vi
      .spyOn(HTMLMediaElement.prototype, "pause")
      .mockImplementation(() => {})
    const loadSpy = vi
      .spyOn(HTMLMediaElement.prototype, "load")
      .mockImplementation(() => {})

    act(() => {
      root.render(
        <TestReelSlide
          reel={{ id: "100", videoUrl: "https://cdn.example.com/reel100.mp4" }}
          isActive={true}
        />,
      )
    })

    const videoEl = container.querySelector("video")
    expect(videoEl).not.toBeNull()
    expect(playSpy).toHaveBeenCalledTimes(1)
    expect(videoEl.muted).toBe(false)

    pauseSpy.mockClear()
    loadSpy.mockClear()

    // Simulate user exiting the Reel page (component unmounts while isActive === true)
    await act(async () => {
      root.unmount()
      await Promise.resolve()
    })

    expect(pauseSpy).toHaveBeenCalled()
    expect(videoEl.muted).toBe(true)
    expect(videoEl.volume).toBe(0)
    expect(videoEl.getAttribute("src")).toBeNull()
    expect(loadSpy).toHaveBeenCalled()

    playSpy.mockRestore()
    pauseSpy.mockRestore()
    loadSpy.mockRestore()
    container.remove()
  })

  it("keeps video src intact and plays properly inside React.StrictMode, then fully unloads on real exit", async () => {
    globalThis.IS_REACT_ACT_ENVIRONMENT = true
    const container = document.createElement("div")
    document.body.appendChild(container)
    const root = createRoot(container)

    const playSpy = vi
      .spyOn(HTMLMediaElement.prototype, "play")
      .mockImplementation(() => Promise.resolve())
    const pauseSpy = vi
      .spyOn(HTMLMediaElement.prototype, "pause")
      .mockImplementation(() => {})
    const loadSpy = vi
      .spyOn(HTMLMediaElement.prototype, "load")
      .mockImplementation(() => {})

    await act(async () => {
      root.render(
        <React.StrictMode>
          <TestReelSlide
            reel={{ id: "102", videoUrl: "https://cdn.example.com/reel102.mp4" }}
            isActive={true}
          />
        </React.StrictMode>,
      )
      await Promise.resolve()
    })

    const videoEl = container.querySelector("video")
    expect(videoEl.getAttribute("src")).toBe("https://cdn.example.com/reel102.mp4")
    expect(loadSpy).not.toHaveBeenCalled()
    expect(playSpy).toHaveBeenCalled()

    await act(async () => {
      root.unmount()
      await Promise.resolve()
    })

    expect(videoEl.muted).toBe(true)
    expect(videoEl.getAttribute("src")).toBeNull()
    expect(loadSpy).toHaveBeenCalledTimes(1)

    playSpy.mockRestore()
    pauseSpy.mockRestore()
    loadSpy.mockRestore()
    container.remove()
  })

  it("pauses and mutes immediately if an async play() promise resolves after user already exited", async () => {
    globalThis.IS_REACT_ACT_ENVIRONMENT = true
    const container = document.createElement("div")
    document.body.appendChild(container)
    const root = createRoot(container)

    let resolvePendingPlay
    const playSpy = vi
      .spyOn(HTMLMediaElement.prototype, "play")
      .mockImplementation(
        () =>
          new Promise((resolve) => {
            resolvePendingPlay = resolve
          }),
      )
    const pauseSpy = vi
      .spyOn(HTMLMediaElement.prototype, "pause")
      .mockImplementation(() => {})
    const loadSpy = vi
      .spyOn(HTMLMediaElement.prototype, "load")
      .mockImplementation(() => {})

    act(() => {
      root.render(
        <TestReelSlide
          reel={{ id: "101", videoUrl: "https://cdn.example.com/reel101.mp4" }}
          isActive={true}
        />,
      )
    })

    const videoEl = container.querySelector("video")
    // User exits before play() promise even resolved
    act(() => {
      root.unmount()
    })
    pauseSpy.mockClear()

    // Late play() resolution must immediately re-pause and mute the detached element
    await act(async () => {
      resolvePendingPlay()
    })

    expect(pauseSpy).toHaveBeenCalled()
    expect(videoEl.muted).toBe(true)

    playSpy.mockRestore()
    pauseSpy.mockRestore()
    loadSpy.mockRestore()
    container.remove()
  })
})

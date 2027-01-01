// @vitest-environment happy-dom
import React, { act, useEffect } from "react"
import { createRoot } from "react-dom/client"
import { Track } from "livekit-client"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

const harness = vi.hoisted(() => ({
  room: null,
  isCameraEnabled: true,
  activeBackgroundUrl: null,
  processorInstances: [],
}))

vi.mock("@livekit/track-processors", () => {
  class ProcessorWrapper {
    static isSupported = true
    constructor(transformer, name) {
      this.transformer = transformer
      this.name = name
      this.destroyed = false
      this.updateTransformerOptions = vi.fn(async () => {})
      harness.processorInstances.push(this)
    }
    async destroy() {
      this.destroyed = true
    }
  }
  return { ProcessorWrapper }
})

vi.mock("@livekit/components-react", () => ({
  useRoomContext: () => harness.room,
  useLocalParticipant: () => ({ isCameraEnabled: harness.isCameraEnabled }),
}))

vi.mock("@/shared/context/LanguageContext", () => ({
  useLanguage: () => ({ t: {} }),
}))

vi.mock("@/store/api/userApi", () => ({
  useGetCurrentBackgroundQuery: () => ({
    data: { activeBackgroundUrl: harness.activeBackgroundUrl },
  }),
  useSetActiveBackgroundMutation: () => [
    vi.fn(async () => ({ unwrap: async () => {} })),
  ],
}))

vi.mock("./CombinedVideoTransformer", () => ({
  CombinedVideoTransformer: class {},
  DEFAULT_BEAUTY_OPTIONS: {
    smoothing: 0,
    brightness: 0,
    warmth: 0,
    colorFilter: 0,
    faceSlim: 0,
    eyeEnlarge: 0,
    eyeBrighten: 0,
    teethWhiten: 0,
  },
  DEFAULT_BG_OPTIONS: {
    backgroundDisabled: true,
    imagePath: undefined,
    blurRadius: undefined,
  },
}))

import { useCombinedProcessor } from "./useCombinedProcessor"

describe("useCombinedProcessor", () => {
  let container
  let root
  let track
  let hookProps
  let hookApiRef

  const flushMicrotasks = async () => {
    for (let i = 0; i < 20; i += 1) await Promise.resolve()
  }

  function Harness() {
    const api = useCombinedProcessor(hookProps)
    useEffect(() => {
      hookApiRef.current = api
    }, [api])
    return null
  }

  const renderHook = async (props) => {
    hookProps = props
    await act(async () => {
      root.render(React.createElement(Harness))
    })
    await act(async () => {
      await flushMicrotasks()
    })
    return hookApiRef.current
  }

  const rerenderHook = async (props) => {
    hookProps = props
    await act(async () => {
      root.render(React.createElement(Harness))
    })
    await act(async () => {
      await flushMicrotasks()
    })
    return hookApiRef.current
  }

  beforeEach(() => {
    globalThis.IS_REACT_ACT_ENVIRONMENT = true
    localStorage.clear()
    harness.processorInstances = []
    harness.isCameraEnabled = true
    harness.activeBackgroundUrl = null

    track = {
      sid: "cam-1",
      isMuted: false,
      mediaStreamTrack: { id: "media-1", readyState: "live" },
      _mediaStreamTrack: { id: "media-1", readyState: "live" },
      setProcessor: vi.fn(async (processor) => {
        track.processor = processor
      }),
      stopProcessor: vi.fn(async () => {
        track.processor = null
      }),
    }
    const pub = { track }
    const participant = {
      getTrackPublication: (source) =>
        source === Track.Source.Camera ? pub : null,
      on: vi.fn(),
      off: vi.fn(),
    }
    harness.room = { localParticipant: participant }

    hookProps = null
    hookApiRef = { current: null }
    container = document.createElement("div")
    document.body.appendChild(container)
    root = createRoot(container)
  })

  afterEach(async () => {
    await act(async () => {
      root.unmount()
    })
    container.remove()
    localStorage.clear()
  })

  it("reports no active effects and never attaches a processor when enabled is false", async () => {
    localStorage.setItem(
      "catspeak:beautyOptions",
      JSON.stringify({ smoothing: 60 }),
    )
    harness.activeBackgroundUrl = "https://cdn.example.com/bg.png"

    const api = await renderHook({ enabled: false })

    expect(api.hasVideoEffects).toBe(false)
    expect(api.hasVirtualBg).toBe(false)
    expect(harness.processorInstances).toHaveLength(0)
    expect(track.setProcessor).not.toHaveBeenCalled()
    expect(track.processor).toBeUndefined()
  })

  it("cleans up an active processor when enabled flips true -> false without mutating stored beauty options", async () => {
    const stored = JSON.stringify({ smoothing: 60, brightness: 20 })
    localStorage.setItem("catspeak:beautyOptions", stored)
    harness.activeBackgroundUrl = "https://cdn.example.com/bg.png"

    await renderHook({ enabled: true })

    expect(hookApiRef.current.hasVideoEffects).toBe(true)
    expect(hookApiRef.current.hasVirtualBg).toBe(true)
    expect(harness.processorInstances).toHaveLength(1)
    const processor = harness.processorInstances[0]
    expect(track.setProcessor).toHaveBeenCalledWith(processor)
    expect(track.processor).toBe(processor)

    await rerenderHook({ enabled: false })

    expect(track.stopProcessor).toHaveBeenCalled()
    expect(processor.destroyed).toBe(true)
    expect(track.processor).toBeNull()
    expect(hookApiRef.current.hasVideoEffects).toBe(false)
    expect(hookApiRef.current.hasVirtualBg).toBe(false)
    expect(localStorage.getItem("catspeak:beautyOptions")).toBe(stored)
  })
})

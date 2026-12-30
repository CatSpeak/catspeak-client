// @vitest-environment happy-dom
import React, { useEffect } from "react"
import { createRoot } from "react-dom/client"
import { act } from "react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

const store = vi.hoisted(() => ({
  inCall: false,
  token: null,
  callInfo: { sessionId: "s1", user: { accountId: 7 } },
  publish: true,
  lastLiveKitProps: null,
  fakeRoom: null,
}))

vi.mock("react-redux", () => ({
  useSelector: (selector) =>
    selector({
      videoCall: {
        isInCall: store.inCall,
        livekitToken: store.token,
        livekitServerUrl: "ws://livekit.test",
        callInfo: store.callInfo,
      },
      auth: { user: { accountId: 7 } },
    }),
  useDispatch: () => () => {},
}))

vi.mock("@livekit/components-react", async (importOriginal) => {
  const actual = await importOriginal()
  const ReactMod = await import("react")
  return {
    ...actual,
    LiveKitRoom: ({ children, ...props }) => {
      store.lastLiveKitProps = props
      if (store.fakeRoom) {
        return ReactMod.createElement(
          actual.RoomContext.Provider,
          { value: store.fakeRoom },
          ReactMod.createElement("div", { "data-testid": "livekit-room" }, children),
        )
      }
      return ReactMod.createElement("div", { "data-testid": "livekit-room" }, children)
    },
  }
})

vi.mock("@/features/video-call/hooks/useVideoCallAuthHeartbeat", () => ({
  useVideoCallAuthHeartbeat: () => {},
}))

vi.mock("@/features/video-call/services/callBroadcastChannel", () => ({
  subscribeToCallBroadcast: () => () => {},
  broadcastCallEvent: () => {},
  BROADCAST_EVENT_TYPES: {
    PING_ACTIVE_CALL: "ping",
    PONG_ACTIVE_CALL: "pong",
    REQUEST_LEAVE_CALL: "leave",
  },
}))

vi.mock("@/features/video-call/utils/userPreferences", () => ({
  getUserPref: (_accountId, _key, options) => options?.defaultValue ?? null,
  setUserPref: () => {},
}))

vi.mock("./GlobalCallContent", async () => {
  const ReactModule = await import("react")
  const MockGlobalCallContent = ({ onSync, onClear, panelState }) => {
    const publishEnabled = store.publish
    const value = ReactModule.useMemo(
      () => ({
        isInCall: true,
        user: { accountId: 7 },
        room: { id: 1 },
        sessionId: "s1",
        isCallReady: false,
        panelState,
      }),
      [panelState],
    )

    ReactModule.useLayoutEffect(() => {
      if (!publishEnabled) return
      onSync?.({ name: "lk-room" }, value)
    }, [onSync, value, publishEnabled])
    ReactModule.useEffect(() => () => onClear?.(), [onClear])

    return ReactModule.createElement(
      "div",
      {
        "data-testid": "call-content",
        "data-panel": panelState?.activeSidePanel ?? "",
      },
      ReactModule.createElement(
        "button",
        {
          type: "button",
          "data-testid": "toggle-panel",
          onClick: () =>
            panelState?.setShowChat?.(
              panelState.activeSidePanel !== "chat",
            ),
        },
        "toggle-panel",
      ),
      "call-content",
    )
  }
  return { default: MockGlobalCallContent }
})

import { GlobalVideoCallProvider, useGlobalVideoCall } from "./GlobalVideoCallProvider"
import { useMaybeRoomContext } from "@livekit/components-react"

const mounts = { count: 0 }
const unmounts = { count: 0 }

const Child = () => {
  const { isCallReady, user } = useGlobalVideoCall()
  const lkRoom = useMaybeRoomContext()
  useEffect(() => {
    mounts.count += 1
    return () => {
      unmounts.count += 1
    }
  }, [])
  return (
    <div
      data-testid="child"
      data-ready={String(isCallReady)}
      data-user={user?.accountId ?? ""}
      data-room={lkRoom?.name ?? ""}
    >
      app-child
    </div>
  )
}

describe("ISS-79: GlobalVideoCallProvider keeps the app tree mounted", () => {
  let container
  let root

  beforeEach(() => {
    store.inCall = false
    store.token = null
    store.publish = true
    store.lastLiveKitProps = null
    store.fakeRoom = null
    store.callInfo = { sessionId: "s1", user: { accountId: 7 } }
    mounts.count = 0
    unmounts.count = 0
    container = document.createElement("div")
    document.body.appendChild(container)
    root = createRoot(container)
  })

  afterEach(() => {
    act(() => root.unmount())
    container.remove()
  })

  it("mounts children once while isInCall cycles false -> true -> false", async () => {
    await act(async () => {
      root.render(
        <GlobalVideoCallProvider>
          <Child />
        </GlobalVideoCallProvider>,
      )
    })

    const childNode = container.querySelector('[data-testid="child"]')
    expect(childNode).toBeTruthy()
    expect(mounts.count).toBe(1)

    store.inCall = true
    store.token = "livekit-token"

    await act(async () => {
      root.render(
        <GlobalVideoCallProvider>
          <Child />
        </GlobalVideoCallProvider>,
      )
    })

    expect(container.querySelector('[data-testid="livekit-room"]')).toBeTruthy()
    expect(container.querySelector('[data-testid="call-content"]')).toBeTruthy()
    expect(container.querySelector('[data-testid="child"]')).toBe(childNode)
    expect(mounts.count).toBe(1)
    expect(unmounts.count).toBe(0)
    expect(childNode.getAttribute("data-ready")).toBe("true")
    expect(childNode.getAttribute("data-user")).toBe("7")

    store.inCall = false
    store.token = null

    await act(async () => {
      root.render(
        <GlobalVideoCallProvider>
          <Child />
        </GlobalVideoCallProvider>,
      )
    })

    expect(container.querySelector('[data-testid="livekit-room"]')).toBeNull()
    expect(container.querySelector('[data-testid="child"]')).toBe(childNode)
    expect(mounts.count).toBe(1)
    expect(unmounts.count).toBe(0)
    expect(childNode.getAttribute("data-ready")).toBe("false")
  })

  it("Vòng 3 (#185): real useSidePanelState toggles converge without a sync loop", async () => {
    store.inCall = true
    store.token = "livekit-token"

    const renderTree = () =>
      root.render(
        <GlobalVideoCallProvider>
          <Child />
        </GlobalVideoCallProvider>,
      )

    await act(async () => {
      renderTree()
    })

    const childNode = container.querySelector('[data-testid="child"]')
    expect(childNode.getAttribute("data-ready")).toBe("true")
    expect(childNode.getAttribute("data-room")).toBe("lk-room")

    const clickToggle = async () => {
      await act(async () => {
        container
          .querySelector('[data-testid="toggle-panel"]')
          .dispatchEvent(new MouseEvent("click", { bubbles: true }))
      })
    }

    await clickToggle()
    expect(
      container.querySelector('[data-testid="call-content"]').getAttribute(
        "data-panel",
      ),
    ).toBe("chat")

    await clickToggle()
    expect(
      container.querySelector('[data-testid="call-content"]').getAttribute(
        "data-panel",
      ),
    ).toBe("")

    await clickToggle()
    expect(
      container.querySelector('[data-testid="call-content"]').getAttribute(
        "data-panel",
      ),
    ).toBe("chat")

    expect(container.querySelector('[data-testid="child"]')).toBe(childNode)
    expect(mounts.count).toBe(1)
    expect(unmounts.count).toBe(0)
  })

  it("Vòng 3: RoomContext is undefined until the current session syncs", async () => {
    store.inCall = true
    store.token = "livekit-token"
    store.publish = false

    const renderTree = () =>
      root.render(
        <GlobalVideoCallProvider>
          <Child />
        </GlobalVideoCallProvider>,
      )

    await act(async () => {
      renderTree()
    })

    const childNode = container.querySelector('[data-testid="child"]')
    expect(childNode.getAttribute("data-ready")).toBe("false")
    expect(childNode.getAttribute("data-room")).toBe("")

    store.publish = true

    await act(async () => {
      renderTree()
    })

    expect(container.querySelector('[data-testid="child"]')).toBe(childNode)
    expect(childNode.getAttribute("data-ready")).toBe("true")
    expect(childNode.getAttribute("data-room")).toBe("lk-room")
    expect(mounts.count).toBe(1)
    expect(unmounts.count).toBe(0)
  })
})

describe("ADR-0022: GlobalVideoCallProvider roomOptions & staggered camera join", () => {
  let container
  let root
  let origUserAgent

  const createFakeRoom = () => {
    const listeners = new Map()
    return {
      state: "connecting",
      localParticipant: {
        isCameraEnabled: false,
        setCameraEnabled: vi.fn(async () => {}),
        on: vi.fn(),
        off: vi.fn(),
      },
      on(evt, fn) {
        if (!listeners.has(evt)) listeners.set(evt, new Set())
        listeners.get(evt).add(fn)
      },
      off(evt, fn) {
        listeners.get(evt)?.delete(fn)
      },
      emit(evt, ...args) {
        for (const fn of Array.from(listeners.get(evt) || [])) {
          fn(...args)
        }
      },
    }
  }

  beforeEach(() => {
    globalThis.IS_REACT_ACT_ENVIRONMENT = true
    origUserAgent = Object.getOwnPropertyDescriptor(navigator, "userAgent")
    store.inCall = true
    store.token = "livekit-token"
    store.publish = false
    store.lastLiveKitProps = null
    store.fakeRoom = null
    store.callInfo = {
      sessionId: "s-adr22",
      user: { accountId: 7 },
      egressProfile: "standard",
      highQuality: false,
      initMicOn: true,
      initCamOn: true,
    }
    container = document.createElement("div")
    document.body.appendChild(container)
    root = createRoot(container)
  })

  afterEach(() => {
    vi.useRealTimers()
    if (origUserAgent) {
      Object.defineProperty(navigator, "userAgent", origUserAgent)
    }
    act(() => root.unmount())
    container.remove()
  })

  it("configures AudioPresets.speech with dtx/red and mobile 2-layer / VP9 SVC roomOptions", async () => {
    const { AudioPresets } = await import("livekit-client")
    Object.defineProperty(navigator, "userAgent", {
      configurable: true,
      get: () => "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X)",
    })
    store.callInfo = {
      ...store.callInfo,
      mediaFlags: { cameraCodec: "vp9" },
    }

    await act(async () => {
      root.render(
        <GlobalVideoCallProvider>
          <Child />
        </GlobalVideoCallProvider>,
      )
    })

    const opts = store.lastLiveKitProps.options
    expect(opts.publishDefaults.audioPreset).toEqual({
      ...AudioPresets.speech,
      maxBitrate: 20_000,
    })
    expect(opts.publishDefaults.dtx).toBe(true)
    expect(opts.publishDefaults.red).toBe(true)
    expect(opts.publishDefaults.simulcast).toBe(true)
    expect(opts.publishDefaults.scalabilityMode).toBe("L2T2_KEY")
    expect(opts.publishDefaults.videoSimulcastLayers).toHaveLength(2)
    expect(opts.publishDefaults.videoSimulcastLayers[0]).toMatchObject({
      width: 320,
      height: 180,
      encoding: { maxBitrate: 140_000, maxFramerate: 15 },
    })
    expect(opts.publishDefaults.videoSimulcastLayers[1]).toMatchObject({
      width: 640,
      height: 360,
      encoding: { maxBitrate: 450_000, maxFramerate: 20 },
    })
    expect(opts.publishDefaults.screenShareSimulcastLayers).toHaveLength(1)
    expect(opts.publishDefaults.screenShareSimulcastLayers[0]).toMatchObject({
      width: 960,
      height: 540,
    })
  })

  it("connects with video={false} first and enables camera 500ms after Connected, cancelling on Disconnected", async () => {
    vi.useFakeTimers()
    const { RoomEvent } = await import("livekit-client")
    const fakeRoom = createFakeRoom()
    store.fakeRoom = fakeRoom

    await act(async () => {
      root.render(
        <GlobalVideoCallProvider>
          <Child />
        </GlobalVideoCallProvider>,
      )
    })

    expect(store.lastLiveKitProps.audio).toBe(true)
    expect(store.lastLiveKitProps.video).toBe(false)

    // Connected fires -> camera stays off for 500ms
    await act(async () => {
      fakeRoom.state = "connected"
      fakeRoom.emit(RoomEvent.Connected)
      vi.advanceTimersByTime(499)
    })
    expect(fakeRoom.localParticipant.setCameraEnabled).not.toHaveBeenCalled()

    // At 500ms -> enables camera
    await act(async () => {
      vi.advanceTimersByTime(1)
    })
    expect(fakeRoom.localParticipant.setCameraEnabled).toHaveBeenCalledWith(true)

    // Verify Disconnected cancels pending staggered camera timer
    const fakeRoom2 = createFakeRoom()
    store.fakeRoom = fakeRoom2
    store.callInfo = { ...store.callInfo, sessionId: "s-cancel" }
    await act(async () => {
      root.render(
        <GlobalVideoCallProvider>
          <Child />
        </GlobalVideoCallProvider>,
      )
    })

    await act(async () => {
      fakeRoom2.state = "connected"
      fakeRoom2.emit(RoomEvent.Connected)
      vi.advanceTimersByTime(200)
      fakeRoom2.emit(RoomEvent.Disconnected)
      vi.advanceTimersByTime(500)
    })
    expect(fakeRoom2.localParticipant.setCameraEnabled).not.toHaveBeenCalled()
  })

  it("passes subscriberAllowPause=true by default and false when mediaFlags disables it", async () => {
    const render = async () => {
      await act(async () => {
        root.render(
          <GlobalVideoCallProvider>
            <Child />
          </GlobalVideoCallProvider>,
        )
      })
    }

    await render()
    expect(store.lastLiveKitProps.connectOptions).toEqual({
      subscriberAllowPause: true,
    })

    store.callInfo = {
      ...store.callInfo,
      mediaFlags: { subscriberAllowPause: false },
    }
    await render()
    expect(store.lastLiveKitProps.connectOptions).toEqual({
      subscriberAllowPause: false,
    })

    store.callInfo = {
      ...store.callInfo,
      mediaFlags: { subscriber_allow_pause: true },
    }
    await render()
    expect(store.lastLiveKitProps.connectOptions).toEqual({
      subscriberAllowPause: true,
    })
  })

  it("maps mediaFlags.cameraCodec h264/vp8/vp9 to roomOptions.publishDefaults.videoCodec", async () => {
    const render = async () => {
      await act(async () => {
        root.render(
          <GlobalVideoCallProvider>
            <Child />
          </GlobalVideoCallProvider>,
        )
      })
    }

    for (const codec of ["h264", "vp8", "vp9"]) {
      store.callInfo = {
        ...store.callInfo,
        mediaFlags: { cameraCodec: codec },
      }
      await render()
      expect(store.lastLiveKitProps.options.publishDefaults.videoCodec).toBe(
        codec,
      )
    }
  })
})

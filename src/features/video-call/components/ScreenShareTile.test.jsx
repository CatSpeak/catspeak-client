// @vitest-environment happy-dom
import React, { act } from "react"
import { createRoot } from "react-dom/client"
import { ParticipantEvent, RoomEvent } from "livekit-client"
import { afterEach, describe, expect, it, vi } from "vitest"

globalThis.IS_REACT_ACT_ENVIRONMENT = true

const harness = vi.hoisted(() => ({
  annotationArgs: null,
  room: { creatorId: 7, roomType: "Class" },
  user: null,
  isHost: true,
  apiRoomId: 42,
  id: 42,
  lkRoom: {},
  screenShareVideoMode: false,
  setScreenShareVideoMode: vi.fn(),
  micOn: false,
  cameraOn: false,
  isTogglingMic: false,
  isTogglingCam: false,
  isVoiceRestricted: false,
  handleToggleMic: vi.fn(),
  handleToggleCam: vi.fn(),
  handleToggleScreenShare: vi.fn(),
  annotationItems: [],
  coHostData: null,
  roomStateData: null,
  toastError: vi.fn(),
  coHostArgs: [],
  roomStateArgs: [],
  canvasRenderCount: 0,
}))

vi.mock("react-hot-toast", () => ({
  default: { error: (...args) => harness.toastError(...args) },
  toast: { error: (...args) => harness.toastError(...args) },
}))

vi.mock("@/features/video-call/context/GlobalVideoCallProvider", () => ({
  useGlobalVideoCall: () => ({
    room: harness.room,
    lkRoom: harness.lkRoom,
    user: harness.user,
    isHost: harness.isHost,
    isPiP: false,
    apiRoomId: harness.apiRoomId,
    id: harness.id,
    screenShareSelection: null,
    screenShareVideoMode: harness.screenShareVideoMode,
    setScreenShareVideoMode: harness.setScreenShareVideoMode,
    micOn: harness.micOn,
    cameraOn: harness.cameraOn,
    isTogglingMic: harness.isTogglingMic,
    isTogglingCam: harness.isTogglingCam,
    isVoiceRestricted: harness.isVoiceRestricted,
    handleToggleMic: harness.handleToggleMic,
    handleToggleCam: harness.handleToggleCam,
    handleToggleScreenShare: harness.handleToggleScreenShare,
  }),
}))

vi.mock("@/features/video-call/hooks/useScreenAnnotation", () => ({
  useScreenAnnotation: (args) => {
    harness.annotationArgs = args
    return {
      items: harness.annotationItems,
      liveStrokes: [],
      draftShape: null,
      lasers: [],
      presenterLocked: false,
      canAnnotate: false,
      canModerateAnnotation: false,
      canTogglePresenterLock: false,
      beginStroke: vi.fn(),
      extendStroke: vi.fn(),
      endStroke: vi.fn(),
      beginShape: vi.fn(),
      extendShape: vi.fn(),
      endShape: vi.fn(),
      commitText: vi.fn(),
      sendLaserMove: vi.fn(),
      eraseAt: vi.fn(),
      undo: vi.fn(),
      redo: vi.fn(),
      setPresenterLock: vi.fn(),
      clearScope: vi.fn(),
    }
  },
}))

vi.mock("@/features/video-call/hooks/useDesktopOverlay", () => ({
  useDesktopOverlay: () => ({
    active: false,
    error: null,
    suppressed: false,
    reopen: vi.fn(),
    mode: "mouse",
  }),
}))

vi.mock("@/store/api/roomsApi", () => ({
  useGetRoomCoHostQuery: (arg, opts) => {
    harness.coHostArgs.push({ arg, opts })
    return { data: harness.coHostData }
  },
  useGetRoomStateQuery: (arg, opts) => {
    harness.roomStateArgs.push({ arg, opts })
    return { data: harness.roomStateData }
  },
}))

vi.mock("@/shared/context/LanguageContext", () => ({
  useLanguage: () => ({
    t: {
      rooms: {
        videoCall: {
          screenShareLabel: "{{name}}'s screen",
          screenShareLabelYou: "{{name}}'s screen (You)",
          annotation: {},
          controls: {
            micOn: "Turn microphone on",
            micOff: "Turn microphone off",
            camOn: "Turn camera on",
            camOff: "Turn camera off",
          },
          participantList: {
            selfUnmuteBlocked: "Host disabled self-unmute.",
            selfCameraBlocked: "Host disabled self-camera.",
            voiceRestrictedBlocked: "You are voice-restricted.",
          },
          screenShareMode: {
            slidesLabel: "Slides (8 fps)",
            videoLabel: "Video (15 fps)",
            slidesTooltip: "Slides mode (8 fps crisp text)",
            videoTooltip: "Video mode (15 fps smooth motion)",
          },
          screenShare: {
            monitorFullscreenHint: "Monitor fullscreen hint",
          },
          network: {
            presenterWeak: "{{name}}'s connection is weak",
            participantDegraded: "{{name}}: {{status}}",
            statusPoor: "Weak connection",
            statusLost: "Connection lost",
          },
        },
      },
    },
  }),
}))

vi.mock("./annotation/AnnotationCanvas", () => ({
  default: () => {
    harness.canvasRenderCount += 1
    return null
  },
}))
vi.mock("./annotation/AnnotationToolbar", () => ({ default: () => null }))

import ScreenShareTile from "./ScreenShareTile"

const trackRef = {
  participant: {
    isLocal: true,
    identity: "7",
    metadata: "{}",
    audioTrackPublications: [],
  },
  publication: { trackSid: "TR_screen_1", track: null },
  isMockScreen: false,
}

const remoteTrackRef = {
  participant: {
    isLocal: false,
    identity: "remote-1",
    metadata: "{}",
    audioTrackPublications: [],
  },
  publication: { trackSid: "TR_screen_remote_1", track: null },
  isMockScreen: false,
}

const renderTile = async (
  overrideTrackRef = trackRef,
  { readOnly = false, onClick = undefined } = {},
) => {
  const container = document.createElement("div")
  document.body.appendChild(container)
  const root = createRoot(container)
  await act(async () => {
    root.render(
      <ScreenShareTile
        trackRef={overrideTrackRef}
        presenterDisplayName="Presenter"
        isLocal={overrideTrackRef.participant.isLocal}
        readOnly={readOnly}
        onClick={onClick}
      />,
    )
  })
  return { container, root }
}

let mounted = null

afterEach(async () => {
  if (mounted?.root) {
    await act(async () => mounted.root.unmount())
    mounted.container.remove()
  }
  mounted = null
  harness.annotationArgs = null
  harness.room = { creatorId: 7, roomType: "Class" }
  harness.user = null
  harness.isHost = true
  harness.apiRoomId = 42
  harness.id = 42
  harness.lkRoom = {}
  harness.screenShareVideoMode = false
  harness.setScreenShareVideoMode = vi.fn()
  harness.micOn = false
  harness.cameraOn = false
  harness.isTogglingMic = false
  harness.isTogglingCam = false
  harness.isVoiceRestricted = false
  harness.handleToggleMic = vi.fn()
  harness.handleToggleCam = vi.fn()
  harness.handleToggleScreenShare = vi.fn()
  harness.annotationItems = []
  harness.coHostData = null
  harness.roomStateData = null
  harness.toastError = vi.fn()
  harness.coHostArgs = []
  harness.roomStateArgs = []
  harness.canvasRenderCount = 0
})

describe("ScreenShareTile annotation identity & ADR-0022", () => {
  it("never exposes user.email as the annotation author name", async () => {
    harness.user = { accountId: 7, email: "secret@catspeak.com.vn" }

    mounted = await renderTile()

    expect(harness.annotationArgs.authorName).toBe("Guest")
    expect(harness.annotationArgs.authorName).not.toContain("@")
  })

  it("prefers the public profile name", async () => {
    harness.user = {
      accountId: 7,
      email: "secret@catspeak.com.vn",
      fullName: "Public Name",
    }

    mounted = await renderTile()

    expect(harness.annotationArgs.authorName).toBe("Public Name")
  })

  it("uses canonical numeric apiRoomId for queries and never leaks class-<id>", async () => {
    harness.apiRoomId = 42
    harness.id = "class-42"

    mounted = await renderTile()

    expect(harness.coHostArgs.at(-1)).toEqual({ arg: 42, opts: { skip: false } })
    expect(harness.roomStateArgs.at(-1)).toEqual({ arg: 42, opts: { skip: false } })

    await act(async () => mounted.root.unmount())
    mounted.container.remove()
    mounted = null

    harness.apiRoomId = null
    harness.id = "class-42"
    mounted = await renderTile()

    expect(harness.coHostArgs.at(-1)).toEqual({ arg: null, opts: { skip: true } })
    expect(harness.roomStateArgs.at(-1)).toEqual({ arg: null, opts: { skip: true } })
  })

  it("shows presenter weak-network badge via ParticipantEvent.ConnectionQualityChanged even after unknown", async () => {
    const presenterListeners = new Map()
    const presenter = {
      isLocal: false,
      identity: "remote-presenter",
      connectionQuality: "unknown",
      metadata: "{}",
      audioTrackPublications: [],
      on: vi.fn((evt, fn) => {
        if (!presenterListeners.has(evt)) presenterListeners.set(evt, new Set())
        presenterListeners.get(evt).add(fn)
      }),
      off: vi.fn((evt, fn) => {
        presenterListeners.get(evt)?.delete(fn)
      }),
    }
    harness.lkRoom = {
      localParticipant: { identity: "7", connectionQuality: "excellent" },
      remoteParticipants: new Map([["remote-presenter", presenter]]),
      on: vi.fn(),
      off: vi.fn(),
    }

    mounted = await renderTile({
      participant: presenter,
      publication: { trackSid: "TR_ss_remote", track: null },
    })

    expect(
      mounted.container.querySelector('[data-testid="presenter-weak-network-badge"]'),
    ).toBeNull()

    await act(async () => {
      presenter.connectionQuality = "poor"
      for (const fn of Array.from(
        presenterListeners.get(ParticipantEvent.ConnectionQualityChanged) || [],
      )) {
        fn("poor")
      }
    })

    const badge = mounted.container.querySelector(
      '[data-testid="presenter-weak-network-badge"]',
    )
    expect(badge).not.toBeNull()
    expect(badge.textContent).toContain("Presenter's connection is weak")

    await act(async () => {
      presenter.connectionQuality = "lost"
      for (const fn of Array.from(
        presenterListeners.get(ParticipantEvent.ConnectionQualityChanged) || [],
      )) {
        fn("lost")
      }
    })
    expect(
      mounted.container.querySelector('[data-testid="presenter-weak-network-badge"]'),
    ).not.toBeNull()
    // Keep RoomEvent imported cleanly
    expect(RoomEvent.ConnectionQualityChanged).toBeTruthy()
  })

  it("renders compact FPS mode toggle only for local presenter and toggles setScreenShareVideoMode", async () => {
    mounted = await renderTile({
      participant: {
        isLocal: false,
        identity: "remote-1",
        metadata: "{}",
        audioTrackPublications: [],
      },
      publication: { trackSid: "TR_ss_remote", track: null },
    })
    expect(
      mounted.container.querySelector('[data-testid="screen-share-video-mode-toggle"]'),
    ).toBeNull()

    await act(async () => mounted.root.unmount())
    mounted.container.remove()
    mounted = null

    mounted = await renderTile(trackRef)
    const toggle = mounted.container.querySelector(
      '[data-testid="screen-share-video-mode-toggle"]',
    )
    expect(toggle).not.toBeNull()
    expect(toggle.getAttribute("aria-pressed")).toBe("false")
    expect(toggle.textContent).toContain("Slides (8 fps)")

    await act(async () => {
      toggle.dispatchEvent(new MouseEvent("click", { bubbles: true }))
    })
    expect(harness.setScreenShareVideoMode).toHaveBeenCalledWith(true)
  })

  it("always renders local preview with fullscreen button and removes presenting bar and collapse toggle", async () => {
    const attach = vi.fn()
    const detach = vi.fn()
    const localWithTrack = {
      ...trackRef,
      publication: { trackSid: "TR_screen_1", track: { attach, detach } },
    }

    mounted = await renderTile(localWithTrack)

    expect(mounted.container.querySelector("video")).not.toBeNull()
    expect(attach).toHaveBeenCalledTimes(1)
    expect(mounted.container.querySelector('button[title="Fullscreen"]')).not.toBeNull()
    expect(mounted.container.querySelector('[data-testid="local-presenting-bar"]')).toBeNull()
    expect(mounted.container.querySelector('[data-testid="toggle-local-preview-collapse"]')).toBeNull()
    expect(mounted.container.querySelector('[data-testid="local-screen-share-collapsed"]')).toBeNull()
  })

  it("shows monitor fullscreen hint inside tile once per trackSid on local entire-screen share", async () => {
    const localMonitorTrack = {
      ...trackRef,
      publication: {
        trackSid: "TR_monitor_1",
        track: {
          attach: vi.fn(),
          detach: vi.fn(),
          mediaStreamTrack: { getSettings: () => ({ displaySurface: "monitor" }) },
        },
      },
    }

    mounted = await renderTile(localMonitorTrack)
    const fsBtn = mounted.container.querySelector('button[title="Fullscreen"]')
    expect(fsBtn).not.toBeNull()

    await act(async () => {
      fsBtn.dispatchEvent(new MouseEvent("click", { bubbles: true }))
    })
    expect(mounted.container.firstElementChild.className).toContain("fixed inset-0 z-50")
    const hint = mounted.container.querySelector(
      '[data-testid="local-monitor-fullscreen-hint"]',
    )
    expect(hint).not.toBeNull()
    expect(hint.textContent).toContain("Monitor fullscreen hint")

    const exitBtn = mounted.container.querySelector('button[title="Exit Fullscreen"]')
    expect(exitBtn).not.toBeNull()
    await act(async () => {
      exitBtn.dispatchEvent(new MouseEvent("click", { bubbles: true }))
    })
    expect(
      mounted.container.querySelector('[data-testid="local-monitor-fullscreen-hint"]'),
    ).toBeNull()

    await act(async () => {
      mounted.container
        .querySelector('button[title="Fullscreen"]')
        .dispatchEvent(new MouseEvent("click", { bubbles: true }))
    })
    expect(mounted.container.firstElementChild.className).toContain("fixed inset-0 z-50")
    expect(
      mounted.container.querySelector('[data-testid="local-monitor-fullscreen-hint"]'),
    ).toBeNull()
  })

  it("enters fullscreen on local window share without monitor hint and falls back when requestFullscreen no-ops", async () => {
    const localWindowTrack = {
      ...trackRef,
      publication: {
        trackSid: "TR_window_1",
        track: {
          attach: vi.fn(),
          detach: vi.fn(),
          mediaStreamTrack: { getSettings: () => ({ displaySurface: "window" }) },
        },
      },
    }

    mounted = await renderTile(localWindowTrack)
    const rootEl = mounted.container.firstElementChild
    rootEl.requestFullscreen = vi.fn().mockResolvedValue(undefined)

    const fsBtn = mounted.container.querySelector('button[title="Fullscreen"]')
    expect(fsBtn).not.toBeNull()

    await act(async () => {
      fsBtn.dispatchEvent(new MouseEvent("click", { bubbles: true }))
      await Promise.resolve()
    })
    expect(rootEl.requestFullscreen).toHaveBeenCalledTimes(1)
    expect(rootEl.className).toContain("fixed inset-0 z-50")
    expect(
      mounted.container.querySelector('[data-testid="local-monitor-fullscreen-hint"]'),
    ).toBeNull()
  })

  it("falls back to CSS fullscreen if requestFullscreen stays pending past 300ms", async () => {
    vi.useFakeTimers()
    try {
      mounted = await renderTile(trackRef)
      const rootEl = mounted.container.firstElementChild
      rootEl.requestFullscreen = vi.fn(() => new Promise(() => {}))

      const fsBtn = mounted.container.querySelector('button[title="Fullscreen"]')
      await act(async () => {
        fsBtn.dispatchEvent(new MouseEvent("click", { bubbles: true }))
      })
      expect(rootEl.requestFullscreen).toHaveBeenCalledTimes(1)
      expect(rootEl.className).not.toContain("fixed inset-0 z-50")

      await act(async () => {
        vi.advanceTimersByTime(300)
      })
      expect(rootEl.className).toContain("fixed inset-0 z-50")
    } finally {
      vi.useRealTimers()
    }
  })

  it("skips annotation for small read-only tiles and re-enables it at >= 320px", async () => {
    const originalResizeObserver = globalThis.ResizeObserver
    const observers = []
    globalThis.ResizeObserver = class ResizeObserverMock {
      constructor(callback) {
        this.callback = callback
        observers.push(this)
      }
      observe() {}
      disconnect() {}
    }

    try {
      mounted = await renderTile(remoteTrackRef, { readOnly: true })
      const observer = observers.at(-1)
      expect(observer).toBeTruthy()

      // Idle lazy-mount: no AnnotationCanvas even when tile >= 320px without items.
      harness.canvasRenderCount = 0
      await act(async () => {
        observer.callback([{ contentRect: { width: 640 } }])
      })
      expect(harness.annotationArgs.enabled).toBe(true)
      expect(harness.canvasRenderCount).toBe(0)

      // Once annotations exist, < 320px skips and >= 320px mounts AnnotationCanvas.
      harness.annotationItems = [
        { id: "s1", kind: "stroke", pts: [[0.1, 0.1], [0.2, 0.2]] },
      ]
      harness.canvasRenderCount = 0
      await act(async () => {
        observer.callback([{ contentRect: { width: 240 } }])
      })
      expect(harness.annotationArgs.enabled).toBe(false)
      expect(harness.canvasRenderCount).toBe(0)

      await act(async () => {
        observer.callback([{ contentRect: { width: 320 } }])
      })
      expect(harness.annotationArgs.enabled).toBe(true)
      expect(harness.canvasRenderCount).toBeGreaterThan(0)
    } finally {
      if (originalResizeObserver === undefined) {
        delete globalThis.ResizeObserver
      } else {
        globalThis.ResizeObserver = originalResizeObserver
      }
    }
  })
})

describe("ScreenShareTile fullscreen mic & camera controls", () => {
  it("hides media controls inline and shows them in CSS fallback and native fullscreen across all room types with stopPropagation", async () => {
    for (const roomType of ["Class", "Custom", "OneToOne", "Group"]) {
      harness.room = { creatorId: 7, roomType }
      harness.isHost = true
      const onTileClick = vi.fn()
      mounted = await renderTile(remoteTrackRef, { onClick: onTileClick })

      expect(
        mounted.container.querySelector('[data-testid="fullscreen-media-controls"]'),
      ).toBeNull()

      const fsBtn = mounted.container.querySelector(
        'button[title="Fullscreen"]',
      )
      expect(fsBtn).not.toBeNull()

      await act(async () => {
        fsBtn.dispatchEvent(new MouseEvent("click", { bubbles: true }))
      })

      expect(mounted.container.firstElementChild.className).toContain(
        "fixed inset-0 z-50",
      )
      const micBtn = mounted.container.querySelector(
        '[data-testid="fullscreen-mic-toggle"]',
      )
      const camBtn = mounted.container.querySelector(
        '[data-testid="fullscreen-cam-toggle"]',
      )
      expect(micBtn).not.toBeNull()
      expect(camBtn).not.toBeNull()
      expect(micBtn.className).toContain("min-h-[44px]")
      expect(micBtn.className).toContain("min-w-[44px]")
      expect(onTileClick).not.toHaveBeenCalled()

      await act(async () => {
        micBtn.dispatchEvent(new MouseEvent("click", { bubbles: true }))
        camBtn.dispatchEvent(new MouseEvent("click", { bubbles: true }))
      })
      expect(harness.handleToggleMic).toHaveBeenCalledTimes(1)
      expect(harness.handleToggleCam).toHaveBeenCalledTimes(1)
      expect(onTileClick).not.toHaveBeenCalled()

      await act(async () => mounted.root.unmount())
      mounted.container.remove()
      mounted = null
      harness.handleToggleMic.mockClear()
      harness.handleToggleCam.mockClear()
    }

    // Native Fullscreen API path
    mounted = await renderTile(remoteTrackRef)
    const rootEl = mounted.container.firstElementChild
    Object.defineProperty(document, "fullscreenElement", {
      configurable: true,
      get: () => rootEl,
    })
    try {
      await act(async () => {
        document.dispatchEvent(new Event("fullscreenchange"))
      })
      expect(
        mounted.container.querySelector('[data-testid="fullscreen-media-controls"]'),
      ).not.toBeNull()
    } finally {
      delete document.fullscreenElement
      await act(async () => {
        document.dispatchEvent(new Event("fullscreenchange"))
      })
    }
    expect(
      mounted.container.querySelector('[data-testid="fullscreen-media-controls"]'),
    ).toBeNull()
  })

  it("enforces host/co-host locks and allows host/co-host override bypass", async () => {
    harness.room = { creatorId: 7, roomType: "Custom" }
    harness.user = { accountId: 99 }
    harness.isHost = false
    harness.roomStateData = {
      settings: { allowSelfUnmute: false, allowSelfCamera: false },
    }
    harness.coHostData = { coHostAccountId: 99, permissions: [] }

    mounted = await renderTile(remoteTrackRef)
    const fsBtn = mounted.container.querySelector('button[title="Fullscreen"]')
    await act(async () => {
      fsBtn.dispatchEvent(new MouseEvent("click", { bubbles: true }))
    })

    let micBtn = mounted.container.querySelector(
      '[data-testid="fullscreen-mic-toggle"]',
    )
    let camBtn = mounted.container.querySelector(
      '[data-testid="fullscreen-cam-toggle"]',
    )
    expect(micBtn.disabled).toBe(true)
    expect(micBtn.getAttribute("data-locked")).toBe("true")
    expect(
      mounted.container.querySelector(
        '[data-testid="fullscreen-mic-lock-indicator"]',
      ),
    ).not.toBeNull()
    expect(camBtn.getAttribute("data-locked")).toBe("true")
    expect(
      mounted.container.querySelector(
        '[data-testid="fullscreen-cam-lock-indicator"]',
      ),
    ).not.toBeNull()

    await act(async () => {
      camBtn.dispatchEvent(new MouseEvent("click", { bubbles: true }))
    })
    expect(harness.toastError).toHaveBeenCalledWith("Host disabled self-camera.")
    expect(harness.handleToggleCam).not.toHaveBeenCalled()

    // Grant co-host allow_self_unmute + allow_self_camera -> bypasses lock
    await act(async () => mounted.root.unmount())
    mounted.container.remove()
    mounted = null

    harness.coHostData = {
      coHostAccountId: 99,
      permissions: ["allow_self_unmute", "allow_self_camera"],
    }
    mounted = await renderTile(remoteTrackRef)
    await act(async () => {
      mounted.container
        .querySelector('button[title="Fullscreen"]')
        .dispatchEvent(new MouseEvent("click", { bubbles: true }))
    })
    micBtn = mounted.container.querySelector(
      '[data-testid="fullscreen-mic-toggle"]',
    )
    camBtn = mounted.container.querySelector(
      '[data-testid="fullscreen-cam-toggle"]',
    )
    expect(micBtn.disabled).toBe(false)
    expect(micBtn.getAttribute("data-locked")).toBe("false")
    expect(camBtn.getAttribute("data-locked")).toBe("false")

    await act(async () => {
      micBtn.dispatchEvent(new MouseEvent("click", { bubbles: true }))
      camBtn.dispatchEvent(new MouseEvent("click", { bubbles: true }))
    })
    expect(harness.handleToggleMic).toHaveBeenCalledTimes(1)
    expect(harness.handleToggleCam).toHaveBeenCalledTimes(1)

    // Voice restriction still locks mic
    await act(async () => mounted.root.unmount())
    mounted.container.remove()
    mounted = null
    harness.isVoiceRestricted = true
    mounted = await renderTile(remoteTrackRef)
    await act(async () => {
      mounted.container
        .querySelector('button[title="Fullscreen"]')
        .dispatchEvent(new MouseEvent("click", { bubbles: true }))
    })
    micBtn = mounted.container.querySelector(
      '[data-testid="fullscreen-mic-toggle"]',
    )
    expect(micBtn.disabled).toBe(true)
    expect(micBtn.getAttribute("aria-label")).toBe("You are voice-restricted.")
  })
})

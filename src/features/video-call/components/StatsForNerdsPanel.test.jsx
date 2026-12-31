// @vitest-environment happy-dom
import React, { act } from "react"
import { createRoot } from "react-dom/client"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import enRooms from "@/shared/i18n/locales/en/components/rooms"
import { CallUplinkStatsContext } from "../context/videoCallHotContexts"
import NetworkStatusPopover from "./NetworkStatusPopover"

const harness = vi.hoisted(() => ({
  context: null,
}))

vi.mock("@/shared/context/LanguageContext", () => ({
  useLanguage: () => ({ t: { rooms: enRooms, common: { close: "Close" } } }),
}))

vi.mock("@/features/video-call/context/GlobalVideoCallProvider", () => ({
  useGlobalVideoCall: () => harness.context,
}))

const SENSITIVE_TOKENS = [
  "203.0.113.42",
  "198.51.100.77",
  "192.0.2.5",
  "54321",
  "49152",
  "foundation-secret-999",
  "v=0",
  "secretufrag",
]

function makeMockRoom() {
  let sampleIdx = 0

  const pubGetStats = vi.fn(async () => {
    sampleIdx += 1
    const ts = 1000 + sampleIdx * 1500
    const bytesBase = sampleIdx * 150000
    return new Map([
      [
        "lc-pub",
        {
          id: "lc-pub",
          type: "local-candidate",
          candidateType: "host",
          protocol: "udp",
          ip: "203.0.113.42",
          address: "203.0.113.42",
          port: 54321,
          foundation: "foundation-secret-999",
          sdp: "v=0 secretufrag",
        },
      ],
      [
        "rc-pub",
        {
          id: "rc-pub",
          type: "remote-candidate",
          candidateType: "srflx",
          protocol: "udp",
          ip: "198.51.100.77",
          port: 49152,
          foundation: "foundation-secret-999",
        },
      ],
      [
        "cp-pub",
        {
          id: "cp-pub",
          type: "candidate-pair",
          nominated: true,
          state: "succeeded",
          localCandidateId: "lc-pub",
          remoteCandidateId: "rc-pub",
          currentRoundTripTime: 0.042,
        },
      ],
      ["codec-vp8", { id: "codec-vp8", type: "codec", mimeType: "video/VP8" }],
      ["codec-h264", { id: "codec-h264", type: "codec", mimeType: "video/H264" }],
      [
        "remote-in-cam",
        {
          id: "remote-in-cam",
          type: "remote-inbound-rtp",
          kind: "video",
          roundTripTime: 0.042,
          fractionLost: 0.02,
          timestamp: ts,
        },
      ],
      [
        "out-cam",
        {
          id: "out-cam",
          type: "outbound-rtp",
          kind: "video",
          trackIdentifier: "cam-out-track",
          codecId: "codec-vp8",
          timestamp: ts,
          bytesSent: bytesBase,
          framesSent: sampleIdx * 45,
          framesPerSecond: 30,
          frameWidth: 1280,
          frameHeight: 720,
          qualityLimitationReason: "bandwidth",
        },
      ],
      [
        "out-screen",
        {
          id: "out-screen",
          type: "outbound-rtp",
          kind: "video",
          trackIdentifier: "screen-out-track",
          codecId: "codec-h264",
          timestamp: ts,
          bytesSent: bytesBase * 2,
          framesSent: sampleIdx * 12,
          framesPerSecond: 8,
          frameWidth: 1920,
          frameHeight: 1080,
        },
      ],
    ])
  })

  const subGetStats = vi.fn(async () => {
    const ts = 1000 + sampleIdx * 1500
    const bytesBase = sampleIdx * 90000
    return new Map([
      [
        "lc-sub",
        {
          id: "lc-sub",
          type: "local-candidate",
          candidateType: "relay",
          relayProtocol: "tls",
          protocol: "tcp",
          ip: "192.0.2.5",
          port: 54321,
          foundation: "foundation-secret-999",
        },
      ],
      [
        "rc-sub",
        {
          id: "rc-sub",
          type: "remote-candidate",
          candidateType: "relay",
          protocol: "tls",
          ip: "198.51.100.77",
          port: 49152,
        },
      ],
      [
        "cp-sub",
        {
          id: "cp-sub",
          type: "candidate-pair",
          nominated: true,
          state: "succeeded",
          localCandidateId: "lc-sub",
          remoteCandidateId: "rc-sub",
          currentRoundTripTime: 0.038,
        },
      ],
      ["codec-vp8-in", { id: "codec-vp8-in", type: "codec", mimeType: "video/VP8" }],
      ["codec-h264-in", { id: "codec-h264-in", type: "codec", mimeType: "video/H264" }],
      [
        "in-cam",
        {
          id: "in-cam",
          type: "inbound-rtp",
          kind: "video",
          trackIdentifier: "cam-in-track",
          codecId: "codec-vp8-in",
          timestamp: ts,
          bytesReceived: bytesBase,
          framesDecoded: sampleIdx * 36,
          framesPerSecond: 24,
          frameWidth: 640,
          frameHeight: 360,
          packetsLost: sampleIdx * 2,
          packetsReceived: sampleIdx * 100,
        },
      ],
      [
        "in-screen",
        {
          id: "in-screen",
          type: "inbound-rtp",
          kind: "video",
          trackIdentifier: "screen-in-track",
          codecId: "codec-h264-in",
          timestamp: ts,
          bytesReceived: bytesBase,
          framesDecoded: sampleIdx * 15,
          framesPerSecond: 10,
          frameWidth: 1600,
          frameHeight: 900,
        },
      ],
    ])
  })

  const localPubs = {
    camera: { trackSid: "cam-out-track", source: "camera" },
    screen_share: { trackSid: "screen-out-track", source: "screen_share" },
  }

  const remote1 = {
    videoTrackPublications: new Map([
      ["cam-in", { trackSid: "cam-in-track", source: "camera", kind: "video", isSubscribed: true }],
      ["paused-unsub", { trackSid: "paused-1", source: "camera", kind: "video", isSubscribed: false }],
    ]),
  }
  const remote2 = {
    trackPublications: new Map([
      ["screen-in", { trackSid: "screen-in-track", source: "screen_share", kind: "video", isSubscribed: true, track: { isPaused: true } }],
      ["audio-muted", { trackSid: "audio-1", source: "microphone", kind: "audio", isSubscribed: false }],
    ]),
  }

  return {
    pubGetStats,
    subGetStats,
    room: {
      engine: {
        pcManager: {
          publisher: { getStats: pubGetStats },
          subscriber: { getStats: subGetStats },
        },
      },
      localParticipant: {
        getTrackPublication: (source) => localPubs[source] ?? null,
        videoTrackPublications: new Map(Object.values(localPubs).map((p) => [p.trackSid, p])),
      },
      remoteParticipants: new Map([
        ["r1", remote1],
        ["r2", remote2],
      ]),
    },
  }
}

const flushMicrotasks = async () => {
  await act(async () => {
    await Promise.resolve()
    await Promise.resolve()
  })
}

describe("StatsForNerdsPanel & NetworkStatusPopover", () => {
  let container
  let root
  let mockRoom
  let uplinkStatsValue
  let originalClipboard
  let originalDesktop

  const renderPopover = () => {
    act(() => {
      root.render(
        <CallUplinkStatsContext.Provider value={uplinkStatsValue}>
          <NetworkStatusPopover placement="bottom" />
        </CallUplinkStatsContext.Provider>,
      )
    })
  }

  beforeEach(() => {
    globalThis.IS_REACT_ACT_ENVIRONMENT = true
    vi.useFakeTimers()
    mockRoom = makeMockRoom()
    uplinkStatsValue = {
      rttMs: 42,
      tier: 1,
      uplinkStatus: "good",
      downlinkStatus: "good",
      cpuConstrained: false,
      cameraAutoPaused: false,
      tabHiddenPaused: false,
      segP95Ms: 14.2,
      beautyAvgMs: 3.6,
      reEnableCamera: vi.fn(),
    }
    harness.context = {
      lkRoom: mockRoom.room,
      uplinkGuard: uplinkStatsValue,
      isDownlinkConstrained: false,
      tabHiddenPaused: false,
      disableVideoEffects: vi.fn(),
    }
    originalClipboard = navigator.clipboard
    originalDesktop = window.catspeakDesktop
    delete window.catspeakDesktop
    container = document.createElement("div")
    document.body.appendChild(container)
    root = createRoot(container)
  })

  afterEach(() => {
    act(() => root.unmount())
    container.remove()
    vi.useRealTimers()
    if (originalDesktop !== undefined) window.catspeakDesktop = originalDesktop
    else delete window.catspeakDesktop
    Object.defineProperty(navigator, "clipboard", {
      value: originalClipboard,
      configurable: true,
    })
  })

  it("performs 0 getStats() calls when popover is closed or drawer is collapsed", async () => {
    renderPopover()
    await act(async () => {
      vi.advanceTimersByTime(6000)
    })
    expect(mockRoom.pubGetStats).toHaveBeenCalledTimes(0)
    expect(mockRoom.subGetStats).toHaveBeenCalledTimes(0)

    const trigger = container.querySelector('[data-testid="network-status-trigger"]')
    act(() => {
      trigger.click()
    })
    await act(async () => {
      vi.advanceTimersByTime(6000)
    })
    expect(container.querySelector('[data-testid="stats-for-nerds-panel"]')).toBeNull()
    expect(mockRoom.pubGetStats).toHaveBeenCalledTimes(0)
    expect(mockRoom.subGetStats).toHaveBeenCalledTimes(0)
  })

  it("polls immediately on expand + every 1500ms, and stops immediately on collapse or popover close", async () => {
    renderPopover()
    const trigger = container.querySelector('[data-testid="network-status-trigger"]')
    act(() => {
      trigger.click()
    })

    const toggle = container.querySelector('[data-testid="stats-for-nerds-toggle"]')
    expect(toggle.getAttribute("aria-expanded")).toBe("false")
    expect(toggle.className).toContain("min-h-[44px]")

    await act(async () => {
      toggle.click()
    })
    await flushMicrotasks()

    expect(toggle.getAttribute("aria-expanded")).toBe("true")
    expect(container.querySelector('[data-testid="stats-for-nerds-panel"]')).not.toBeNull()
    expect(mockRoom.pubGetStats).toHaveBeenCalledTimes(1)
    expect(mockRoom.subGetStats).toHaveBeenCalledTimes(1)

    await act(async () => {
      vi.advanceTimersByTime(1500)
    })
    await flushMicrotasks()
    expect(mockRoom.pubGetStats).toHaveBeenCalledTimes(2)
    expect(mockRoom.subGetStats).toHaveBeenCalledTimes(2)

    // Collapse drawer -> stops polling immediately
    act(() => {
      toggle.click()
    })
    expect(container.querySelector('[data-testid="stats-for-nerds-panel"]')).toBeNull()

    await act(async () => {
      vi.advanceTimersByTime(4500)
    })
    expect(mockRoom.pubGetStats).toHaveBeenCalledTimes(2)
    expect(mockRoom.subGetStats).toHaveBeenCalledTimes(2)

    // Expand again -> polls (3rd time), then close popover -> resets & stops polling
    await act(async () => {
      toggle.click()
    })
    await flushMicrotasks()
    expect(mockRoom.pubGetStats).toHaveBeenCalledTimes(3)

    act(() => {
      window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }))
    })
    expect(container.querySelector('[data-testid="network-status-popover"]')).toBeNull()

    await act(async () => {
      vi.advanceTimersByTime(4500)
    })
    expect(mockRoom.pubGetStats).toHaveBeenCalledTimes(3)

    // Reopening popover starts collapsed (0 new calls)
    act(() => {
      trigger.click()
    })
    expect(container.querySelector('[data-testid="stats-for-nerds-panel"]')).toBeNull()
    expect(mockRoom.pubGetStats).toHaveBeenCalledTimes(3)
  })

  it("renders sanitized media stats, effects, paused subs, platform (web/desktop), and copies sanitized JSON", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined)
    Object.defineProperty(navigator, "clipboard", {
      value: { writeText },
      configurable: true,
    })

    renderPopover()
    act(() => {
      container.querySelector('[data-testid="network-status-trigger"]').click()
    })
    await act(async () => {
      container.querySelector('[data-testid="stats-for-nerds-toggle"]').click()
    })
    await flushMicrotasks()

    // Advance one 1500ms tick so bitrate deltas populate
    await act(async () => {
      vi.advanceTimersByTime(1500)
    })
    await flushMicrotasks()

    const panel = container.querySelector('[data-testid="stats-for-nerds-panel"]')
    const rowText = (key) =>
      panel.querySelector(`[data-testid="stats-row-${key}"]`)?.textContent || ""

    expect(rowText("platform")).toContain("web")
    expect(rowText("ice")).toContain("direct_udp")
    expect(rowText("ice")).toContain("relay_tcp_tls")
    expect(rowText("codec")).toContain("vp8")
    expect(rowText("codec")).toContain("h264")
    expect(rowText("sentCam")).toContain("1280×720")
    expect(rowText("sentCam")).toContain("30 fps")
    expect(rowText("sentCam")).toContain("kbps")
    expect(rowText("recvCam")).toContain("640px")
    expect(rowText("recvCam")).toContain("24 fps")
    expect(rowText("sentScreen")).toContain("1920×1080")
    expect(rowText("sentScreen")).toContain("8 fps")
    expect(rowText("recvScreen")).toContain("1600×900")
    expect(rowText("recvScreen")).toContain("10 fps")
    expect(rowText("rttLoss")).toContain("42 ms")
    expect(rowText("rttLoss")).toContain("2%")
    expect(rowText("qLimit")).toContain("bandwidth")
    expect(rowText("effects")).toContain("14.2 ms")
    expect(rowText("effects")).toContain("3.6 ms")
    expect(rowText("pausedSubs")).toContain("2")

    // Zero blur over video & zero raw IP/port/foundation/SDP in rendered DOM
    const popover = container.querySelector('[data-testid="network-status-popover"]')
    expect(popover.innerHTML).not.toContain("backdrop-blur")
    for (const token of SENSITIVE_TOKENS) {
      expect(popover.textContent).not.toContain(token)
    }

    // Copy diagnostics button >= 44px & writes sanitized JSON
    const copyBtn = panel.querySelector('[data-testid="stats-copy-button"]')
    expect(copyBtn.className).toContain("min-h-[44px]")
    await act(async () => {
      copyBtn.click()
    })
    await flushMicrotasks()

    expect(writeText).toHaveBeenCalledTimes(1)
    const copiedRaw = writeText.mock.calls[0][0]
    for (const token of SENSITIVE_TOKENS) {
      expect(copiedRaw).not.toContain(token)
    }
    const parsed = JSON.parse(copiedRaw)
    expect(parsed.platform).toBe("web")
    expect(parsed.pubIceType).toBe("direct_udp")
    expect(parsed.subIceType).toBe("relay_tcp_tls")
    expect(parsed.cameraCodec).toBe("vp8")
    expect(parsed.screenCodec).toBe("h264")
    expect(parsed.effectsSegP95Ms).toBe(14.2)
    expect(parsed.effectsBeautyAvgMs).toBe(3.6)
    expect(parsed.subscriberPausedCount).toBe(2)
    expect(copyBtn.textContent).toContain("Copied")

    // Desktop detection when window.catspeakDesktop is present
    window.catspeakDesktop = { version: "1.0.0" }
    renderPopover()
    expect(
      container.querySelector('[data-testid="stats-row-platform"]').textContent,
    ).toContain("desktop")
  })

  it("maps remote screen share and matching ICE types on a single PeerConnection", async () => {
    let call = 0
    const pubGetStats = vi.fn(async () => {
      call += 1
      const ts = call * 1000
      return new Map([
        ["lc", { id: "lc", type: "local-candidate", candidateType: "host", protocol: "udp" }],
        ["pair", { id: "pair", type: "candidate-pair", nominated: true, state: "succeeded", localCandidateId: "lc", currentRoundTripTime: 0.015 }],
        ["codec-vp8", { id: "codec-vp8", type: "codec", mimeType: "video/VP8" }],
        ["in-screen", {
          id: "in-screen",
          type: "inbound-rtp",
          kind: "video",
          trackIdentifier: "single-pc-screen",
          codecId: "codec-vp8",
          timestamp: ts,
          bytesReceived: call * 100000,
          framesDecoded: call * 10,
          framesPerSecond: 10,
          frameWidth: 1920,
          frameHeight: 1080,
        }],
      ])
    })

    harness.context = {
      ...harness.context,
      lkRoom: {
        engine: { pcManager: { publisher: { getStats: pubGetStats } } },
        localParticipant: { getTrackPublication: () => null, videoTrackPublications: new Map() },
        remoteParticipants: new Map([
          ["r-screen", {
            trackPublications: new Map([
              ["single-pc-screen", {
                trackSid: "single-pc-screen",
                source: "screen_share",
                kind: "video",
                isSubscribed: true,
                dimensions: { width: 1920, height: 1080 },
              }],
            ]),
          }],
        ]),
      },
    }

    renderPopover()
    await act(async () => {
      container.querySelector('[data-testid="network-status-trigger"]').click()
    })
    await act(async () => {
      container.querySelector('[data-testid="stats-for-nerds-toggle"]').click()
    })
    await flushMicrotasks()

    const panel = container.querySelector('[data-testid="stats-for-nerds-panel"]')
    const rowText = (key) =>
      panel.querySelector(`[data-testid="stats-row-${key}"]`)?.textContent || ""

    expect(rowText("recvScreen")).toContain("1920×1080")
    expect(rowText("recvScreen")).toContain("10 fps")
    expect(rowText("recvCam")).toContain("—")
    expect(rowText("ice")).toContain("pub direct_udp / sub direct_udp")
    expect(rowText("codec")).toContain("vp8")
  })
})

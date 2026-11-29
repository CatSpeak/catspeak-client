// @vitest-environment happy-dom
import React, { act } from "react"
import { createRoot } from "react-dom/client"
import { afterEach, describe, expect, it, vi } from "vitest"

globalThis.IS_REACT_ACT_ENVIRONMENT = true

const harness = vi.hoisted(() => ({
  annotationArgs: null,
  user: null,
}))

vi.mock("@/features/video-call/context/GlobalVideoCallProvider", () => ({
  useGlobalVideoCall: () => ({
    room: { creatorId: 7 },
    lkRoom: {},
    user: harness.user,
    isHost: true,
    isPiP: false,
    id: 42,
    screenShareSelection: null,
  }),
}))

vi.mock("@/features/video-call/hooks/useScreenAnnotation", () => ({
  useScreenAnnotation: (args) => {
    harness.annotationArgs = args
    return {
      items: [],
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
  useGetRoomCoHostQuery: () => ({ data: null }),
  useGetRoomStateQuery: () => ({ data: null }),
}))

vi.mock("@/shared/context/LanguageContext", () => ({
  useLanguage: () => ({
    t: {
      rooms: {
        videoCall: {
          screenShareLabel: "{{name}}'s screen",
          screenShareLabelYou: "{{name}}'s screen (You)",
          annotation: {},
        },
      },
    },
  }),
}))

vi.mock("./annotation/AnnotationCanvas", () => ({ default: () => null }))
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

const renderTile = async () => {
  const container = document.createElement("div")
  document.body.appendChild(container)
  const root = createRoot(container)
  await act(async () => {
    root.render(
      <ScreenShareTile
        trackRef={trackRef}
        presenterDisplayName="Presenter"
        isLocal
        readOnly={false}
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
})

describe("ScreenShareTile annotation identity", () => {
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
})

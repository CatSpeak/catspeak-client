// @vitest-environment happy-dom
import React from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { describe, expect, it, vi } from "vitest"
import VideoPreview from "./VideoPreview"
import viRooms from "@/shared/i18n/locales/vi/components/rooms"
import enRooms from "@/shared/i18n/locales/en/components/rooms"
import jaRooms from "@/shared/i18n/locales/ja/components/rooms"
import zhRooms from "@/shared/i18n/locales/zh/components/rooms"

const mockState = {
  language: "vi",
  t: { rooms: viRooms },
}

vi.mock("@/shared/context/LanguageContext", () => ({
  useLanguage: () => ({ language: mockState.language, t: mockState.t }),
}))

vi.mock("@/features/video-call/hooks/useMeetingAvatar", () => ({
  useMeetingAvatar: () => ({ displayAvatar: null }),
}))

describe("VideoPreview Change Background tooltip localization (M3B)", () => {
  it.each([
    ["vi", viRooms],
    ["en", enRooms],
    ["ja", jaRooms],
    ["zh", zhRooms],
  ])("renders localized background button title in %s", (lang, roomsDict) => {
    mockState.language = lang
    mockState.t = { rooms: roomsDict }

    const html = renderToStaticMarkup(
      <VideoPreview
        localStream={null}
        micOn
        cameraOn
        user={{ fullName: "Tester" }}
        onToggleMic={vi.fn()}
        onToggleCam={vi.fn()}
        onOpenBgModal={vi.fn()}
        onOpenSettings={vi.fn()}
      />,
    )

    expect(html).toContain(`title="${roomsDict.waitingScreen.changeBackground}"`)
  })
})

// @vitest-environment happy-dom
import React, { act } from "react"
import { createRoot } from "react-dom/client"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

globalThis.IS_REACT_ACT_ENVIRONMENT = true

const themeMock = vi.hoisted(() => ({ setTheme: vi.fn() }))

vi.mock("react-redux", () => ({
  useSelector: () => ({ isBreakoutActive: false }),
}))

vi.mock("@/features/video-call/context/GlobalVideoCallProvider", () => ({
  useGlobalVideoCall: () => ({
    showParticipants: false,
    setShowParticipants: vi.fn(),
    showSpeakingTimeBalance: false,
    setShowSpeakingTimeBalance: vi.fn(),
    showVirtualBackground: false,
    setShowVirtualBackground: vi.fn(),
    showAvatarPicker: false,
    setShowAvatarPicker: vi.fn(),
    showCC: false,
    setShowCC: vi.fn(),
    isAISession: false,
    enterPiP: vi.fn(),
    isPiPSupported: false,
    isPiP: false,
    exitPiP: vi.fn(),
    room: { roomType: "group" },
    user: { accountId: 1 },
    showBreakout: false,
    setShowBreakout: vi.fn(),
    isRecording: false,
    isTogglingRecording: false,
    hasPersonalRecordPrivilege: true,
    handleToggleRecording: vi.fn(),
    confirmStopRecording: vi.fn(),
    recordingStatus: null,
    setShowRoomSettings: vi.fn(),
    setActiveSettingsTab: vi.fn(),
    isSubtitleActive: false,
    isStartingSubtitles: false,
    isStoppingSubtitles: false,
    stopSubtitles: vi.fn(),
    showWatchTogether: false,
    setShowWatchTogether: vi.fn(),
    subtitleSelectedLanguage: "en",
  }),
}))

vi.mock("@/shared/context/LanguageContext", () => ({
  useLanguage: () => ({
    language: "en",
    t: {
      nav: {
        themeTitle: "Theme",
        themeLight: "Light",
        themeDark: "Dark",
        themeSystem: "System",
      },
      rooms: { videoCall: { controls: {} } },
    },
  }),
}))

vi.mock("@/features/games/hooks/useGameControlStatus", () => ({
  useGameControlStatus: () => ({
    isHost: true,
    canStartGame: true,
    gameDisabledReason: null,
  }),
}))

vi.mock("@/shared/context/ThemeContext", () => ({
  useTheme: () => ({ theme: "light", setTheme: themeMock.setTheme }),
}))

vi.mock("./SubtitleLanguagePicker", () => ({
  getLanguageFlag: () => null,
}))

import MoreMenuDesktopView from "./MoreMenuDesktopView"

let mounted = null

const renderMenu = async () => {
  const container = document.createElement("div")
  document.body.appendChild(container)
  const root = createRoot(container)
  await act(async () => {
    root.render(<MoreMenuDesktopView setShowMoreMenu={vi.fn()} />)
  })
  mounted = { container, root }
  return mounted
}

beforeEach(() => {
  themeMock.setTheme.mockClear()
  mounted = null
})

afterEach(async () => {
  if (mounted?.root) {
    await act(async () => mounted.root.unmount())
    mounted.container.remove()
  }
  mounted = null
})

// RC-11: the desktop More menu must expose a Dark / Light / System control
// wired to ThemeContext.setTheme.
describe("MoreMenuDesktopView theme toggle", () => {
  it("renders the three theme options and applies the chosen one", async () => {
    const { container } = await renderMenu()

    const options = [...container.querySelectorAll("button[aria-pressed]")]
    expect(options).toHaveLength(3)

    const labels = options.map((node) => node.textContent.trim())
    expect(labels).toEqual(["Light", "Dark", "System"])

    const dark = options.find((node) => node.textContent.includes("Dark"))
    await act(async () => dark.click())

    expect(themeMock.setTheme).toHaveBeenCalledWith("dark")
  })
})

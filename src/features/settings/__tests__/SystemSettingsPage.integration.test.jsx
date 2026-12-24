// @vitest-environment happy-dom
import React, { act } from "react"
import { createRoot } from "react-dom/client"
import { MemoryRouter } from "react-router-dom"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

globalThis.IS_REACT_ACT_ENVIRONMENT = true

class ResizeObserverPolyfill {
  observe() {}
  unobserve() {}
  disconnect() {}
}
globalThis.ResizeObserver = ResizeObserverPolyfill

const EMAIL_NOTIFY_KEY = "catspeak_email_notification_enabled"

const mockState = vi.hoisted(() => ({
  isAuthenticated: true,
  token: "test-token",
  user: { timeZone: "Asia/Ho_Chi_Minh" },
}))

const toastMock = vi.hoisted(() => ({
  success: vi.fn(),
  error: vi.fn(),
  loading: vi.fn(),
}))

const fetchMock = vi.hoisted(() => vi.fn())

vi.mock("framer-motion", async (importOriginal) => {
  const actual = await importOriginal()
  const MOTION_ONLY_PROPS = new Set([
    "initial",
    "animate",
    "exit",
    "transition",
    "variants",
    "whileHover",
    "whileTap",
    "whileInView",
    "whileFocus",
    "whileDrag",
    "layout",
    "layoutId",
    "layoutDependency",
    "custom",
    "drag",
    "dragConstraints",
    "onAnimationStart",
    "onAnimationComplete",
    "onUpdate",
  ])
  const StripMotion = React.forwardRef(({ children, ...props }, ref) => {
    const domProps = {}
    for (const [key, value] of Object.entries(props)) {
      if (!MOTION_ONLY_PROPS.has(key)) domProps[key] = value
    }
    return React.createElement("div", { ref, ...domProps }, children)
  })
  StripMotion.displayName = "StripMotion"
  return {
    ...actual,
    motion: new Proxy({}, { get: () => StripMotion }),
    AnimatePresence: ({ children }) =>
      React.createElement(React.Fragment, null, children),
    LayoutGroup: ({ children }) =>
      React.createElement(React.Fragment, null, children),
    useReducedMotion: () => true,
  }
})

vi.mock("@/store/api/userApi", () => ({
  userApi: {
    useUpdateUserProfileMutation: () => [
      vi.fn(() => ({ unwrap: () => Promise.resolve({}) })),
      { isLoading: false },
    ],
  },
}))

vi.mock("@/features/auth", () => ({
  useAuth: () => ({
    isAuthenticated: mockState.isAuthenticated,
  }),
}))

vi.mock("@/shared/context/LanguageContext", () => ({
  useLanguage: () => ({
    language: "en",
    setLanguage: vi.fn(),
    t: {
      header: {
        language: "Language",
        languages: { vi: "Tiếng Việt", en: "English", ja: "日本語", zh: "中文" },
      },
      toggle: { on: "On", off: "Off" },
      nav: {
        systemConfig: "System settings",
        languageDesc: "Choose the interface language.",
        themeTitle: "Theme",
        themeDesc: "Choose light, dark or system theme.",
        themeLight: "Light",
        themeDark: "Dark",
        themeSystem: "System",
        tabAnimationTitle: "Tab switch animation",
        tabAnimationDesc: "Toggle tab transition animations.",
        emailNotifyTitle: "Email notifications",
        emailNotifyDesc: "Receive email updates from CatSpeak.",
        emailNotifyOn: "Email notifications enabled",
        emailNotifyOff: "Email notifications disabled",
        emailNotifyUpdateFailed: "Could not update email notification settings.",
        unsubMissingEmail: "Missing email information to unsubscribe.",
        unsubSuccess: "Successfully unsubscribed from email notifications.",
        unsubError: "Unable to unsubscribe right now.",
        timezoneTitle: "Time zone",
        timezoneDesc: "Adjust times to your time zone.",
        timezoneSelect: "Select time zone",
      },
      rooms: {
        videoCall: {
          general: {
            receiveSystemMsgs: "Receive system messages",
            receiveSystemMsgsDesc: "Show system messages during a meeting.",
            joinLeaveSound: "Join/leave sound",
            joinLeaveSoundDesc: "Play a sound when someone joins or leaves.",
          },
        },
      },
    },
  }),
}))

vi.mock("@/shared/context/ThemeContext", () => ({
  useTheme: () => ({
    theme: "system",
    setTheme: vi.fn(),
  }),
}))

vi.mock("@/shared/hooks/useTabAnimation", () => ({
  useTabAnimation: () => ({
    animationsEnabled: true,
    setTabAnimationPreference: vi.fn(),
  }),
}))

vi.mock("@/features/video-call/context/GlobalVideoCallProvider", () => ({
  useGlobalVideoCall: () => ({
    receiveSystemMsgs: true,
    setReceiveSystemMsgs: vi.fn(),
    joinLeaveSound: true,
    setJoinLeaveSound: vi.fn(),
  }),
}))

vi.mock("react-redux", () => ({
  useDispatch: () => vi.fn(),
  useSelector: (selector) =>
    selector({
      auth: {
        user: mockState.user,
        token: mockState.token,
      },
    }),
}))

vi.mock("react-hot-toast", () => ({
  default: toastMock,
  toast: toastMock,
}))

import SystemSettingsPage from "../pages/SystemSettingsPage"

let container
let root
let consoleErrorSpy

const mountPage = async (initialEntry = "/setting/system") => {
  container = document.createElement("div")
  document.body.appendChild(container)
  root = createRoot(container)
  await act(async () => {
    root.render(
      <MemoryRouter initialEntries={[initialEntry]}>
        <SystemSettingsPage />
      </MemoryRouter>,
    )
  })
  return container
}

const toggleCheckbox = async (checkbox) => {
  await act(async () => {
    checkbox.click()
  })
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 0))
  })
}

beforeEach(() => {
  mockState.isAuthenticated = true
  mockState.token = "test-token"
  mockState.user = { timeZone: "Asia/Ho_Chi_Minh" }
  fetchMock.mockReset()
  globalThis.fetch = fetchMock
  toastMock.success.mockReset()
  toastMock.error.mockReset()
  localStorage.clear()
  consoleErrorSpy = vi.spyOn(console, "error").mockImplementation(() => {})
})

afterEach(async () => {
  if (root) {
    await act(async () => {
      root.unmount()
    })
    root = null
  }
  if (container) {
    container.remove()
    container = null
  }
  consoleErrorSpy?.mockRestore()
})

describe("SystemSettingsPage email notification integration", () => {
  it("rolls back the Email Notifications toggle and shows toast.error on HTTP 500", async () => {
    localStorage.setItem(EMAIL_NOTIFY_KEY, "true")
    fetchMock.mockResolvedValue({ ok: false, status: 500 })

    const el = await mountPage()
    const checkbox = el.querySelector("#system-email-notifications")
    expect(checkbox.checked).toBe(true)

    await toggleCheckbox(checkbox)

    expect(fetchMock).toHaveBeenCalledTimes(1)
    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringContaining("/user-profile/email-notifications"),
      expect.objectContaining({ method: "PUT" }),
    )
    expect(checkbox.checked).toBe(true)
    expect(localStorage.getItem(EMAIL_NOTIFY_KEY)).toBe("true")
    expect(toastMock.error).toHaveBeenCalledTimes(1)
    expect(toastMock.success).not.toHaveBeenCalled()
  })

  it("rolls back the Email Notifications toggle on network rejection", async () => {
    localStorage.setItem(EMAIL_NOTIFY_KEY, "true")
    fetchMock.mockRejectedValue(new Error("Network error"))

    const el = await mountPage()
    const checkbox = el.querySelector("#system-email-notifications")
    expect(checkbox.checked).toBe(true)

    await toggleCheckbox(checkbox)

    expect(fetchMock).toHaveBeenCalledTimes(1)
    expect(checkbox.checked).toBe(true)
    expect(localStorage.getItem(EMAIL_NOTIFY_KEY)).toBe("true")
    expect(toastMock.error).toHaveBeenCalledTimes(1)
    expect(toastMock.success).not.toHaveBeenCalled()
  })

  it("persists Email Notifications toggle and shows toast.success on success", async () => {
    localStorage.setItem(EMAIL_NOTIFY_KEY, "true")
    fetchMock.mockResolvedValue({ ok: true, status: 200 })

    const el = await mountPage()
    const checkbox = el.querySelector("#system-email-notifications")
    expect(checkbox.checked).toBe(true)

    await toggleCheckbox(checkbox)

    expect(fetchMock).toHaveBeenCalledTimes(1)
    expect(checkbox.checked).toBe(false)
    expect(localStorage.getItem(EMAIL_NOTIFY_KEY)).toBe("false")
    expect(toastMock.success).toHaveBeenCalledTimes(1)
    expect(toastMock.error).not.toHaveBeenCalled()
  })

  it("updates localStorage without calling fetch in guest mode", async () => {
    mockState.isAuthenticated = false
    mockState.token = null
    fetchMock.mockResolvedValue({ ok: true, status: 200 })

    const el = await mountPage()
    const checkbox = el.querySelector("#system-email-notifications")
    expect(checkbox.checked).toBe(true)

    await toggleCheckbox(checkbox)

    expect(checkbox.checked).toBe(false)
    expect(localStorage.getItem(EMAIL_NOTIFY_KEY)).toBe("false")
    expect(fetchMock).not.toHaveBeenCalled()
    expect(toastMock.success).not.toHaveBeenCalled()
    expect(toastMock.error).not.toHaveBeenCalled()
  })

  it("renders safely and defaults to enabled when localStorage is corrupted", async () => {
    localStorage.setItem(EMAIL_NOTIFY_KEY, "{not-json")

    const el = await mountPage()
    const checkbox = el.querySelector("#system-email-notifications")

    expect(checkbox).not.toBeNull()
    expect(checkbox.checked).toBe(true)
  })
})

describe("SystemSettingsPage layout and accessibility", () => {
  it("uses the single-column layout, gap-4 card list, bound labels and 44px theme buttons", async () => {
    const el = await mountPage()
    const pageRoot = el.firstElementChild

    expect(pageRoot.className).toContain("max-w-5xl")
    expect(pageRoot.className).not.toContain("max-w-7xl")
    expect(pageRoot.querySelector(".flex.flex-col.gap-4")).not.toBeNull()

    const controlIds = [
      "system-language-select",
      "system-theme-control",
      "system-tab-animation",
      "system-receive-messages",
      "system-join-leave-sound",
      "system-email-notifications",
      "system-timezone-select",
    ]

    for (const id of controlIds) {
      const label = el.querySelector(`label[for="${id}"]`)
      expect(label, `label for ${id}`).not.toBeNull()
      expect(label.getAttribute("for")).toBe(id)

      const control =
        document.getElementById(id) ||
        el.querySelector(`[aria-labelledby="${label.id}"]`)
      expect(control, `control for ${id}`).not.toBeNull()
    }

    const themeControl = el.querySelector('[role="radiogroup"]')
    expect(themeControl).not.toBeNull()
    expect(themeControl.getAttribute("aria-labelledby")).toBe(
      "system-theme-label",
    )

    const themeButtons = themeControl.querySelectorAll('button[role="radio"]')
    expect(themeButtons.length).toBe(3)
    themeButtons.forEach((button) => {
      expect(button.className).toContain("min-h-[44px]")
    })
  })
})

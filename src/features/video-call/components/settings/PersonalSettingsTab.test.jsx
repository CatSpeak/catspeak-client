// @vitest-environment happy-dom
import React, { act } from "react"
import { createRoot } from "react-dom/client"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

globalThis.IS_REACT_ACT_ENVIRONMENT = true

const harness = vi.hoisted(() => ({
  context: null,
}))

vi.mock("@/features/video-call/context/GlobalVideoCallProvider", () => ({
  useGlobalVideoCall: () => harness.context,
}))

vi.mock("@/shared/context/LanguageContext", () => ({
  useLanguage: () => ({
    t: {
      rooms: {
        videoCall: {
          general: {
            receiveSystemMsgs: "Receive system notifications",
            receiveSystemMsgsDesc: "System desc",
            joinLeaveSound: "Join / leave sound alert",
            joinLeaveSoundDesc: "Sound desc",
            autoPiP: "Auto-open floating window (PiP)",
            autoPiPDesc: "Auto PiP desc",
            autoPiPPermissionDenied:
              "Automatic PiP on tab switch is blocked by your browser.",
          },
          screenShareMode: {
            settingTitle: "Optimize screen sharing",
            settingDesc: "Mode desc",
          },
        },
      },
    },
  }),
}))

import PersonalSettingsTab from "./PersonalSettingsTab"

describe("PersonalSettingsTab Auto-PiP preference", () => {
  let container
  let root
  let originalPermissions

  beforeEach(() => {
    originalPermissions = navigator.permissions
    harness.context = {
      joinLeaveSound: false,
      setJoinLeaveSound: vi.fn(),
      screenShareVideoMode: false,
      setScreenShareVideoMode: vi.fn(),
      autoPiP: true,
      setAutoPiP: vi.fn(),
    }

    container = document.createElement("div")
    document.body.appendChild(container)
    root = createRoot(container)
  })

  afterEach(() => {
    act(() => root.unmount())
    container.remove()
    delete window.documentPictureInPicture
    Object.defineProperty(navigator, "permissions", {
      configurable: true,
      value: originalPermissions,
    })
  })

  it("hides the Auto-PiP row when documentPictureInPicture is unavailable", async () => {
    delete window.documentPictureInPicture

    await act(async () => {
      root.render(
        <PersonalSettingsTab
          receiveSystemMsgs={true}
          setReceiveSystemMsgs={vi.fn()}
        />,
      )
    })

    expect(container.textContent).not.toContain("Auto-open floating window (PiP)")
    expect(container.querySelectorAll('input[type="checkbox"]')).toHaveLength(3)
  })

  it("renders Auto-PiP toggle when supported and calls setAutoPiP on change", async () => {
    window.documentPictureInPicture = {}
    Object.defineProperty(navigator, "permissions", {
      configurable: true,
      value: {
        query: vi.fn().mockResolvedValue({ state: "granted", onchange: null }),
      },
    })

    await act(async () => {
      root.render(
        <PersonalSettingsTab
          receiveSystemMsgs={true}
          setReceiveSystemMsgs={vi.fn()}
        />,
      )
    })

    expect(container.textContent).toContain("Auto-open floating window (PiP)")
    const checkboxes = container.querySelectorAll('input[type="checkbox"]')
    expect(checkboxes).toHaveLength(4)

    const autoPiPCheckbox = checkboxes[3]
    expect(autoPiPCheckbox.checked).toBe(true)

    await act(async () => {
      autoPiPCheckbox.click()
    })

    expect(harness.context.setAutoPiP).toHaveBeenCalledWith(false)
    expect(container.textContent).not.toContain(
      "Automatic PiP on tab switch is blocked by your browser.",
    )
  })

  it("shows inline warning note when automatic-picture-in-picture permission is denied", async () => {
    window.documentPictureInPicture = {}
    const status = { state: "prompt", onchange: null }
    Object.defineProperty(navigator, "permissions", {
      configurable: true,
      value: {
        query: vi.fn().mockResolvedValue(status),
      },
    })

    await act(async () => {
      root.render(
        <PersonalSettingsTab
          receiveSystemMsgs={true}
          setReceiveSystemMsgs={vi.fn()}
        />,
      )
    })

    expect(container.textContent).not.toContain(
      "Automatic PiP on tab switch is blocked by your browser.",
    )

    await act(async () => {
      status.state = "denied"
      status.onchange?.()
    })

    expect(container.textContent).toContain(
      "Automatic PiP on tab switch is blocked by your browser.",
    )
  })
})

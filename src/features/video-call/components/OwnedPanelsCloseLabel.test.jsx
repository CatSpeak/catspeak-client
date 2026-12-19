// @vitest-environment happy-dom
import React, { act } from "react"
import { createRoot } from "react-dom/client"
import { afterEach, describe, expect, it, vi } from "vitest"

globalThis.IS_REACT_ACT_ENVIRONMENT = true

vi.mock("@/shared/context/LanguageContext", () => ({
  useLanguage: () => ({
    language: "vi",
    t: {
      // RC-12: the real locale files expose `close` at the root of `common.js`,
      // never under `t.common.close`.
      close: "Close",
      common: { close: "Legacy common close" },
      rooms: {
        avatarPicker: { title: "Meeting Avatar" },
        videoCall: {
          backgroundsAndEffects: "Backgrounds and effects",
          reconnect: "Troubleshoot connection",
        },
      },
    },
  }),
}))

vi.mock("@/features/video-call/context/GlobalVideoCallProvider", () => ({
  useGlobalVideoCall: () => ({ room: null, lkRoom: null, setShowTroubleshoot: vi.fn() }),
}))

vi.mock("@/features/video-call/components/MeetingAvatarPicker", () => ({
  default: () => <div>avatar-picker</div>,
}))

vi.mock("@/features/video-call/components/VirtualBackgroundPicker", () => ({
  default: () => <div>backgrounds</div>,
}))

vi.mock("@/features/video-call/components/BeautyPicker", () => ({
  default: () => <div>beauty</div>,
}))

vi.mock("@/shared/hooks/usePlanFeatures", () => ({
  usePlanFeatures: () => ({ hasFeature: () => false, isPro: false }),
}))

vi.mock("@/features/video-call/utils/roomTypeHelpers", () => ({
  isBeautyFilterSupported: () => false,
}))

vi.mock("@/shared/components/ui/navigation", () => ({
  Tabs: () => <div>tabs</div>,
  TabContent: ({ children }) => <div>{children}</div>,
}))

import AvatarUrlPicker from "./AvatarUrlPicker"
import BackgroundsAndEffectsPanel from "./BackgroundsAndEffectsPanel"
import TroubleshootPanel from "./TroubleshootPanel"

let container
let root

afterEach(async () => {
  await act(async () => {
    root?.unmount()
  })
  container?.remove()
  root = null
  container = null
})

const mount = async (element) => {
  container = document.createElement("div")
  document.body.appendChild(container)
  root = createRoot(container)
  await act(async () => {
    root.render(element)
  })
  const closeButton = [...container.querySelectorAll("button")].find(
    (node) => node.getAttribute("aria-label") !== null,
  )
  return { container, closeButton }
}

describe("RC-12: owned side panels resolve the root `t.close` label", () => {
  it("AvatarUrlPicker uses t.close for the close button", async () => {
    const { closeButton } = await mount(<AvatarUrlPicker onClose={vi.fn()} />)

    expect(closeButton).toBeTruthy()
    expect(closeButton.getAttribute("aria-label")).toBe("Close")
    expect(closeButton.getAttribute("title")).toBe("Close")
  })

  it("BackgroundsAndEffectsPanel uses t.close for the close button", async () => {
    const { closeButton } = await mount(
      <BackgroundsAndEffectsPanel onClose={vi.fn()} />,
    )

    expect(closeButton).toBeTruthy()
    expect(closeButton.getAttribute("aria-label")).toBe("Close")
    expect(closeButton.getAttribute("title")).toBe("Close")
  })

  it("TroubleshootPanel uses t.close for the close button", async () => {
    const { closeButton } = await mount(<TroubleshootPanel onClose={vi.fn()} />)

    expect(closeButton).toBeTruthy()
    expect(closeButton.getAttribute("aria-label")).toBe("Close")
    expect(closeButton.getAttribute("title")).toBe("Close")
  })

  it("never leaks the undefined legacy-path fallback into the aria-label", async () => {
    const { container: node } = await mount(<AvatarUrlPicker onClose={vi.fn()} />)

    expect(node.innerHTML).not.toContain("Legacy common close")
  })
})

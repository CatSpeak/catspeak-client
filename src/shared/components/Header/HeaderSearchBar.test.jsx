// @vitest-environment happy-dom
import React, { act } from "react"
import { createRoot } from "react-dom/client"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { translations } from "@/shared/i18n"

globalThis.IS_REACT_ACT_ENVIRONMENT = true

const langState = vi.hoisted(() => ({ language: "vi", t: null }))

vi.mock("framer-motion", () => {
  const MOTION_KEYS = new Set([
    "initial",
    "animate",
    "exit",
    "transition",
    "whileHover",
    "whileTap",
  ])
  const createMotionComponent = (tag) =>
    React.forwardRef(({ children, ...props }, ref) => {
      const domProps = Object.fromEntries(
        Object.entries(props).filter(([k]) => !MOTION_KEYS.has(k)),
      )
      return React.createElement(tag, { ref, ...domProps }, children)
    })
  return {
    AnimatePresence: ({ children }) => <>{children}</>,
    motion: new Proxy(
      {},
      {
        get: (_, key) =>
          createMotionComponent(typeof key === "string" ? key : "div"),
      },
    ),
  }
})

vi.mock("react-router-dom", () => ({
  useSearchParams: () => [new URLSearchParams(), vi.fn()],
  useNavigate: () => vi.fn(),
  useLocation: () => ({ pathname: "/vi/community" }),
  useParams: () => ({ lang: langState.language }),
}))

vi.mock("@/shared/context/LanguageContext", () => ({
  useLanguage: () => ({
    language: langState.language,
    t: langState.t,
  }),
}))

vi.mock("@/store/api/roomsApi", () => ({
  useGetRoomsQuery: () => ({
    data: { items: [] },
    isFetching: false,
  }),
}))

import HeaderSearchBar from "./HeaderSearchBar"

describe("HeaderSearchBar i18n (M3B)", () => {
  let container
  let root

  beforeEach(() => {
    container = document.createElement("div")
    document.body.appendChild(container)
    root = createRoot(container)
  })

  afterEach(() => {
    act(() => root.unmount())
    container.remove()
    document.body.innerHTML = ""
  })

  it.each(["vi", "en", "ja", "zh"])(
    "localizes mobile back/close and desktop close buttons with real translations[%s]",
    async (lang) => {
      langState.language = lang
      langState.t = translations[lang]

      await act(async () => {
        root.render(<HeaderSearchBar />)
      })

      const triggerBtn = container.querySelector("button")
      expect(triggerBtn).toBeTruthy()

      await act(async () => {
        triggerBtn.dispatchEvent(new MouseEvent("click", { bubbles: true }))
      })

      const mobileBackBtn = document.body.querySelector(".md\\:hidden button")
      expect(mobileBackBtn).toBeTruthy()
      expect(mobileBackBtn.getAttribute("aria-label")).toBe(translations[lang].back)
      expect(mobileBackBtn.getAttribute("title")).toBe(translations[lang].close)

      const desktopCloseBtn = document.body.querySelector(".hidden.md\\:block button")
      expect(desktopCloseBtn).toBeTruthy()
      expect(desktopCloseBtn.getAttribute("title")).toBe(translations[lang].close)
      expect(desktopCloseBtn.getAttribute("aria-label")).toBe(translations[lang].close)

      if (lang !== "en") {
        expect(mobileBackBtn.getAttribute("aria-label")).not.toBe("Back")
        expect(mobileBackBtn.getAttribute("title")).not.toBe("Close")
        expect(desktopCloseBtn.getAttribute("title")).not.toBe("Close (Esc)")
        expect(desktopCloseBtn.getAttribute("aria-label")).not.toBe("Close search")
      }
    },
  )
})

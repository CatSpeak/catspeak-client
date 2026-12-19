// @vitest-environment happy-dom
import React, { act } from "react"
import { createRoot } from "react-dom/client"
import { beforeEach, describe, expect, it, vi } from "vitest"
import CommunitySwitcher from "./CommunitySwitcher"

vi.mock("react-router-dom", () => ({
  useParams: () => ({ lang: "vi" }),
  useLocation: () => ({ pathname: "/vi/community" }),
}))

vi.mock("@/shared/context/LanguageContext", () => ({
  useLanguage: () => ({
    t: {
      header: {
        whichLanguagePrompt: "Bạn muốn học ngôn ngữ nào?",
        soon: "Sắp ra mắt",
        countries: {
          china: "Trung Quốc",
          english: "Anh",
          japan: "Nhật Bản",
          vietnam: "Việt Nam",
        },
      },
    },
  }),
}))

describe("CommunitySwitcher", () => {
  beforeEach(() => {
    localStorage.clear()
  })

  it("shows the language prompt on xl+ and highlights the active dropdown option", () => {
    const container = document.createElement("div")
    const root = createRoot(container)

    act(() => {
      root.render(<CommunitySwitcher />)
    })

    const trigger = container.querySelector('button[aria-haspopup="listbox"]')
    expect(trigger).toBeTruthy()
    expect(trigger.textContent).toContain("Bạn muốn học ngôn ngữ nào?")
    expect(trigger.textContent).toContain("Việt Nam")
    expect(trigger.innerHTML).toContain("hidden xl:inline")

    act(() => {
      trigger.click()
    })

    const options = [...container.querySelectorAll('[role="option"]')]
    expect(options.length).toBeGreaterThanOrEqual(4)
    const activeOption = options.find(
      (opt) => opt.getAttribute("aria-selected") === "true",
    )
    expect(activeOption).toBeTruthy()
    expect(activeOption.textContent).toContain("Việt Nam")
    expect(activeOption.className).toContain("bg-[#FDF2F2]")

    act(() => {
      root.unmount()
    })
  })
})

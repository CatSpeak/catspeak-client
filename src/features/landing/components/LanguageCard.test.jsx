// @vitest-environment happy-dom
import React, { act } from "react"
import { createRoot } from "react-dom/client"
import { beforeEach, describe, expect, it, vi } from "vitest"
import LanguageCard from "./LanguageCard"

const { navigateMock } = vi.hoisted(() => ({ navigateMock: vi.fn() }))

vi.mock("react-router-dom", () => ({
  useNavigate: () => navigateMock,
}))

vi.mock("@/shared/context/LanguageContext.jsx", () => ({
  useLanguage: () => ({
    t: {
      header: {
        whichLanguagePrompt: "Bạn muốn học ngôn ngữ nào?",
        enterCommunity: "Vào cộng đồng {{language}}",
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

vi.mock("@/shared/context/ThemeContext", () => ({
  useTheme: () => ({ isDark: false }),
}))

describe("LanguageCard", () => {
  beforeEach(() => {
    navigateMock.mockClear()
    localStorage.clear()
  })

  it("selects a language on click and navigates only when clicking the arrow button", () => {
    const container = document.createElement("div")
    const root = createRoot(container)

    act(() => {
      root.render(<LanguageCard />)
    })

    expect(container.textContent).toContain("Bạn muốn học ngôn ngữ nào?")

    const buttons = [...container.querySelectorAll("button")]
    const vietnamBtn = buttons.find((btn) =>
      btn.textContent?.includes("Việt Nam"),
    )
    expect(vietnamBtn).toBeTruthy()
    expect(vietnamBtn.getAttribute("aria-pressed")).toBe("false")

    act(() => {
      vietnamBtn.click()
    })

    expect(vietnamBtn.getAttribute("aria-pressed")).toBe("true")
    expect(localStorage.getItem("communityLanguage")).toBe("vi")
    expect(navigateMock).not.toHaveBeenCalled()

    const proceedBtn = container.querySelector(
      'button[aria-label="Vào cộng đồng Việt Nam"]',
    )
    expect(proceedBtn).toBeTruthy()

    act(() => {
      proceedBtn.click()
    })

    expect(navigateMock).toHaveBeenCalledTimes(1)
    expect(navigateMock).toHaveBeenCalledWith("/vi/community")

    act(() => {
      root.unmount()
    })
  })
})

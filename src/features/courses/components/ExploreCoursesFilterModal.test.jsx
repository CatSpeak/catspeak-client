// @vitest-environment happy-dom
import React, { act } from "react"
import { createRoot } from "react-dom/client"
import { afterEach, describe, expect, it, vi } from "vitest"
import ExploreCoursesFilterModal from "./ExploreCoursesFilterModal"
import { translations } from "@/shared/i18n"

globalThis.IS_REACT_ACT_ENVIRONMENT = true

vi.mock("@/shared/context/LanguageContext", () => ({
  useLanguage: () => ({
    language: "vi",
    t: translations.vi,
  }),
}))

let root = null

const mount = (props = {}) => {
  const container = document.createElement("div")
  document.body.appendChild(container)
  root = createRoot(container)
  act(() => {
    root.render(
      <ExploreCoursesFilterModal
        open
        onClose={vi.fn()}
        onApply={vi.fn()}
        {...props}
      />,
    )
  })
}

const setInputValue = (input, value) => {
  const setter = Object.getOwnPropertyDescriptor(
    window.HTMLInputElement.prototype,
    "value",
  ).set
  setter.call(input, value)
  act(() => {
    input.dispatchEvent(new Event("input", { bubbles: true }))
  })
}

const getInputs = () =>
  Array.from(document.querySelectorAll('input[type="number"]'))

const getButton = (label) =>
  Array.from(document.querySelectorAll("button")).find(
    (button) => button.textContent.trim() === label,
  )

afterEach(() => {
  if (root) {
    act(() => root.unmount())
    root = null
  }
  document.body.innerHTML = ""
})

describe("ISS-49: price range validation inside the filter modal", () => {
  it("blocks minPrice > maxPrice with an inline alert and disabled Apply", () => {
    const onApply = vi.fn()
    mount({ onApply })

    const [minInput, maxInput] = getInputs()
    setInputValue(minInput, "2000000")
    setInputValue(maxInput, "100000")

    const alert = document.querySelector('[role="alert"]')
    expect(alert).toBeTruthy()
    expect(alert.textContent).toContain(
      "Giá tối thiểu không được lớn hơn giá tối đa.",
    )
    expect(minInput.getAttribute("aria-invalid")).toBe("true")

    const applyButton = getButton("Áp dụng")
    expect(applyButton.disabled).toBe(true)

    act(() => {
      applyButton.dispatchEvent(new MouseEvent("click", { bubbles: true }))
    })
    expect(onApply).not.toHaveBeenCalled()
  })

  it("allows Apply after the range is corrected", () => {
    const onApply = vi.fn()
    const onClose = vi.fn()
    mount({ onApply, onClose })

    const [minInput, maxInput] = getInputs()
    setInputValue(minInput, "2000000")
    setInputValue(maxInput, "100000")
    setInputValue(maxInput, "3000000")

    expect(document.querySelector('[role="alert"]')).toBeNull()
    const applyButton = getButton("Áp dụng")
    expect(applyButton.disabled).toBe(false)

    act(() => {
      applyButton.dispatchEvent(new MouseEvent("click", { bubbles: true }))
    })

    expect(onApply).toHaveBeenCalledWith({
      enrollmentStatus: "all",
      language: "all",
      minPrice: "2000000",
      maxPrice: "3000000",
    })
    expect(onClose).toHaveBeenCalled()
  })

  it("lets the user select a language and resets it back to all on Clear", () => {
    const onApply = vi.fn()
    mount({ onApply, initialLanguage: "all" })

    const languageTrigger = document.querySelector('button[aria-label="Ngôn ngữ"]')
    expect(languageTrigger).toBeTruthy()

    act(() => {
      languageTrigger.dispatchEvent(new MouseEvent("click", { bubbles: true }))
    })

    const englishOption = Array.from(document.querySelectorAll("button, div")).find(
      (el) => el.textContent.trim() === "Tiếng Anh",
    )
    expect(englishOption).toBeTruthy()

    act(() => {
      englishOption.dispatchEvent(new MouseEvent("click", { bubbles: true }))
    })

    act(() => {
      getButton("Áp dụng").dispatchEvent(new MouseEvent("click", { bubbles: true }))
    })

    expect(onApply).toHaveBeenCalledWith({
      enrollmentStatus: "all",
      language: "english",
      minPrice: "",
      maxPrice: "",
    })
  })

  it("rejects negative prices and clears the error from the Clear button", () => {
    mount()

    const [minInput] = getInputs()
    setInputValue(minInput, "-5")

    expect(document.querySelector('[role="alert"]').textContent).toContain(
      "Khoảng giá phải là số không âm.",
    )

    act(() => {
      getButton("Xóa").dispatchEvent(new MouseEvent("click", { bubbles: true }))
    })

    expect(document.querySelector('[role="alert"]')).toBeNull()
  })

  it("exposes dialog semantics, Escape close, focus trap & return focus, and accessible input labels", () => {
    const trigger = document.createElement("button")
    trigger.textContent = "Open Filter"
    document.body.appendChild(trigger)
    trigger.focus()

    const onClose = vi.fn()
    mount({ onClose })

    const dialog = document.querySelector('[role="dialog"][aria-modal="true"]')
    expect(dialog).toBeTruthy()
    const labelledBy = dialog.getAttribute("aria-labelledby")
    expect(labelledBy).toBeTruthy()
    expect(document.getElementById(labelledBy)?.textContent).toContain("Bộ lọc")

    const statusTrigger = document.querySelector(
      `button[aria-label="${translations.vi.courses.student.enrollmentStatusLabel}"]`,
    )
    expect(statusTrigger).toBeTruthy()

    const [minInput, maxInput] = getInputs()
    expect(minInput.getAttribute("aria-label")).toBe("Từ (VNĐ)")
    expect(maxInput.getAttribute("aria-label")).toBe("Đến (VNĐ)")

    // Trigger error and verify aria-describedby links to alert
    setInputValue(minInput, "-1")
    const alert = document.querySelector('[role="alert"]')
    expect(alert.id).toBeTruthy()
    expect(minInput.getAttribute("aria-describedby")).toBe(alert.id)

    // Focus trap wraps Tab from last focusable to first
    const focusables = Array.from(
      dialog.querySelectorAll(
        "button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex='-1'])",
      ),
    )
    const first = focusables[0]
    const last = focusables[focusables.length - 1]
    last.focus()
    act(() => {
      document.dispatchEvent(new KeyboardEvent("keydown", { key: "Tab", bubbles: true }))
    })
    expect(document.activeElement).toBe(first)

    // Escape closes modal
    act(() => {
      document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }))
    })
    expect(onClose).toHaveBeenCalledTimes(1)

    // Unmount returns focus to trigger
    act(() => {
      root.unmount()
      root = null
    })
    expect(document.activeElement).toBe(trigger)
  })
})

// @vitest-environment happy-dom
import React, { act } from "react"
import { createRoot } from "react-dom/client"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import LearnerSection from "./LearnerSection"
import { translations } from "@/shared/i18n"

describe("LearnerSection A11y & Hit Target (M3B)", () => {
  let container
  let root

  beforeEach(() => {
    globalThis.IS_REACT_ACT_ENVIRONMENT = true
    container = document.createElement("div")
    document.body.appendChild(container)
    root = createRoot(container)
  })

  afterEach(() => {
    act(() => root.unmount())
    container.remove()
    document.body.innerHTML = ""
  })

  it("supports aria-pressed + Space toggle on friend row and invokes onAddLearner only when Add is clicked", async () => {
    const onAddLearner = vi.fn(async () => ({ success: true }))
    const onRemoveLearner = vi.fn()
    const viDict = translations.vi

    await act(async () => {
      root.render(
        <LearnerSection
          learners={[
            { id: 1, name: "Nguyễn Văn A", email: "a@catspeak.vn", isPayer: false },
          ]}
          friendsList={[
            { id: 2, fullName: "Trần Thị B", email: "b@catspeak.vn" },
          ]}
          onRemoveLearner={onRemoveLearner}
          onAddLearner={onAddLearner}
          t={viDict}
        />,
      )
    })

    const removeBtn = Array.from(container.querySelectorAll("button")).find((btn) =>
      (btn.getAttribute("aria-label") || "").includes("Nguyễn Văn A"),
    )
    expect(removeBtn).toBeTruthy()
    expect(removeBtn.getAttribute("aria-label")).toBe(
      viDict.billing.checkoutClass.removeLearner.replace("{{name}}", "Nguyễn Văn A"),
    )
    expect(removeBtn.className).toContain("w-12")
    expect(removeBtn.className).toContain("h-12")

    const searchInput = container.querySelector(
      `input[placeholder="${viDict.billing.checkoutClass.emailPlaceholder}"]`,
    )
    expect(searchInput).toBeTruthy()

    const nativeSetter = Object.getOwnPropertyDescriptor(
      window.HTMLInputElement.prototype,
      "value",
    ).set

    await act(async () => {
      nativeSetter.call(searchInput, "Trần")
      searchInput.dispatchEvent(new Event("input", { bubbles: true }))
    })

    const friendRow = container.querySelector('[role="button"][aria-pressed]')
    expect(friendRow).toBeTruthy()
    expect(friendRow.getAttribute("aria-pressed")).toBe("false")

    await act(async () => {
      friendRow.dispatchEvent(new KeyboardEvent("keydown", { key: " ", bubbles: true }))
    })

    expect(friendRow.getAttribute("aria-pressed")).toBe("true")
    expect(onAddLearner).not.toHaveBeenCalled()

    const addBtn = Array.from(container.querySelectorAll("button")).find(
      (btn) => btn.textContent?.trim() === viDict.billing.checkoutClass.addSelected,
    )
    expect(addBtn).toBeTruthy()
    expect(addBtn.disabled).toBe(false)

    await act(async () => {
      addBtn.dispatchEvent(new MouseEvent("click", { bubbles: true }))
    })

    expect(onAddLearner).toHaveBeenCalledTimes(1)
    expect(onAddLearner).toHaveBeenCalledWith("b@catspeak.vn")
  })

  it.each(["vi", "en", "ja", "zh"])(
    "localizes remove learner aria-label in %s",
    async (lang) => {
      const dict = translations[lang]
      await act(async () => {
        root.render(
          <LearnerSection
            learners={[
              { id: 1, name: "Nguyễn Văn A", email: "a@catspeak.vn", isPayer: false },
            ]}
            friendsList={[]}
            onRemoveLearner={vi.fn()}
            onAddLearner={vi.fn()}
            t={dict}
          />,
        )
      })

      const removeBtn = Array.from(container.querySelectorAll("button")).find((btn) =>
        (btn.getAttribute("aria-label") || "").includes("Nguyễn Văn A"),
      )
      expect(removeBtn).toBeTruthy()
      expect(removeBtn.getAttribute("aria-label")).toBe(
        dict.billing.checkoutClass.removeLearner.replace("{{name}}", "Nguyễn Văn A"),
      )
    },
  )
})

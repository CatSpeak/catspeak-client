// @vitest-environment happy-dom
import React, { act } from "react"
import { createRoot } from "react-dom/client"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import VoucherUsagesModal from "./VoucherUsagesModal"
import { translations } from "@/shared/i18n"

const mockState = {
  language: "en",
  t: translations.en,
}

vi.mock("@/shared/context/LanguageContext", () => ({
  useLanguage: () => ({
    language: mockState.language,
    t: mockState.t,
  }),
}))

vi.mock("../api/vouchersApi", () => ({
  useGetVoucherUsagesQuery: () => ({
    data: { data: [] },
    isLoading: false,
    isError: false,
    refetch: vi.fn(),
  }),
}))

describe("VoucherUsagesModal A11y (M3B)", () => {
  let container
  let root

  beforeEach(() => {
    globalThis.IS_REACT_ACT_ENVIRONMENT = true
    container = document.createElement("div")
    document.body.appendChild(container)
    root = createRoot(container)
    mockState.language = "en"
    mockState.t = translations.en
  })

  afterEach(() => {
    act(() => root.unmount())
    container.remove()
    document.body.innerHTML = ""
  })

  it.each(["vi", "en", "ja", "zh"])(
    "exposes dialog semantics, localized closeDialog aria-label, and closes on Escape in %s",
    async (lang) => {
      mockState.language = lang
      mockState.t = translations[lang]
      const onClose = vi.fn()
      await act(async () => {
        root.render(
          <VoucherUsagesModal
            isOpen
            voucherId={12}
            voucher={{ id: 12, code: "CAT50" }}
            onClose={onClose}
          />,
        )
      })

      const dialog = document.body.querySelector('[role="dialog"][aria-modal="true"]')
      expect(dialog).toBeTruthy()
      const labelledBy = dialog.getAttribute("aria-labelledby")
      expect(labelledBy).toBeTruthy()
      expect(document.getElementById(labelledBy)?.textContent).toBeTruthy()

      const closeBtn = Array.from(dialog.querySelectorAll("button")).find(
        (btn) => btn.getAttribute("aria-label") === translations[lang].common.closeDialog,
      )
      expect(closeBtn).toBeTruthy()

      await act(async () => {
        document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }))
      })
      expect(onClose).toHaveBeenCalledTimes(1)
    },
  )
})

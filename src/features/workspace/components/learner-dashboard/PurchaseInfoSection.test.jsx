// @vitest-environment happy-dom
import React, { act } from "react"
import { createRoot } from "react-dom/client"
import { beforeEach, describe, expect, it, vi } from "vitest"
import viCommon from "@/shared/i18n/locales/vi/common"
import enCommon from "@/shared/i18n/locales/en/common"
import jaCommon from "@/shared/i18n/locales/ja/common"
import zhCommon from "@/shared/i18n/locales/zh/common"
import PurchaseInfoSection from "./PurchaseInfoSection"

const mocks = vi.hoisted(() => ({
  navigate: vi.fn(),
  language: "vi",
  t: {},
}))

vi.mock("react-router-dom", async (importOriginal) => ({
  ...(await importOriginal()),
  useNavigate: () => mocks.navigate,
}))

vi.mock("@/shared/context/LanguageContext", () => ({
  useLanguage: () => ({ language: mocks.language, t: mocks.t }),
}))

const render = () => {
  const container = document.createElement("div")
  const root = createRoot(container)
  act(() => {
    root.render(
      <PurchaseInfoSection
        data={{
          subscription: {},
          rewards: {},
          paymentHistory: {},
          vipPackagesBought: 0,
        }}
      />,
    )
  })
  return container
}

describe("ISS-13: learner dashboard 'Đổi ưu đãi' CTA", () => {
  beforeEach(() => {
    mocks.navigate.mockClear()
    mocks.language = "vi"
    mocks.t = viCommon
  })

  it("navigates to /workspace/points-and-offers", () => {
    const container = render()

    const redeem = [...container.querySelectorAll("button")].find((button) =>
      button.textContent.includes("Đổi ưu đãi"),
    )
    expect(redeem).toBeTruthy()

    act(() => {
      redeem.dispatchEvent(new MouseEvent("click", { bubbles: true }))
    })

    expect(mocks.navigate).toHaveBeenCalledWith("/workspace/points-and-offers")
  })

  it("renders 4-locale subscription status without leaking raw 'No Subscription'", () => {
    const dicts = { vi: viCommon, en: enCommon, ja: jaCommon, zh: zhCommon }
    for (const [lang, dict] of Object.entries(dicts)) {
      mocks.language = lang
      mocks.t = dict
      const container = document.createElement("div")
      const root = createRoot(container)
      act(() => {
        root.render(
          <PurchaseInfoSection
            data={{
              subscription: {
                isActive: true,
                planName: "No Subscription",
                planNameEn: "No Subscription",
              },
              rewards: { vouchersCount: 0, rewardPoints: 0 },
              paymentHistory: {},
              vipPackagesBought: 0,
            }}
          />,
        )
      })
      expect(container.textContent).not.toContain("No Subscription")
      expect(container.textContent).toContain(dict.learnerDashboard.purchases.statusNoSubscription)
      expect(container.textContent).toContain(dict.learnerDashboard.purchases.freeTier)
      if (lang === "ja" || lang === "zh") {
        expect(container.textContent).not.toContain("ĐANG KÍCH HOẠT")
        expect(container.textContent).not.toContain("NO SUBSCRIPTION")
      }
      act(() => root.unmount())
    }
  })
})

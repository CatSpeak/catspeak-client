// @vitest-environment happy-dom
import React, { act } from "react"
import { createRoot } from "react-dom/client"
import { beforeEach, describe, expect, it, vi } from "vitest"
import viCommon from "@/shared/i18n/locales/vi/common"
import enCommon from "@/shared/i18n/locales/en/common"
import jaCommon from "@/shared/i18n/locales/ja/common"
import zhCommon from "@/shared/i18n/locales/zh/common"
import RecentActivitiesSection from "./RecentActivitiesSection"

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
    root.render(<RecentActivitiesSection activities={[]} />)
  })
  return container
}

describe("ISS-13: learner dashboard recent activities 'Xem tất cả'", () => {
  beforeEach(() => {
    mocks.navigate.mockClear()
    mocks.language = "vi"
    mocks.t = viCommon
  })

  it("opens the home tab timeline instead of the removed activity tab", () => {
    const container = render()

    const viewAll = [...container.querySelectorAll("button")].find((button) =>
      button.textContent.includes("Xem tất cả"),
    )
    expect(viewAll).toBeTruthy()

    act(() => {
      viewAll.dispatchEvent(new MouseEvent("click", { bubbles: true }))
    })

    expect(mocks.navigate).toHaveBeenCalledWith("/workspace/profile?tab=home")
  })

  it("localizes snake_case activity codes like user_login_success across vi, en, ja, zh", () => {
    const dicts = { vi: viCommon, en: enCommon, ja: jaCommon, zh: zhCommon }
    for (const [lang, dict] of Object.entries(dicts)) {
      mocks.language = lang
      mocks.t = dict
      const container = document.createElement("div")
      const root = createRoot(container)
      act(() => {
        root.render(
          <RecentActivitiesSection
            activities={[
              {
                id: "1",
                type: "user_login_success",
                activityKey: "user_login_success",
                titleVi: "user_login_success",
                titleEn: "user_login_success",
                timeAgoVi: "Gần đây",
                timeAgoEn: "",
                occurredAt: new Date(Date.now() - 5 * 60 * 1000).toISOString(),
              },
            ]}
          />,
        )
      })
      expect(container.textContent).not.toContain("user_login_success")
      expect(container.textContent).toContain(
        dict.learnerDashboard.recentActivities.eventTitles.user_login_success,
      )
      if (lang === "ja" || lang === "zh") {
        expect(container.textContent).not.toContain("Hoạt động gần đây")
        expect(container.textContent).not.toContain("Gần đây")
      }
      act(() => root.unmount())
    }
  })
})

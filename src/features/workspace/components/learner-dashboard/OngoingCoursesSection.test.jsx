// @vitest-environment happy-dom
import React from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { describe, expect, it, vi } from "vitest"
import OngoingCoursesSection from "./OngoingCoursesSection"
import viCommon from "@/shared/i18n/locales/vi/common"
import enCommon from "@/shared/i18n/locales/en/common"
import jaCommon from "@/shared/i18n/locales/ja/common"
import zhCommon from "@/shared/i18n/locales/zh/common"

const mockState = {
  language: "vi",
  t: viCommon,
}

vi.mock("react-router-dom", () => ({
  useNavigate: () => vi.fn(),
}))

vi.mock("@/shared/context/LanguageContext", () => ({
  useLanguage: () => ({ language: mockState.language, t: mockState.t }),
}))

describe("OngoingCoursesSection 4-locale & accurate empty copy (M3B)", () => {
  it.each([
    ["vi", viCommon],
    ["en", enCommon],
    ["ja", jaCommon],
    ["zh", zhCommon],
  ])("renders non-misleading empty courses state in %s", (lang, commonDict) => {
    mockState.language = lang
    mockState.t = commonDict

    const html = renderToStaticMarkup(<OngoingCoursesSection courses={[]} />)
    expect(html).toContain(commonDict.learnerDashboard.ongoingCourses.empty)
    expect(html).not.toContain("Bạn chưa tham gia khóa học nào")
  })
})

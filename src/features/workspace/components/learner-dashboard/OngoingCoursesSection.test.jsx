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

  it("shows an ended badge instead of a continue link for FINISHED/ARCHIVED classes", () => {
    mockState.language = "vi"
    mockState.t = viCommon

    const baseCourse = {
      id: 1,
      title: "Lớp đã kết thúc",
      progressPercent: 100,
      learnedDuration: "12h",
      targetUrl: "/workspace/learning/class/9",
    }

    const finishedHtml = renderToStaticMarkup(
      <OngoingCoursesSection
        courses={[{ ...baseCourse, classStatus: "FINISHED" }]}
      />,
    )
    expect(finishedHtml).not.toContain(viCommon.learnerDashboard.ongoingCourses.continue)
    expect(finishedHtml).not.toContain('href="/workspace/learning/class/9"')
    expect(finishedHtml).toContain("Đã kết thúc")

    const archivedHtml = renderToStaticMarkup(
      <OngoingCoursesSection
        courses={[{ ...baseCourse, classStatus: "ARCHIVED" }]}
      />,
    )
    expect(archivedHtml).not.toContain(viCommon.learnerDashboard.ongoingCourses.continue)
    expect(archivedHtml).toContain("Đã lưu trữ")
  })
})

// @vitest-environment happy-dom
import React from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { describe, expect, it, vi } from "vitest"
import viCourses from "@/shared/i18n/locales/vi/courses"
import PersonalInfoCard from "./PersonalInfoCard"

vi.mock("@/shared/context/LanguageContext", () => ({
  useLanguage: () => ({ language: "vi" }),
}))

vi.mock("@/store/api/instructorApi", () => ({
  useUpdateInstructorBasicInfoMutation: () => [vi.fn(), { isLoading: false }],
}))

describe("PersonalInfoCard localization", () => {
  it("renders nationality and native language in Vietnamese instead of raw English values", () => {
    const html = renderToStaticMarkup(
      <PersonalInfoCard
        profile={{
          fullName: "Cô Linh Phương",
          nationality: "Vietnam",
          nativeLanguage: "Vietnamese",
          address: "Hà Nội",
          introduction: "Xin chào",
        }}
        t={{ courses: viCourses }}
      />,
    )

    expect(html).toContain("Việt Nam")
    expect(html).toContain("Tiếng Việt")
    expect(html).not.toContain(">Vietnam<")
    expect(html).not.toContain(">Vietnamese<")
  })
})

// @vitest-environment happy-dom
import React from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { describe, expect, it, vi } from "vitest"
import QuizStatusBadge from "./QuizStatusBadge"
import viCourses from "@/shared/i18n/locales/vi/courses"

vi.mock("@/shared/context/LanguageContext", () => ({
  useLanguage: () => ({ language: "vi", t: { courses: viCourses } }),
}))

describe("QuizStatusBadge (M3B Expired Precedence & Valid Tailwind Token)", () => {
  it("renders Expired badge when status is Closed even if openTime is in the future and omits text-red-655", () => {
    const futureOpen = new Date(Date.now() + 2 * 24 * 60 * 60 * 1000).toISOString()
    const html = renderToStaticMarkup(
      <QuizStatusBadge
        quiz={{
          id: 1,
          status: "Closed",
          openTime: futureOpen,
        }}
        isCompleted={false}
      />,
    )

    expect(html).toContain(viCourses.grading?.badgeExpired || "HẾT HẠN")
    expect(html).not.toContain("text-red-655")
  })
})

// @vitest-environment happy-dom
import React from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { describe, expect, it, vi } from "vitest"
import viCourses from "@/shared/i18n/locales/vi/courses"
import StudentGradingCard from "./StudentGradingCard"

vi.mock("@/shared/context/LanguageContext", () => ({
  useLanguage: () => ({ language: "vi", t: { courses: viCourses } }),
}))

const baseProps = {
  type: "assignment",
  typeLabel: "Bài tập",
  title: "Assignment 905",
  status: "overdue",
  statusLabel: "Quá hạn",
  deadlineText: "Hạn 01/01/2020",
  actionText: "Nộp muộn",
}

describe("StudentGradingCard overdue action", () => {
  it("enables the CTA for an overdue assignment that still allows late submission", () => {
    const html = renderToStaticMarkup(
      <StudentGradingCard {...baseProps} isActionable onAction={vi.fn()} />,
    )

    expect(html).toContain("Nộp muộn")
    expect(html).not.toMatch(/<button[^>]*disabled/)
  })

  it("disables the CTA for an overdue assignment that no longer accepts submissions", () => {
    const html = renderToStaticMarkup(
      <StudentGradingCard
        {...baseProps}
        actionText="Đã đóng"
        isActionable={false}
        onAction={vi.fn()}
      />,
    )

    expect(html).toContain("Đã đóng")
    expect(html).toMatch(/<button[^>]*disabled/)
  })

  it("right-pads the footer action wrapper to clear the fixed help FAB", () => {
    const html = renderToStaticMarkup(
      <StudentGradingCard {...baseProps} isActionable onAction={vi.fn()} />,
    )

    expect(html).toContain('<div class="pr-12">')
  })
})

describe("W2-FE S8: submitted badge contrast", () => {
  it("uses a WCAG-safe emerald instead of #34CE56 on #DAFFEB", () => {
    const html = renderToStaticMarkup(
      <StudentGradingCard
        {...baseProps}
        status="submitted"
        statusLabel="Đã nộp"
        isActionable
        onAction={vi.fn()}
      />,
    )

    expect(html).toContain("text-emerald-800")
    expect(html).not.toContain("#34CE56")
    expect(html).not.toContain("#DAFFEB")
  })
})

describe("W2-FE S8: submitted badge uses a WCAG-safe emerald", () => {
  it("no longer paints #34CE56 on #DAFFEB", () => {
    const html = renderToStaticMarkup(
      <StudentGradingCard
        {...baseProps}
        status="submitted"
        statusLabel="Đã nộp"
        isActionable
        onAction={vi.fn()}
      />,
    )

    expect(html).toContain("text-emerald-800")
    expect(html).not.toContain("#34CE56")
    expect(html).not.toContain("#DAFFEB")
  })
})

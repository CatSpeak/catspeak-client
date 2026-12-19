// @vitest-environment happy-dom
import React from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { beforeEach, describe, expect, it, vi } from "vitest"

import enCourses from "@/shared/i18n/locales/en/courses"
import jaCourses from "@/shared/i18n/locales/ja/courses"

const languageState = vi.hoisted(() => ({ language: "en", t: {} }))

vi.mock("@/shared/context/LanguageContext", () => ({
  useLanguage: () => languageState,
}))

vi.mock("@/features/courses/components/RoleSwitcher", () => ({
  useRoleOverride: () => ({
    isTeacherProfile: true,
    switchRole: () => {},
    isSwitching: false,
  }),
}))

vi.mock("@/shared/components/ui/navigation/Breadcrumb", () => ({
  default: ({ items }) => (
    <nav>
      {items.map((item) => (
        <span key={item.href}>{item.label}</span>
      ))}
    </nav>
  ),
}))

import LearnerDashboardHeader from "./LearnerDashboardHeader"

const renderHeader = () =>
  renderToStaticMarkup(<LearnerDashboardHeader onRefresh={() => {}} />)

describe("LearnerDashboardHeader i18n", () => {
  beforeEach(() => {
    languageState.language = "en"
    languageState.t = { courses: enCourses }
  })

  it("renders English copy from t.courses.learnerDashboardHeader", () => {
    const html = renderHeader()

    expect(html).toContain("Student Learning Dashboard")
    expect(html).toContain("My Workspace")
    expect(html).toContain("Learning Dashboard")
    expect(html).toContain("Refresh dashboard")
    expect(html).toContain("Teacher Workspace")
    expect(html).not.toContain("Bảng điều khiển học tập")
  })

  it("renders Japanese copy instead of the old isEn ternary", () => {
    languageState.language = "ja"
    languageState.t = { courses: jaCourses }

    const html = renderHeader()

    expect(html).toContain("学生学習ダッシュボード")
    expect(html).toContain("講師ワークスペース")
    expect(html).not.toContain("Student Learning Dashboard")
  })
})

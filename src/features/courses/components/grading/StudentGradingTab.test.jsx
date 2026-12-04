// @vitest-environment happy-dom
import React, { act } from "react"
import { createRoot } from "react-dom/client"
import { MemoryRouter } from "react-router-dom"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import viCourses from "@/shared/i18n/locales/vi/courses"

vi.mock("@/shared/context/LanguageContext", () => ({
  useLanguage: () => ({ language: "vi", t: { courses: viCourses } }),
}))

vi.mock("@/shared/hooks/useTimezone", () => ({
  useTimezone: () => ({ formatDateTime: (v) => String(v || "") }),
}))

vi.mock("../../hooks/useStudentGradingData", () => ({
  useStudentGradingData: () => ({
    activeTab: "pending",
    activeType: "all",
    setStudentPage: vi.fn(),
    handleTabChange: vi.fn(),
    handleTypeChange: vi.fn(),
    isLoading: false,
    isError: false,
    retry: vi.fn(),
    normalizedItems: [],
    visibleItems: [],
    totalItems: 0,
    totalPages: 1,
    activePage: 1,
    STUDENT_PAGE_SIZE: 10,
  }),
}))

import StudentGradingTab from "./StudentGradingTab"

describe("StudentGradingTab dark mode filter badge contrast", () => {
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

  it("uses dark:bg-[#B20514] text-white (never dark:bg-[#FF6B6B] text-white) on activeFilterCount badge", () => {
    act(() => {
      root.render(
        <MemoryRouter>
          <StudentGradingTab id="1" />
        </MemoryRouter>,
      )
    })

    const html = container.innerHTML
    expect(html).toContain("dark:bg-[#B20514] text-white")
    expect(html).not.toContain("dark:bg-[#FF6B6B] text-white")
  })
})

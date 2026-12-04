// @vitest-environment happy-dom
import React, { act } from "react"
import { createRoot } from "react-dom/client"
import { MemoryRouter, Route, Routes } from "react-router-dom"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import viCourses from "@/shared/i18n/locales/vi/courses"

vi.mock("@/store/api/coursesApi", () => ({
  useGetClassDetailQuery: () => ({
    currentData: { id: 1, name: "IELTS 101" },
    isLoading: false,
    isFetching: false,
    error: null,
  }),
  useGetAssignmentByIdQuery: () => ({
    currentData: null,
    isLoading: false,
    isFetching: false,
    error: null,
  }),
  useCreateAssignmentMutation: () => [vi.fn(), { isLoading: false }],
  useUpdateAssignmentMutation: () => [vi.fn(), { isLoading: false }],
}))

vi.mock("@/shared/context/LanguageContext", () => ({
  useLanguage: () => ({ language: "vi", t: { courses: viCourses } }),
}))

vi.mock("@/shared/context/ThemeContext", () => ({
  useTheme: () => ({ isDark: false, resolvedTheme: "light" }),
}))

vi.mock("@/shared/hooks/useTimezone", () => ({
  useTimezone: () => ({ toUtc: (v) => v, fromUtc: (v) => v }),
}))

vi.mock("@tinymce/tinymce-react", () => ({
  Editor: ({ value, onEditorChange }) => (
    <textarea
      aria-label="description"
      value={value || ""}
      onChange={(e) => onEditorChange?.(e.target.value)}
    />
  ),
}))

import CreateAssignmentPage from "./CreateAssignmentPage"

describe("BUG-10 CreateAssignmentPage postToFeed label", () => {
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
  })

  it('displays "Đăng lên bảng tin" and never "Đăng lên giảng đường"', () => {
    act(() => {
      root.render(
        <MemoryRouter initialEntries={["/workspace/courses/class/1/create-assignment"]}>
          <Routes>
            <Route
              path="/workspace/courses/class/:id/create-assignment"
              element={<CreateAssignmentPage />}
            />
          </Routes>
        </MemoryRouter>,
      )
    })

    expect(container.textContent).toContain("Đăng lên bảng tin")
    expect(container.textContent).not.toContain("Đăng lên giảng đường")
  })
})

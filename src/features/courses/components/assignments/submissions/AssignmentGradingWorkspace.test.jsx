// @vitest-environment happy-dom
import React, { act } from "react"
import { createRoot } from "react-dom/client"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import viCourses from "@/shared/i18n/locales/vi/courses"

vi.mock("@/shared/context/LanguageContext", () => ({
  useLanguage: () => ({ language: "vi", t: { courses: viCourses } }),
}))

vi.mock("@/shared/hooks/useTimezone", () => ({
  useTimezone: () => ({
    formatDate: () => "01/06/2026",
    formatTime: () => "10:00",
    formatDateTime: () => "01/06/2026 10:00",
  }),
}))

vi.mock("@/store/api/userApi", () => ({
  useGetPublicProfileQuery: () => ({ data: null }),
}))

vi.mock("@/store/api/coursesApi", () => ({
  useGetClassDetailQuery: () => ({ data: { id: 1, name: "Class A" } }),
}))

import AssignmentGradingWorkspace from "./AssignmentGradingWorkspace"

describe("BUG-10 AssignmentGradingWorkspace", () => {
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

  it("renders visible inline grading lock explanation when assignment is open and does not fabricate .pdf for text-only submission", () => {
    act(() => {
      root.render(
        <AssignmentGradingWorkspace
          assignmentTitle="Writing Task"
          assignmentMaxScore={10}
          assignmentClosed={false}
          classId="1"
          student={{
            id: 101,
            studentId: 101,
            submissionId: 501,
            name: "An Nguyễn",
            status: "submitted",
            submissionText: "<p>My text response</p>",
            files: [],
          }}
          onBack={vi.fn()}
          onSave={vi.fn()}
        />,
      )
    })

    const lockNotice = container.querySelector('[role="status"]')
    expect(lockNotice).toBeTruthy()
    expect(lockNotice.textContent).toContain(viCourses.grading.gradingLockedNotice)

    const saveBtn = Array.from(container.querySelectorAll("button")).find((b) =>
      b.textContent?.includes(viCourses.grading.modalBtnSave),
    )
    expect(saveBtn.disabled).toBe(true)

    expect(container.textContent).toContain(viCourses.grading.textResponseHeader)
    expect(container.textContent).not.toContain(".pdf")
    expect(container.textContent).not.toContain("PDF")
  })
})

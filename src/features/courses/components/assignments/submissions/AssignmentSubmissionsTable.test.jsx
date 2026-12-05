// @vitest-environment happy-dom
import React from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { describe, expect, it, vi } from "vitest"
import viCourses from "@/shared/i18n/locales/vi/courses"

vi.mock("@/shared/context/LanguageContext", () => ({
  useLanguage: () => ({ language: "vi", t: { courses: viCourses } }),
}))

vi.mock("@/shared/hooks/useTimezone", () => ({
  useTimezone: () => ({
    formatDate: () => "01/09/2026",
    formatTime: () => "10:00",
    formatRelative: () => "1 giờ trước",
  }),
}))

vi.mock("@/store/api/userApi", () => ({
  useGetPublicProfileQuery: () => ({ data: null }),
}))

import AssignmentSubmissionsTable from "./AssignmentSubmissionsTable"

const qg = viCourses.grading.teacherQuiz

const renderTable = (students) =>
  renderToStaticMarkup(
    <AssignmentSubmissionsTable
      students={students}
      qg={qg}
      submissionStatusOptions={[]}
      submittedTimeOptions={[]}
      gradingStatusOptions={[]}
      scoreOptions={[]}
      openColumnFilter={null}
      setOpenColumnFilter={vi.fn()}
    />,
  )

describe("AssignmentSubmissionsTable gradingStatus mapping", () => {
  it("C8-01: maps PendingManualGrading even when a score exists", () => {
    const html = renderTable([
      {
        id: 1,
        name: "Pending Essay",
        status: "Submitted",
        score: 8,
        gradingStatus: "PendingManualGrading",
      },
    ])

    expect(html).toContain("Chờ chấm tự luận")
    expect(html).not.toContain(qg.gradingGraded)
  })

  it("C8-01: maps PendingRelease, Graded and NotSubmitted", () => {
    const html = renderTable([
      { id: 2, name: "Not Released", status: "Submitted", score: 9, gradingStatus: "PendingRelease" },
      { id: 3, name: "Graded Row", status: "Graded", score: 10, gradingStatus: "Graded" },
      { id: 4, name: "No Submission", status: "NotSubmitted", gradingStatus: "NotSubmitted" },
    ])

    expect(html).toContain("Chưa công bố")
    expect(html).toContain(qg.gradingGraded)
    expect(html).toContain(qg.submissionNotSubmitted)
  })
})

// @vitest-environment happy-dom
import React, { act } from "react"
import { createRoot } from "react-dom/client"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

const mocks = vi.hoisted(() => ({
  submitAssignment: null,
  refetchCurriculum: null,
}))

vi.mock("react-router-dom", async (importOriginal) => {
  const actual = await importOriginal()
  return {
    ...actual,
    useParams: () => ({ classId: "1" }),
  }
})

vi.mock("@/store/api/coursesApi", () => ({
  useSubmitAssignmentMutation: () => [mocks.submitAssignment, { isLoading: false }],
  useGetStudentCurriculumByClassQuery: () => ({ refetch: mocks.refetchCurriculum }),
  useGetStudentAssignmentByIdQuery: () => ({ currentData: null }),
}))

vi.mock("@/shared/context/LanguageContext", () => ({
  useLanguage: () => ({ t: { courses: {} } }),
}))

vi.mock("@/shared/hooks/useTimezone", () => ({
  useTimezone: () => ({ formatDateTime: (value) => String(value || "") }),
}))

import AssignmentDetailView from "./AssignmentDetailView"

const findButton = (text) =>
  Array.from(document.querySelectorAll("button")).find((button) =>
    button.textContent?.includes(text),
  )

const renderView = (container, assignment) => {
  const root = createRoot(container)
  act(() => {
    root.render(
      <AssignmentDetailView
        itemData={{ itemId: "10", assignment }}
        sectionData={{ name: "Section 1" }}
        onBack={vi.fn()}
      />,
    )
  })
  return root
}

describe("AssignmentDetailView submission lock", () => {
  let container

  beforeEach(() => {
    globalThis.IS_REACT_ACT_ENVIRONMENT = true
    mocks.refetchCurriculum = vi.fn()
    mocks.submitAssignment = vi.fn(() => ({
      unwrap: () => Promise.resolve({
        id: 1,
        assignmentId: 10,
        status: "Late",
        submittedAt: new Date().toISOString(),
        files: "[]",
      }),
    }))
    document.body.innerHTML = ""
    container = document.createElement("div")
    document.body.appendChild(container)
  })

  afterEach(() => {
    document.body.innerHTML = ""
  })

  it("replaces the upload form with a locked banner once expired and late is not allowed", () => {
    const root = renderView(container, {
      id: 10,
      name: "Essay",
      status: "Published",
      dueDate: "2020-01-01T00:00:00Z",
      allowLateSubmission: false,
      allowFileSubmission: true,
      allowTextSubmission: false,
      maxFiles: 1,
      allowedFileTypes: ["pdf"],
    })

    expect(container.textContent).toContain("Đã đóng nhận bài")
    expect(container.textContent).toContain(
      "Đã quá hạn nộp bài — Bài tập này không cho phép nộp muộn.",
    )
    expect(container.querySelector('input[type="file"]')).toBeNull()
    expect(findButton("Nộp bài")).toBeUndefined()

    act(() => root.unmount())
  })

  it("keeps the upload form when late submissions are allowed", () => {
    const root = renderView(container, {
      id: 10,
      name: "Essay",
      status: "Published",
      dueDate: "2020-01-01T00:00:00Z",
      allowLateSubmission: true,
      allowFileSubmission: true,
      allowTextSubmission: false,
      maxFiles: 1,
      allowedFileTypes: ["pdf"],
    })

    expect(container.querySelector('input[type="file"]')).toBeTruthy()
    expect(findButton("Nộp bài")).toBeTruthy()

    act(() => root.unmount())
  })

  it("shows the Nộp muộn badge immediately after a successful late submission", async () => {
    const root = renderView(container, {
      id: 10,
      name: "Essay",
      status: "Published",
      dueDate: "2020-01-01T00:00:00Z",
      allowLateSubmission: true,
      allowFileSubmission: true,
      allowTextSubmission: false,
      maxFiles: 1,
      allowedFileTypes: ["pdf"],
    })

    const input = container.querySelector('input[type="file"]')
    const file = new File(["hello"], "essay.pdf", { type: "application/pdf" })
    Object.defineProperty(input, "files", {
      value: [file],
      configurable: true,
    })

    await act(async () => {
      input.dispatchEvent(new Event("change", { bubbles: true }))
    })

    await act(async () => {
      findButton("Nộp bài").click()
    })

    expect(mocks.submitAssignment).toHaveBeenCalledTimes(1)
    expect(mocks.refetchCurriculum).toHaveBeenCalled()
    expect(container.textContent).toContain("Đã nộp bài")
    expect(container.textContent).toContain("Nộp muộn")

    act(() => root.unmount())
  })

  it("W1-11: shows grade / maxScore and only the teacher comment in the feedback panel", () => {
    const root = renderView(container, {
      id: 10,
      name: "Essay",
      status: "Published",
      allowLateSubmission: false,
      allowFileSubmission: true,
      allowTextSubmission: false,
      maxFiles: 1,
      allowedFileTypes: ["pdf"],
      maxScore: 100,
      studentSubmission: {
        id: 5,
        status: "Graded",
        grade: 90,
        comment: "Nhận xét của giảng viên",
        contentText: "Bài làm của học viên",
        files: "[]",
        submittedAt: "2026-01-01T00:00:00Z",
      },
    })

    expect(container.textContent).toMatch(/90\s*\/\s*100/)
    expect(container.textContent).toContain("Nhận xét của giảng viên")
    expect(container.textContent).not.toContain("Bài làm của học viên")

    act(() => root.unmount())
  })

  it("W1-11: shows an ungraded placeholder instead of 0 when no grade exists", () => {
    const root = renderView(container, {
      id: 10,
      name: "Essay",
      status: "Published",
      allowLateSubmission: false,
      allowFileSubmission: true,
      allowTextSubmission: false,
      maxFiles: 1,
      allowedFileTypes: ["pdf"],
      maxScore: 100,
      studentSubmission: {
        id: 5,
        status: "Graded",
        files: "[]",
        submittedAt: "2026-01-01T00:00:00Z",
      },
    })

    expect(container.textContent).toContain("—")
    expect(container.textContent).not.toMatch(/\b0\s*\/\s*100\b/)
    expect(container.textContent).not.toContain("Bài làm của học viên")

    act(() => root.unmount())
  })
})

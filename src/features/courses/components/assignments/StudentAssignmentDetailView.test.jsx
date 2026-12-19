// @vitest-environment happy-dom
import React, { act } from "react"
import { createRoot } from "react-dom/client"
import { MemoryRouter } from "react-router-dom"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import viCourses from "@/shared/i18n/locales/vi/courses"

const mocks = vi.hoisted(() => ({
  assignmentResponse: null,
  submissionResponse: null,
  submitAssignment: null,
}))

vi.mock("@/store/api/coursesApi", () => ({
  useGetStudentAssignmentByIdQuery: () => ({
    currentData: mocks.assignmentResponse,
    isSuccess: true,
    isLoading: false,
    error: null,
    refetch: vi.fn(),
  }),
  useGetMyAssignmentSubmissionQuery: () => ({
    currentData: mocks.submissionResponse,
    isSuccess: true,
    isLoading: false,
    error: null,
    refetch: vi.fn(),
  }),
  useSubmitAssignmentMutation: () => [mocks.submitAssignment, { isLoading: false }],
}))

vi.mock("@/shared/context/LanguageContext", () => ({
  useLanguage: () => ({ language: "vi", t: { courses: viCourses } }),
}))

vi.mock("@/shared/context/ThemeContext", () => ({
  useTheme: () => ({ isDark: false, resolvedTheme: "light" }),
}))

vi.mock("@/shared/hooks/useTimezone", () => ({
  useTimezone: () => ({ formatDateTime: (val) => String(val || "") }),
}))

vi.mock("@tinymce/tinymce-react", () => ({
  Editor: ({ initialValue, value }) => (
    <textarea
      aria-label="submission-editor"
      data-initial-value={initialValue}
      data-value={value}
    />
  ),
}))

import StudentAssignmentDetailView from "./StudentAssignmentDetailView"

describe("BUG-08 StudentAssignmentDetailView", () => {
  let container
  let root

  beforeEach(() => {
    globalThis.IS_REACT_ACT_ENVIRONMENT = true
    mocks.assignmentResponse = {
      id: 10,
      name: "Essay Assignment",
      status: "Published",
      maxScore: 100,
      dueDate: "2099-01-01T00:00:00Z",
      allowLateSubmission: false,
      allowTextSubmission: true,
      allowFileSubmission: false,
    }
    mocks.submissionResponse = {
      id: 55,
      status: "Returned",
      grade: 90,
      comment: "Good job",
      contentText: "My essay",
      submittedAt: "2026-01-01T00:00:00Z",
    }
    mocks.submitAssignment = vi.fn(() => ({
      unwrap: () => Promise.resolve({
        id: 55,
        status: "Submitted",
        contentText: "My essay",
        files: null,
      }),
    }))
    container = document.createElement("div")
    document.body.appendChild(container)
    root = createRoot(container)
  })

  afterEach(() => {
    act(() => root.unmount())
    container.remove()
  })

  it("interpolates both score and maxScore in outOfScore without literal {{score}}", () => {
    act(() => {
      root.render(
        <MemoryRouter>
          <StudentAssignmentDetailView assignmentId="10" classId="1" onBack={vi.fn()} />
        </MemoryRouter>,
      )
    })

    expect(container.textContent).toContain("90 / 100")
    expect(container.textContent).not.toContain("{{score}}")
    expect(container.textContent).not.toContain("{{maxScore}}")
  })

  it("initializes TinyMCE from initialValue instead of re-controlling it on every keystroke", () => {
    act(() => {
      root.render(
        <MemoryRouter>
          <StudentAssignmentDetailView assignmentId="10" classId="1" onBack={vi.fn()} />
        </MemoryRouter>,
      )
    })

    const editor = container.querySelector('[aria-label="submission-editor"]')
    expect(editor.getAttribute("data-initial-value")).toBe("My essay")
    expect(editor.hasAttribute("data-value")).toBe(false)
  })

  it("shows the closed-state message instead of submit instructions when submission is unavailable", () => {
    mocks.assignmentResponse = {
      ...mocks.assignmentResponse,
      status: "Closed",
    }
    mocks.submissionResponse = null

    act(() => {
      root.render(
        <MemoryRouter>
          <StudentAssignmentDetailView assignmentId="10" classId="1" onBack={vi.fn()} />
        </MemoryRouter>,
      )
    })

    expect(container.textContent).toContain(
      viCourses.grading.studentAssignment.submissionsLockedDescription,
    )
    expect(container.textContent).not.toContain(viCourses.grading.noSubmissionYetMsg)
  })

  it("sends KeepExistingFileIndices=-1 when a resubmit removes every existing file", async () => {
    mocks.assignmentResponse = {
      ...mocks.assignmentResponse,
      allowFileSubmission: true,
      allowTextSubmission: true,
      maxFiles: 2,
      allowedFileTypes: ["pdf"],
    }
    mocks.submissionResponse = {
      ...mocks.submissionResponse,
      files: JSON.stringify([
        { FileName: "old.pdf", FileUrl: "/api/media/submission/old.pdf", FileSize: 10 },
      ]),
    }

    act(() => {
      root.render(
        <MemoryRouter>
          <StudentAssignmentDetailView assignmentId="10" classId="1" onBack={vi.fn()} />
        </MemoryRouter>,
      )
    })

    const removeButton = container.querySelector('button[title="Xóa tệp"]')
    expect(removeButton).toBeTruthy()

    await act(async () => {
      removeButton.click()
    })

    const form = container.querySelector("form")
    expect(form).toBeTruthy()

    await act(async () => {
      form.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }))
    })

    expect(mocks.submitAssignment).toHaveBeenCalledTimes(1)
    const { formData } = mocks.submitAssignment.mock.calls[0][0]
    expect(formData.getAll("KeepExistingFileIndices")).toEqual(["-1"])
    expect(formData.get("ContentText")).toBe("My essay")
  })

  it("accepts maxFiles up to 20 and shows the configured limit", () => {
    mocks.assignmentResponse = {
      id: 10,
      name: "File upload",
      status: "Published",
      dueDate: "2099-01-01T00:00:00Z",
      allowLateSubmission: false,
      allowTextSubmission: false,
      allowFileSubmission: true,
      maxFiles: 20,
      allowedFileTypes: ["pdf"],
    }
    mocks.submissionResponse = null

    act(() => {
      root.render(
        <MemoryRouter>
          <StudentAssignmentDetailView assignmentId="10" classId="1" onBack={vi.fn()} />
        </MemoryRouter>,
      )
    })

    expect(container.textContent).toContain("20 tệp")
    expect(container.textContent).not.toContain(
      viCourses.grading.studentAssignment.invalidAssignmentSubmissionData,
    )
    expect(container.querySelector('input[type="file"]')).toBeTruthy()
  })

  it("falls back to 5 files for legacy maxFiles=0 instead of blocking the view", () => {
    mocks.assignmentResponse = {
      id: 10,
      name: "Legacy upload",
      status: "Published",
      dueDate: "2099-01-01T00:00:00Z",
      allowLateSubmission: false,
      allowTextSubmission: false,
      allowFileSubmission: true,
      maxFiles: 0,
      allowedFileTypes: ["pdf"],
    }
    mocks.submissionResponse = null

    act(() => {
      root.render(
        <MemoryRouter>
          <StudentAssignmentDetailView assignmentId="10" classId="1" onBack={vi.fn()} />
        </MemoryRouter>,
      )
    })

    expect(container.textContent).toContain("5 tệp")
    expect(container.textContent).not.toContain(
      viCourses.grading.studentAssignment.invalidAssignmentSubmissionData,
    )
  })

  it("allows wildcard and MIME patterns without flagging invalid data", () => {
    mocks.assignmentResponse = {
      id: 10,
      name: "Any file",
      status: "Published",
      dueDate: "2099-01-01T00:00:00Z",
      allowLateSubmission: false,
      allowTextSubmission: false,
      allowFileSubmission: true,
      maxFiles: 2,
      allowedFileTypes: ["*", "image/*", "application/pdf"],
    }
    mocks.submissionResponse = null

    act(() => {
      root.render(
        <MemoryRouter>
          <StudentAssignmentDetailView assignmentId="10" classId="1" onBack={vi.fn()} />
        </MemoryRouter>,
      )
    })

    const input = container.querySelector('input[type="file"]')
    expect(input).toBeTruthy()
    expect(input.getAttribute("accept")).toContain("image/*")
    expect(container.textContent).not.toContain(
      viCourses.grading.studentAssignment.invalidAssignmentSubmissionData,
    )
  })

  it("renders the prompt in read-only mode when text and file submissions are disabled", () => {
    mocks.assignmentResponse = {
      id: 10,
      name: "Read only",
      status: "Published",
      description: "<p>Read the attached brief</p>",
      dueDate: "2099-01-01T00:00:00Z",
      allowLateSubmission: false,
      allowTextSubmission: false,
      allowFileSubmission: false,
    }
    mocks.submissionResponse = null

    act(() => {
      root.render(
        <MemoryRouter>
          <StudentAssignmentDetailView assignmentId="10" classId="1" onBack={vi.fn()} />
        </MemoryRouter>,
      )
    })

    expect(container.textContent).toContain("Read the attached brief")
    expect(container.textContent).toContain(
      viCourses.grading.studentAssignment.readOnlyDescription,
    )
    expect(container.querySelector("form")).toBeNull()
    expect(container.textContent).not.toContain(
      viCourses.grading.studentAssignment.invalidAssignmentSubmissionData,
    )
  })
})

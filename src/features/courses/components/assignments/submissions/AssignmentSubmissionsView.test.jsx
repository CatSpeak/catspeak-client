// @vitest-environment happy-dom
import React, { act } from "react"
import { createRoot } from "react-dom/client"
import { MemoryRouter } from "react-router-dom"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import viCourses from "@/shared/i18n/locales/vi/courses"
import {
  buildSubmissionStudentList,
  getSubmissionStats,
} from "../../../utils/submissionUtils"

const mocks = vi.hoisted(() => ({
  assignmentResponse: null,
  submissionsResponse: null,
  classDetailResponse: null,
  submissionQueryCalls: [],
}))

vi.mock("@/shared/context/LanguageContext", () => ({
  useLanguage: () => ({ language: "vi", t: { courses: viCourses } }),
}))

vi.mock("@/shared/hooks/useTimezone", () => ({
  useTimezone: () => ({
    formatDate: () => "01/06/2026",
    formatTime: () => "10:00",
    formatDateTime: (val) => String(val || ""),
    formatRelative: () => "1 phút trước",
  }),
}))

vi.mock("@/store/api/userApi", () => ({
  useGetPublicProfileQuery: () => ({ data: null }),
}))

vi.mock("@/store/api/coursesApi", () => ({
  useGetAssignmentByIdQuery: () => ({
    currentData: mocks.assignmentResponse,
    isSuccess: true,
    isLoading: false,
    error: null,
    refetch: vi.fn(),
  }),
  useGetAssignmentSubmissionsQuery: (args, options) => {
    mocks.submissionQueryCalls.push({ args, skip: Boolean(options?.skip) })
    return {
      currentData: mocks.submissionsResponse,
      isSuccess: true,
      isLoading: false,
      error: null,
      refetch: vi.fn(),
    }
  },
  useGetClassDetailQuery: () => ({
    data: mocks.classDetailResponse,
    isLoading: false,
    error: null,
  }),
  useCloseAssignmentMutation: () => [vi.fn(), { isLoading: false }],
  useOpenAssignmentMutation: () => [vi.fn(), { isLoading: false }],
  useDeleteAssignmentMutation: () => [vi.fn(), { isLoading: false }],
  useGradeSubmissionMutation: () => [vi.fn(), { isLoading: false }],
  useBulkReturnSubmissionsMutation: () => [vi.fn(), { isLoading: false }],
  useReturnSubmissionMutation: () => [vi.fn(), { isLoading: false }],
  useDownloadAssignmentGradeSheetMutation: () => [vi.fn(), { isLoading: false }],
}))

import AssignmentSubmissionsView from "./AssignmentSubmissionsView"

describe("BUG-10 AssignmentSubmissionsView denominator", () => {
  let container
  let root

  beforeEach(() => {
    globalThis.IS_REACT_ACT_ENVIRONMENT = true
    mocks.submissionQueryCalls = []
    mocks.assignmentResponse = {
      id: 5,
      name: "Homework 1",
      status: "Published",
      maxScore: 100,
      dueDate: "2099-01-01T00:00:00Z",
    }
    mocks.submissionsResponse = {
      data: [
        {
          id: 1001,
          studentId: 101,
          studentName: "An Nguyễn",
          status: "Submitted",
          submittedAt: "2026-06-01T00:00:00Z",
          files: null,
        },
      ],
      totalStudents: 3,
      members: [
        { accountId: 101, fullName: "An Nguyễn", avatarUrl: null },
        { accountId: 102, fullName: "Bình Trần", avatarUrl: null },
        { accountId: 103, fullName: "Chi Lê", avatarUrl: null },
      ],
    }
    mocks.classDetailResponse = null
    container = document.createElement("div")
    document.body.appendChild(container)
    root = createRoot(container)
  })

  afterEach(() => {
    act(() => root.unmount())
    container.remove()
  })

  it("displays submitted / totalEnrolled (1 / 3) from SubmissionListResponse members & totalStudents", () => {
    act(() => {
      root.render(
        <MemoryRouter>
          <AssignmentSubmissionsView assignmentId="5" classId="1" onBack={vi.fn()} />
        </MemoryRouter>,
      )
    })

    expect(container.textContent).toContain("1 / 3")
    expect(container.textContent).toContain("An Nguyễn")
    expect(container.textContent).toContain("Bình Trần")
    expect(container.textContent).toContain("Chi Lê")
  })

  it("maps AssignmentMemberDto using accountId and respects totalStudentsOverride in getSubmissionStats", () => {
    const list = buildSubmissionStudentList({
      members: [
        { accountId: 101, fullName: "An Nguyễn", avatarUrl: null },
        { accountId: 102, fullName: "Bình Trần", avatarUrl: null },
      ],
      submissions: [
        { id: 1001, studentId: 101, status: "Submitted", submittedAt: "2026-06-01T00:00:00Z" },
      ],
      language: "vi",
    })
    expect(list).toHaveLength(2)
    expect(list[1].id).toBe("102")
    expect(list[1].status).toBe("not_submitted")

    expect(getSubmissionStats([list[0]], 3)).toEqual({
      total: 3,
      submitted: 1,
      needsGrading: 1,
      submittedPercentage: 33,
    })
  })

  it("defensively accepts PascalCase { Data, TotalStudents, Members } payload without invalid-data error", () => {
    mocks.submissionsResponse = {
      Data: [
        {
          id: 1001,
          studentId: 101,
          studentName: "An Nguyễn",
          status: "Submitted",
          submittedAt: "2026-06-01T00:00:00Z",
          files: null,
        },
      ],
      TotalStudents: 3,
      Members: [
        { accountId: 101, fullName: "An Nguyễn", avatarUrl: null },
        { accountId: 102, fullName: "Bình Trần", avatarUrl: null },
        { accountId: 103, fullName: "Chi Lê", avatarUrl: null },
      ],
    }

    act(() => {
      root.render(
        <MemoryRouter>
          <AssignmentSubmissionsView assignmentId="5" classId="1" onBack={vi.fn()} />
        </MemoryRouter>,
      )
    })

    expect(container.textContent).toContain("1 / 3")
    expect(container.textContent).not.toContain(
      viCourses.grading.invalidAssignmentSubmissionData,
    )
    expect(container.textContent).toContain("An Nguyễn")
    expect(container.textContent).toContain("Bình Trần")
    expect(container.textContent).toContain("Chi Lê")
  })

  it("renders mobile filter count badge with dark:bg-[#B20514] text-white (not dark:bg-[#FF6B6B]) when filters are active", () => {
    act(() => {
      root.render(
        <MemoryRouter>
          <AssignmentSubmissionsView assignmentId="5" classId="1" onBack={vi.fn()} />
        </MemoryRouter>,
      )
    })

    const mobileFilterBtn = container.querySelector('button[aria-label="Bộ lọc"]')
    expect(mobileFilterBtn).toBeTruthy()

    act(() => {
      mobileFilterBtn.dispatchEvent(new MouseEvent("click", { bubbles: true }))
    })

    const submittedFilterBtn = Array.from(container.querySelectorAll("button")).find((btn) =>
      btn.textContent?.includes("Đã nộp") && !btn.getAttribute("aria-label"),
    )
    expect(submittedFilterBtn).toBeTruthy()
    act(() => {
      submittedFilterBtn.dispatchEvent(new MouseEvent("click", { bubbles: true }))
    })

    const badge = mobileFilterBtn.querySelector("span")
    expect(badge).toBeTruthy()
    expect(badge.textContent).toBe("1")
    expect(badge.className).toContain("dark:bg-[#B20514]")
    expect(badge.className).toContain("text-white")
    expect(badge.className).not.toContain("dark:bg-[#FF6B6B]")
  })
})

describe("W2-Polish-AssignmentSort: server filter/sort forwarding", () => {
  let container
  let root

  const renderView = () =>
    act(() => {
      root.render(
        <MemoryRouter>
          <AssignmentSubmissionsView assignmentId="5" classId="1" onBack={vi.fn()} />
        </MemoryRouter>,
      )
    })

  const flushDebounce = async () => {
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 350))
    })
  }

  const clickElement = (element) => {
    act(() => {
      element.dispatchEvent(new MouseEvent("click", { bubbles: true }))
    })
  }

  const openColumnFilter = (title) => {
    const trigger = container.querySelector(`button[aria-label="${title}"]`)
    expect(trigger).toBeTruthy()
    clickElement(trigger)
  }

  const clickFilterOption = (label) => {
    const option = Array.from(document.body.querySelectorAll("button")).find(
      (btn) => !btn.getAttribute("aria-label") && btn.textContent?.includes(label),
    )
    expect(option).toBeTruthy()
    clickElement(option)
  }

  beforeEach(() => {
    globalThis.IS_REACT_ACT_ENVIRONMENT = true
    mocks.submissionQueryCalls = []
    mocks.assignmentResponse = {
      id: 5,
      name: "Homework 1",
      status: "Published",
      maxScore: 100,
      dueDate: "2099-01-01T00:00:00Z",
    }
    mocks.submissionsResponse = {
      data: [
        {
          id: 1001,
          studentId: 101,
          studentName: "An Nguyễn",
          status: "Submitted",
          submittedAt: "2026-06-01T00:00:00Z",
          files: null,
        },
      ],
      totalStudents: 3,
      members: [
        { accountId: 101, fullName: "An Nguyễn", avatarUrl: null },
        { accountId: 102, fullName: "Bình Trần", avatarUrl: null },
        { accountId: 103, fullName: "Chi Lê", avatarUrl: null },
      ],
    }
    mocks.classDetailResponse = null
    container = document.createElement("div")
    document.body.appendChild(container)
    root = createRoot(container)
  })

  afterEach(() => {
    act(() => root.unmount())
    container.remove()
  })

  it("forwards a debounced search term as the search query param", async () => {
    renderView()
    const input = container.querySelector('input[type="text"]')
    expect(input).toBeTruthy()

    const valueSetter = Object.getOwnPropertyDescriptor(
      window.HTMLInputElement.prototype,
      "value",
    ).set
    act(() => {
      valueSetter.call(input, "An")
      input.dispatchEvent(new Event("input", { bubbles: true }))
    })
    await flushDebounce()

    expect(mocks.submissionQueryCalls.some((call) => call.args.search === "An")).toBe(true)
    expect(input.value).toBe("An")
  })

  it("forwards the submission status filter as the canonical server status", () => {
    const qg = viCourses.grading.teacherQuiz
    renderView()
    openColumnFilter(qg.thSubmissionStatus)
    clickFilterOption(qg.submissionLate)

    expect(mocks.submissionQueryCalls.some((call) => call.args.status === "Late")).toBe(true)
  })

  it("forwards the submitted-time sort as sortBy/sortDir", () => {
    const qg = viCourses.grading.teacherQuiz
    renderView()
    openColumnFilter(qg.thSubmittedTime)
    clickFilterOption(qg.sortTimeNewest)

    expect(
      mocks.submissionQueryCalls.some(
        (call) => call.args.sortBy === "submittedAt" && call.args.sortDir === "desc",
      ),
    ).toBe(true)
  })

  it("keeps an unfiltered roster query active while a status filter narrows the table", () => {
    const qg = viCourses.grading.teacherQuiz
    renderView()
    openColumnFilter(qg.thSubmissionStatus)
    clickFilterOption(qg.submissionLate)

    const filteredIndex = mocks.submissionQueryCalls.findIndex(
      (call) => call.args.status === "Late",
    )
    expect(filteredIndex).toBeGreaterThan(-1)

    const unfilteredIndex = mocks.submissionQueryCalls.findIndex(
      (call, index) =>
        index > filteredIndex
        && !call.skip
        && call.args.status === undefined
        && call.args.search === undefined,
    )
    expect(unfilteredIndex).toBeGreaterThan(filteredIndex)
  })
})

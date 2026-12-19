// @vitest-environment happy-dom
import React, { act, useEffect } from "react"
import { createRoot } from "react-dom/client"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import viCourses from "@/shared/i18n/locales/vi/courses"

const mocks = vi.hoisted(() => ({
  assignments: [],
  quizzes: [],
  latestResult: null,
}))

vi.mock("@/store/api/coursesApi", () => ({
  useGetStudentAssignmentsQuery: () => ({
    currentData: mocks.assignments,
    isLoading: false,
    isFetching: false,
    isError: false,
    refetch: vi.fn(),
  }),
  useGetStudentQuizzesQuery: () => ({
    currentData: mocks.quizzes,
    isLoading: false,
    isFetching: false,
    isError: false,
    refetch: vi.fn(),
  }),
}))

import { useStudentGradingData } from "./useStudentGradingData"

describe("Quiz 902 Upcoming — useStudentGradingData", () => {
  let container
  let root

  const Harness = () => {
    const result = useStudentGradingData({
      classId: "1",
      gradingT: viCourses.grading,
      filterT: viCourses.grading.filterModal,
      formatDateTime: (val) => String(val),
    })
    useEffect(() => {
      mocks.latestResult = result
    }, [result])
    return null
  }

  beforeEach(() => {
    globalThis.IS_REACT_ACT_ENVIRONMENT = true
    mocks.latestResult = null
    mocks.assignments = []
    mocks.quizzes = [
      {
        id: 902,
        name: "Upcoming Future Quiz",
        status: "Upcoming",
        openTime: "2099-06-01T10:00:00Z",
        closeTime: "2099-06-10T10:00:00Z",
        timeLimitMinutes: 30,
        totalQuestions: 5,
      },
      {
        id: 901,
        name: "Open Active Quiz",
        status: "Open",
        openTime: "2020-01-01T10:00:00Z",
        closeTime: "2099-06-10T10:00:00Z",
        timeLimitMinutes: 30,
        totalQuestions: 5,
      },
    ]
    container = document.createElement("div")
    document.body.appendChild(container)
    root = createRoot(container)
  })

  afterEach(() => {
    act(() => root.unmount())
    container.remove()
  })

  it('classifies Upcoming quiz as "upcoming" with notOpenYet CTA and excludes it from pending filter', () => {
    act(() => {
      root.render(<Harness />)
    })

    const upcomingItem = mocks.latestResult.normalizedItems.find((i) => i.id === 902)
    const openItem = mocks.latestResult.normalizedItems.find((i) => i.id === 901)

    expect(upcomingItem.status).toBe("upcoming")
    expect(upcomingItem.statusLabel).toBe(viCourses.grading.studentTab.statusUpcoming)
    expect(upcomingItem.actionText).toBe(viCourses.grading.studentTab.notOpenYet)
    expect(openItem.status).toBe("pending")
    expect(openItem.actionText).toBe(viCourses.grading.studentTab.startTask)

    // Pending tab should only include actionable pending items
    act(() => mocks.latestResult.handleTabChange("pending"))
    expect(mocks.latestResult.visibleItems.map((i) => i.id)).toEqual([901])
  })

  it("uses continueQuizBtn for an in-progress quiz attempt", () => {
    mocks.quizzes = [
      {
        id: 903,
        name: "In Progress Quiz",
        status: "Open",
        openTime: "2020-01-01T10:00:00Z",
        closeTime: "2099-06-10T10:00:00Z",
        timeLimitMinutes: 30,
        totalQuestions: 5,
        studentSubmission: { status: "inprogress" },
      },
    ]

    act(() => {
      root.render(<Harness />)
    })

    const inProgressItem = mocks.latestResult.normalizedItems.find((i) => i.id === 903)
    expect(inProgressItem.status).toBe("pending")
    expect(inProgressItem.isActionable).toBe(true)
    expect(inProgressItem.actionText).toBe(viCourses.grading.continueQuizBtn)
    expect(inProgressItem.actionText).not.toBe(viCourses.grading.studentTab.startTask)
  })

  it("keeps overdue assignments actionable only when allowLateSubmission is true", () => {
    mocks.assignments = [
      {
        id: 905,
        name: "Late allowed",
        dueDate: "2020-01-01T00:00:00Z",
        allowLateSubmission: true,
      },
      {
        id: 906,
        name: "Late locked",
        dueDate: "2020-01-01T00:00:00Z",
        allowLateSubmission: false,
      },
      {
        id: 907,
        name: "Still open",
        dueDate: "2099-01-01T00:00:00Z",
        allowLateSubmission: false,
      },
    ]

    act(() => {
      root.render(<Harness />)
    })

    const lateAllowed = mocks.latestResult.normalizedItems.find((i) => i.id === 905)
    const lateLocked = mocks.latestResult.normalizedItems.find((i) => i.id === 906)
    const open = mocks.latestResult.normalizedItems.find((i) => i.id === 907)

    expect(lateAllowed.status).toBe("overdue")
    expect(lateAllowed.isActionable).toBe(true)
    expect(lateAllowed.actionText).toBe(viCourses.grading.studentTab.submitLate)

    // Overdue without late submission stays openable so the student can read
    // the prompt and attachments; only the submit action is locked.
    expect(lateLocked.status).toBe("overdue")
    expect(lateLocked.isActionable).toBe(true)
    expect(lateLocked.canOpenDetail).toBe(true)
    expect(lateLocked.actionText).toBe(viCourses.grading.studentTab.viewDetails)

    expect(open.status).toBe("pending")
    expect(open.isActionable).toBe(true)

    act(() => mocks.latestResult.handleTabChange("overdue"))
    expect(mocks.latestResult.visibleItems.map((i) => i.id)).toEqual([905, 906])
  })
})

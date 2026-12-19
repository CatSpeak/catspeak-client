// @vitest-environment happy-dom
import React, { act } from "react"
import { createRoot } from "react-dom/client"
import { MemoryRouter, Route, Routes } from "react-router-dom"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import viCourses from "@/shared/i18n/locales/vi/courses"
import { getQuizErrorMessage } from "../../utils/quizUtils"

const mocks = vi.hoisted(() => ({
  toastError: vi.fn(),
  toastSuccess: vi.fn(),
  quizDetail: null,
  studentAttempt: null,
  studentsResponse: null,
  studentsQueryArgs: null,
  publishMutate: vi.fn(),
  closeMutate: vi.fn(),
  deleteMutate: vi.fn(),
  gradeEssayMutate: vi.fn(),
  releaseMutate: vi.fn(),
  refetchQuiz: vi.fn(),
  refetchStudents: vi.fn(),
  refetchAttempt: vi.fn(),
}))

vi.mock("react-hot-toast", () => ({
  toast: {
    error: mocks.toastError,
    success: mocks.toastSuccess,
  },
}))

// Happy DOM + framer-motion exit animations reject AbortError on unmount.
// The assertions only inspect the rendered dialog DOM, so render motion
// components as their plain HTML tags in this test.
vi.mock("framer-motion", async () => {
  const React = await import("react")
  const motionCache = new Map()
  const createMotionComponent = (tag) =>
    React.forwardRef((props, ref) => {
      const { children, ...rest } = props
      const cleaned = { ...rest }
      ;[
        "initial",
        "animate",
        "exit",
        "transition",
        "variants",
        "whileHover",
        "whileTap",
        "layout",
        "layoutId",
      ].forEach((key) => {
        delete cleaned[key]
      })
      return React.createElement(tag, { ...cleaned, ref }, children)
    })
  const motion = new Proxy(
    {},
    {
      get: (_target, tag) => {
        if (typeof tag !== "string") return undefined
        if (!motionCache.has(tag)) {
          motionCache.set(tag, createMotionComponent(tag))
        }
        return motionCache.get(tag)
      },
    },
  )
  return {
    AnimatePresence: ({ children }) => React.createElement(React.Fragment, null, children),
    motion,
    LayoutGroup: ({ children }) => React.createElement(React.Fragment, null, children),
    useReducedMotion: () => false,
  }
})

vi.mock("@/shared/context/LanguageContext", () => ({
  useLanguage: () => ({ language: "vi", t: { courses: viCourses } }),
}))

vi.mock("@/shared/hooks/useTimezone", () => ({
  useTimezone: () => ({ formatDate: (val) => String(val || "") }),
}))

vi.mock("@/store/api/userApi", () => ({
  useGetPublicProfileQuery: () => ({ data: null }),
}))

vi.mock("@/store/api/coursesApi", () => ({
  useGetTeacherQuizDetailQuery: () => ({
    data: mocks.quizDetail,
    isLoading: false,
    isError: false,
    refetch: mocks.refetchQuiz,
  }),
  useGetTeacherQuizStudentsQuery: (args) => {
    mocks.studentsQueryArgs = args
    return {
      data: mocks.studentsResponse,
      isLoading: false,
      isFetching: false,
      isError: false,
      refetch: mocks.refetchStudents,
    }
  },
  useGetTeacherQuizStatsQuery: () => ({
    data: {},
    isLoading: false,
    isFetching: false,
    isError: false,
    refetch: vi.fn(),
  }),
  usePublishTeacherQuizMutation: () => [mocks.publishMutate, { isLoading: false }],
  useCloseTeacherQuizMutation: () => [mocks.closeMutate, { isLoading: false }],
  useDeleteTeacherQuizMutation: () => [mocks.deleteMutate, { isLoading: false }],
  useExportTeacherQuizReportMutation: () => [vi.fn(), { isLoading: false }],
  useGradeTeacherEssayMutation: () => [mocks.gradeEssayMutate, { isLoading: false }],
  useReleaseQuizResultsMutation: () => [mocks.releaseMutate, { isLoading: false }],
  useGetTeacherStudentAttemptQuery: () => ({
    data: mocks.studentAttempt,
    isLoading: false,
    isFetching: false,
    isError: false,
    refetch: mocks.refetchAttempt,
  }),
}))

import TeacherQuizDetailView from "./TeacherQuizDetailView"

const findButtonByText = (rootEl, text) =>
  Array.from(rootEl.querySelectorAll("button")).find((btn) =>
    btn.textContent?.includes(text),
  )

describe("BUG-03 & BUG-14 TeacherQuizDetailView", () => {
  let container
  let root

  beforeEach(() => {
    globalThis.IS_REACT_ACT_ENVIRONMENT = true
    mocks.toastError.mockReset()
    mocks.toastSuccess.mockReset()
    mocks.publishMutate.mockReset()
    mocks.closeMutate.mockReset()
    mocks.deleteMutate.mockReset()
    mocks.gradeEssayMutate.mockReset()
    mocks.releaseMutate.mockReset()
    mocks.refetchQuiz.mockReset()
    mocks.refetchStudents.mockReset()
    mocks.refetchAttempt.mockReset()

    mocks.quizDetail = {
      id: 10,
      name: "Midterm Quiz",
      status: "Draft",
      questions: [],
    }
    mocks.studentAttempt = {
      id: 99,
      studentId: 25,
      studentName: "Minh Anh",
      attemptNumber: 1,
      questions: [
        {
          questionId: 101,
          type: "Essay",
          content: "Write a short paragraph.",
          points: 5,
          studentFillText: "My essay answer",
        },
      ],
    }
    mocks.studentsResponse = { items: [], totalCount: 0 }

    container = document.createElement("div")
    document.body.appendChild(container)
    root = createRoot(container)
  })

  afterEach(() => {
    act(() => root.unmount())
    container.remove()
  })

  it("BUG-03: does not increment gradedQuestionsCount on unsaved input or failed PUT, only on confirmed PUT", async () => {
    mocks.gradeEssayMutate.mockReturnValue({
      unwrap: vi.fn().mockRejectedValue({ data: { errorCode: "VALIDATION_ERROR" } }),
    })

    act(() => {
      root.render(
        <MemoryRouter initialEntries={["/workspace/courses/class/1/quiz/10/submission/25"]}>
          <Routes>
            <Route
              path="/workspace/courses/class/:classId/quiz/:quizId/submission/:studentId"
              element={<TeacherQuizDetailView classId="1" quizId="10" onBack={vi.fn()} />}
            />
          </Routes>
        </MemoryRouter>,
      )
    })

    expect(container.textContent).toContain("0 / 1 câu")

    const scoreInput = container.querySelector('input[type="number"]')
    act(() => {
      const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set
      setter.call(scoreInput, "4")
      scoreInput.dispatchEvent(new Event("input", { bubbles: true }))
      scoreInput.dispatchEvent(new Event("change", { bubbles: true }))
    })

    // Typing unsaved score must NOT increment graded count
    expect(container.textContent).toContain("0 / 1 câu")

    const saveBtn = findButtonByText(container, viCourses.grading.teacherQuiz.save)
    await act(async () => {
      saveBtn.click()
    })

    expect(mocks.gradeEssayMutate).toHaveBeenCalledTimes(1)
    expect(mocks.toastError).toHaveBeenCalledTimes(1)
    expect(container.textContent).toContain("0 / 1 câu")

    // Now succeed
    mocks.gradeEssayMutate.mockReturnValue({
      unwrap: vi.fn().mockResolvedValue({ success: true }),
    })
    await act(async () => {
      saveBtn.click()
    })

    expect(container.textContent).toContain("1 / 1 câu")
    expect(mocks.toastSuccess).toHaveBeenCalledTimes(1)
  })

  it("BUG-14: surfaces localized backend publish error (QUIZ_NO_QUESTIONS) and uses ConfirmationModal for close/delete", async () => {
    const originalConfirm = window.confirm
    const confirmSpy = vi.fn()
    window.confirm = confirmSpy
    mocks.publishMutate.mockReturnValue({
      unwrap: vi.fn().mockRejectedValue({ data: { errorCode: "QUIZ_NO_QUESTIONS" } }),
    })
    mocks.closeMutate.mockReturnValue({
      unwrap: vi.fn().mockResolvedValue({ success: true }),
    })
    mocks.deleteMutate.mockReturnValue({
      unwrap: vi.fn().mockResolvedValue({ success: true }),
    })

    const renderView = () => {
      act(() => {
        root.render(
          <MemoryRouter initialEntries={["/workspace/courses/class/1/quiz/10"]}>
            <Routes>
              <Route
                path="/workspace/courses/class/:classId/quiz/:quizId"
                element={<TeacherQuizDetailView classId="1" quizId="10" onBack={vi.fn()} />}
              />
            </Routes>
          </MemoryRouter>,
        )
      })
    }

    renderView()
    const menuBtn = container.querySelector(`button[aria-label="${viCourses.grading.teacherQuiz.moreOptions}"]`)
    act(() => menuBtn.click())

    // Draft should NOT show Close option, only Publish and Delete
    expect(findButtonByText(container, viCourses.grading.teacherQuiz.closeQuiz)).toBeUndefined()
    const publishBtn = findButtonByText(container, viCourses.grading.teacherQuiz.publishQuiz)
    await act(async () => {
      publishBtn.click()
    })
    expect(mocks.toastError).toHaveBeenCalledWith(
      "Vui lòng thêm ít nhất một câu hỏi trước khi đăng bài kiểm tra.",
    )

    // Switch to Open status -> Close option opens ConfirmationModal
    mocks.quizDetail = { ...mocks.quizDetail, status: "Open" }
    renderView()
    act(() => {
      container.querySelector(`button[aria-label="${viCourses.grading.teacherQuiz.moreOptions}"]`).click()
    })
    act(() => {
      findButtonByText(container, viCourses.grading.teacherQuiz.closeQuiz).click()
    })

    expect(document.body.textContent).toContain(viCourses.grading.teacherQuiz.closeModalTitle)
    expect(mocks.closeMutate).not.toHaveBeenCalled()
    const closeConfirmBtn = Array.from(document.querySelectorAll("button")).filter((b) =>
      b.textContent?.includes(viCourses.grading.teacherQuiz.closeQuiz),
    ).pop()
    await act(async () => {
      closeConfirmBtn.click()
    })
    expect(mocks.closeMutate).toHaveBeenCalledTimes(1)

    // Delete opens ConfirmationModal and never uses window.confirm
    act(() => {
      container.querySelector(`button[aria-label="${viCourses.grading.teacherQuiz.moreOptions}"]`).click()
    })
    act(() => {
      findButtonByText(container, viCourses.grading.teacherQuiz.deleteQuiz).click()
    })
    expect(confirmSpy).not.toHaveBeenCalled()
    expect(document.body.textContent).toContain(viCourses.grading.teacherQuiz.deleteModalTitle)
    expect(mocks.deleteMutate).not.toHaveBeenCalled()
    const deleteConfirmBtn = findButtonByText(document.body, viCourses.grading.teacherQuiz.deleteConfirmBtn)
    await act(async () => {
      deleteConfirmBtn.click()
    })
    expect(mocks.deleteMutate).toHaveBeenCalledTimes(1)
    window.confirm = originalConfirm
  })

  it("shows the server-driven manual release action and refetches after releasing", async () => {
    mocks.quizDetail = {
      ...mocks.quizDetail,
      resultReleaseMode: "Manual",
      submittedCount: 3,
      releasedCount: 0,
      pendingReleaseCount: 3,
      releasableCount: 3,
    }
    mocks.releaseMutate.mockReturnValue({
      unwrap: vi.fn().mockResolvedValue({ releasedCount: 3 }),
    })

    act(() => {
      root.render(
        <MemoryRouter initialEntries={["/workspace/courses/class/1/quiz/10"]}>
          <Routes>
            <Route
              path="/workspace/courses/class/:classId/quiz/:quizId"
              element={<TeacherQuizDetailView classId="1" quizId="10" onBack={vi.fn()} />}
            />
          </Routes>
        </MemoryRouter>,
      )
    })

    const releaseButton = findButtonByText(container, "Công bố kết quả")
    expect(releaseButton).toBeTruthy()

    act(() => {
      releaseButton.click()
    })
    expect(document.body.textContent).toContain("Công bố kết quả?")
    expect(mocks.releaseMutate).not.toHaveBeenCalled()

    const confirmButton = Array.from(document.querySelectorAll("button"))
      .filter((button) => button.textContent?.trim() === "Công bố kết quả")
      .pop()
    await act(async () => {
      confirmButton.click()
    })

    expect(mocks.releaseMutate).toHaveBeenCalledWith({ classId: "1", quizId: "10" })
    expect(mocks.toastSuccess).toHaveBeenCalledTimes(1)
    expect(mocks.refetchQuiz).toHaveBeenCalled()
  })

  it("R5-T-01: ignores a second confirm click while the release is in flight and toasts once", async () => {
    mocks.quizDetail = {
      ...mocks.quizDetail,
      resultReleaseMode: "Manual",
      submittedCount: 1,
      releasedCount: 0,
      pendingReleaseCount: 1,
      releasableCount: 1,
    }
    let resolveRelease
    const pendingRelease = new Promise((resolve) => {
      resolveRelease = resolve
    })
    mocks.releaseMutate.mockReturnValue({
      unwrap: vi.fn(() => pendingRelease),
    })

    act(() => {
      root.render(
        <MemoryRouter initialEntries={["/workspace/courses/class/1/quiz/10"]}>
          <Routes>
            <Route
              path="/workspace/courses/class/:classId/quiz/:quizId"
              element={<TeacherQuizDetailView classId="1" quizId="10" onBack={vi.fn()} />}
            />
          </Routes>
        </MemoryRouter>,
      )
    })

    const releaseButton = findButtonByText(container, "Công bố kết quả")
    expect(releaseButton).toBeTruthy()
    act(() => {
      releaseButton.click()
    })

    const confirmButton = Array.from(document.querySelectorAll("button"))
      .filter((button) => button.textContent?.trim() === "Công bố kết quả")
      .pop()
    expect(confirmButton).toBeTruthy()

    act(() => {
      confirmButton.click()
      confirmButton.click()
    })

    expect(mocks.releaseMutate).toHaveBeenCalledTimes(1)

    await act(async () => {
      resolveRelease({ releasedCount: 1 })
      await pendingRelease
    })

    expect(mocks.releaseMutate).toHaveBeenCalledTimes(1)
    expect(mocks.toastSuccess).toHaveBeenCalledTimes(1)
    expect(mocks.toastError).not.toHaveBeenCalled()
    expect(mocks.refetchQuiz).toHaveBeenCalledTimes(1)
  })

  it("R5-T-01: does not convert release success into an error when the skipped students query is refetched", async () => {
    mocks.quizDetail = {
      ...mocks.quizDetail,
      resultReleaseMode: "Manual",
      submittedCount: 1,
      releasedCount: 0,
      pendingReleaseCount: 1,
      releasableCount: 1,
    }
    mocks.releaseMutate.mockReturnValue({
      unwrap: vi.fn().mockResolvedValue({ releasedCount: 1 }),
    })
    mocks.refetchStudents.mockImplementation(() => {
      throw new Error("skipped query refetch must not run")
    })

    act(() => {
      root.render(
        <MemoryRouter initialEntries={["/workspace/courses/class/1/quiz/10/submission/25"]}>
          <Routes>
            <Route
              path="/workspace/courses/class/:classId/quiz/:quizId/submission/:studentId"
              element={<TeacherQuizDetailView classId="1" quizId="10" onBack={vi.fn()} />}
            />
          </Routes>
        </MemoryRouter>,
      )
    })

    const releaseButton = findButtonByText(container, "Công bố kết quả")
    expect(releaseButton).toBeTruthy()
    act(() => {
      releaseButton.click()
    })

    const confirmButton = Array.from(document.querySelectorAll("button"))
      .filter((button) => button.textContent?.trim() === "Công bố kết quả")
      .pop()
    await act(async () => {
      confirmButton.click()
    })

    expect(mocks.releaseMutate).toHaveBeenCalledTimes(1)
    expect(mocks.refetchQuiz).toHaveBeenCalledTimes(1)
    expect(mocks.refetchStudents).not.toHaveBeenCalled()
    expect(mocks.toastSuccess).toHaveBeenCalledTimes(1)
    expect(mocks.toastError).not.toHaveBeenCalled()
  })

  it("R5-T-01: shows partial release counts and the release-more action", () => {
    mocks.quizDetail = {
      ...mocks.quizDetail,
      resultReleaseMode: "Manual",
      submittedCount: 10,
      releasedCount: 4,
      pendingReleaseCount: 6,
      releasableCount: 3,
    }

    act(() => {
      root.render(
        <MemoryRouter initialEntries={["/workspace/courses/class/1/quiz/10"]}>
          <Routes>
            <Route
              path="/workspace/courses/class/:classId/quiz/:quizId"
              element={<TeacherQuizDetailView classId="1" quizId="10" onBack={vi.fn()} />}
            />
          </Routes>
        </MemoryRouter>,
      )
    })

    expect(container.textContent).toContain("Đã công bố 4/10")
    expect(findButtonByText(container, "Công bố thêm (3)")).toBeTruthy()
  })

  it("R5-T-01: shows all results released from server state after F5 without a release action", () => {
    mocks.quizDetail = {
      ...mocks.quizDetail,
      resultReleaseMode: "Manual",
      resultsReleased: true,
      submittedCount: 5,
      releasedCount: 5,
      pendingReleaseCount: 0,
      releasableCount: 0,
    }

    act(() => {
      root.render(
        <MemoryRouter initialEntries={["/workspace/courses/class/1/quiz/10"]}>
          <Routes>
            <Route
              path="/workspace/courses/class/:classId/quiz/:quizId"
              element={<TeacherQuizDetailView classId="1" quizId="10" onBack={vi.fn()} />}
            />
          </Routes>
        </MemoryRouter>,
      )
    })

    expect(container.textContent).toContain("Đã công bố kết quả")
    expect(container.querySelector('button[aria-label="Công bố kết quả"]')).toBeNull()
  })

  it("R5-T-01: disables the action while essay grading is still pending", () => {
    mocks.quizDetail = {
      ...mocks.quizDetail,
      resultReleaseMode: "Manual",
      submittedCount: 5,
      releasedCount: 0,
      pendingReleaseCount: 5,
      releasableCount: 0,
    }

    act(() => {
      root.render(
        <MemoryRouter initialEntries={["/workspace/courses/class/1/quiz/10"]}>
          <Routes>
            <Route
              path="/workspace/courses/class/:classId/quiz/:quizId"
              element={<TeacherQuizDetailView classId="1" quizId="10" onBack={vi.fn()} />}
            />
          </Routes>
        </MemoryRouter>,
      )
    })

    const awaitingButton = container.querySelector('button[aria-label="Chờ chấm bài"]')
    expect(awaitingButton).toBeTruthy()
    expect(awaitingButton.disabled).toBe(true)
  })

  it("R5-T-01: hides the release action when no student has submitted", () => {
    mocks.quizDetail = {
      ...mocks.quizDetail,
      resultReleaseMode: "Manual",
      submittedCount: 0,
      releasedCount: 0,
      pendingReleaseCount: 0,
      releasableCount: 0,
    }

    act(() => {
      root.render(
        <MemoryRouter initialEntries={["/workspace/courses/class/1/quiz/10"]}>
          <Routes>
            <Route
              path="/workspace/courses/class/:classId/quiz/:quizId"
              element={<TeacherQuizDetailView classId="1" quizId="10" onBack={vi.fn()} />}
            />
          </Routes>
        </MemoryRouter>,
      )
    })

    expect(container.querySelector('button[aria-label="Công bố kết quả"]')).toBeNull()
    expect(container.querySelector('button[aria-label="Chờ chấm bài"]')).toBeNull()
  })

  it("hides the manual result-release action when the quiz releases results automatically", () => {
    mocks.quizDetail = {
      ...mocks.quizDetail,
      resultReleaseMode: "Auto",
    }

    act(() => {
      root.render(
        <MemoryRouter initialEntries={["/workspace/courses/class/1/quiz/10"]}>
          <Routes>
            <Route
              path="/workspace/courses/class/:classId/quiz/:quizId"
              element={<TeacherQuizDetailView classId="1" quizId="10" onBack={vi.fn()} />}
            />
          </Routes>
        </MemoryRouter>,
      )
    })

    expect(findButtonByText(container, "Công bố kết quả")).toBeUndefined()
  })

  it("T4-BUG-04: exposes the same manual release action on the student submission page", async () => {
    mocks.quizDetail = {
      ...mocks.quizDetail,
      resultReleaseMode: "Manual",
      submittedCount: 2,
      releasedCount: 1,
      pendingReleaseCount: 1,
      releasableCount: 1,
    }
    mocks.releaseMutate.mockReturnValue({
      unwrap: vi.fn().mockResolvedValue({ releasedCount: 1 }),
    })

    act(() => {
      root.render(
        <MemoryRouter initialEntries={["/workspace/courses/class/1/quiz/10/submission/25"]}>
          <Routes>
            <Route
              path="/workspace/courses/class/:classId/quiz/:quizId/submission/:studentId"
              element={<TeacherQuizDetailView classId="1" quizId="10" onBack={vi.fn()} />}
            />
          </Routes>
        </MemoryRouter>,
      )
    })

    const releaseButton = findButtonByText(container, "Công bố thêm (1)")
    expect(releaseButton).toBeTruthy()

    act(() => {
      releaseButton.click()
    })
    expect(document.body.textContent).toContain("Công bố kết quả?")

    const confirmButton = Array.from(document.querySelectorAll("button"))
      .filter((button) => button.textContent?.trim() === "Công bố kết quả")
      .pop()
    await act(async () => {
      confirmButton.click()
    })

    expect(mocks.releaseMutate).toHaveBeenCalledWith({ classId: "1", quizId: "10" })
    expect(mocks.toastSuccess).toHaveBeenCalledTimes(1)
  })

  it("R5-T-04: right-pads the submissions action column away from the bottom-right FAB", () => {
    mocks.quizDetail = {
      ...mocks.quizDetail,
      resultReleaseMode: "Manual",
    }
    mocks.studentsResponse = {
      items: [
        {
          studentId: 25,
          id: 99,
          studentName: "Minh Anh",
          submissionStatus: "Submitted",
          score: 8,
          submittedAt: "2026-09-01T10:00:00Z",
        },
      ],
      totalCount: 1,
    }

    act(() => {
      root.render(
        <MemoryRouter initialEntries={["/workspace/courses/class/1/quiz/10?tab=submissions"]}>
          <Routes>
            <Route
              path="/workspace/courses/class/:classId/quiz/:quizId"
              element={<TeacherQuizDetailView classId="1" quizId="10" onBack={vi.fn()} />}
            />
          </Routes>
        </MemoryRouter>,
      )
    })

    const actionsHeader = Array.from(container.querySelectorAll("th"))
      .find((cell) => cell.textContent?.trim() === viCourses.grading.teacherQuiz.actions)
    expect(actionsHeader).toBeTruthy()
    expect(actionsHeader.className).toContain("pl-5")
    expect(actionsHeader.className).toContain("pr-12")
    expect(actionsHeader.className).toContain("min-w-[128px]")
    expect(actionsHeader.className).toContain("whitespace-nowrap")

    const actionCell = container.querySelector("table tbody tr td:last-child")
    expect(actionCell).toBeTruthy()
    expect(actionCell.className).toContain("pl-5")
    expect(actionCell.className).toContain("pr-12")
    expect(actionCell.className).toContain("min-w-[128px]")
  })

  it("BUG-14 quizUtils normalizes SCREAMING_SNAKE_CASE error codes and ja locale", () => {
    expect(getQuizErrorMessage({ data: { errorCode: "QUIZ_NO_QUESTIONS" } }, "vi")).toBe(
      "Vui lòng thêm ít nhất một câu hỏi trước khi đăng bài kiểm tra.",
    )
    expect(getQuizErrorMessage({ data: { errorCode: "QUIZ_INVALID_CLOSE_TIME" } }, "en")).toBe(
      "Choose a closing time after the opening time and the current time.",
    )
    expect(getQuizErrorMessage({ data: { errorCode: "CLASS_ARCHIVED" } }, "ja")).toBe(
      "クラスがアーカイブされているため、この操作を実行できません。",
    )
  })

  it("M3B: translates all 16 quiz error codes in vi, en, ja, and zh without English fallbacks in ja/zh", () => {
    const codes = [
      "QUIZ_NAME_REQUIRED",
      "QUIZ_INVALID_TIME_LIMIT",
      "QUIZ_INVALID_MAX_ATTEMPTS",
      "QUIZ_INVALID_PASS_PERCENT",
      "QUIZ_INVALID_OPEN_TIME",
      "QUIZ_OPEN_TIME_REQUIRED",
      "QUIZ_INVALID_CLOSE_TIME",
      "QUIZ_CLOSE_TIME_REQUIRED",
      "QUIZ_CLOSE_TIME_IN_PAST",
      "QUIZ_NO_QUESTIONS",
      "QUIZ_INVALID_QUESTION",
      "QUIZ_INVALID_QUESTION_TYPE",
      "QUIZ_QUESTION_CONTENT_REQUIRED",
      "QUIZ_INVALID_QUESTION_POINTS",
      "QUIZ_INVALID_TOTAL_SCORE",
      "CLASS_ARCHIVED",
    ]
    for (const code of codes) {
      const enMsg = getQuizErrorMessage({ data: { errorCode: code } }, "en")
      const viMsg = getQuizErrorMessage({ data: { errorCode: code } }, "vi")
      const jaMsg = getQuizErrorMessage({ data: { errorCode: code } }, "ja")
      const zhMsg = getQuizErrorMessage({ data: { errorCode: code } }, "zh")
      expect(enMsg).toBeTruthy()
      expect(viMsg).toBeTruthy()
      expect(jaMsg).toBeTruthy()
      expect(zhMsg).toBeTruthy()
      expect(jaMsg).not.toBe(enMsg)
      expect(zhMsg).not.toBe(enMsg)
    }
  })

  it("C8-01: maps server gradingStatus instead of inferring from score", () => {
    mocks.quizDetail = { ...mocks.quizDetail, resultReleaseMode: "Manual" }
    mocks.studentsResponse = {
      items: [
        {
          studentId: 25,
          id: 99,
          studentName: "Pending Essay",
          submissionStatus: "Submitted",
          score: 8,
          gradingStatus: "PendingManualGrading",
        },
        {
          studentId: 26,
          id: 98,
          studentName: "Pending Release",
          submissionStatus: "Submitted",
          score: 9,
          gradingStatus: "PendingRelease",
        },
        {
          studentId: 27,
          id: 97,
          studentName: "No Submission",
          submissionStatus: "NotSubmitted",
          gradingStatus: "NotSubmitted",
        },
      ],
      totalCount: 3,
    }

    act(() => {
      root.render(
        <MemoryRouter initialEntries={["/workspace/courses/class/1/quiz/10?tab=submissions"]}>
          <Routes>
            <Route
              path="/workspace/courses/class/:classId/quiz/:quizId"
              element={<TeacherQuizDetailView classId="1" quizId="10" onBack={vi.fn()} />}
            />
          </Routes>
        </MemoryRouter>,
      )
    })

    const pendingEssayRow = Array.from(container.querySelectorAll("tr")).find((row) =>
      row.textContent?.includes("Pending Essay"),
    )
    expect(pendingEssayRow?.textContent).toContain("Chờ chấm tự luận")
    expect(pendingEssayRow?.textContent).not.toContain(viCourses.grading.teacherQuiz.gradingGraded)
    expect(container.textContent).toContain("Chưa công bố")
  })

  it("C8-02: sends status, sortBy and sortDir to the students server query", () => {
    mocks.quizDetail = { ...mocks.quizDetail, resultReleaseMode: "Manual" }

    act(() => {
      root.render(
        <MemoryRouter initialEntries={["/workspace/courses/class/1/quiz/10?tab=submissions"]}>
          <Routes>
            <Route
              path="/workspace/courses/class/:classId/quiz/:quizId"
              element={<TeacherQuizDetailView classId="1" quizId="10" onBack={vi.fn()} />}
            />
          </Routes>
        </MemoryRouter>,
      )
    })

    expect(mocks.studentsQueryArgs).toMatchObject({
      search: "",
      status: "",
      sortBy: "",
      sortDir: "",
      page: 1,
      pageSize: 20,
    })
  })
})

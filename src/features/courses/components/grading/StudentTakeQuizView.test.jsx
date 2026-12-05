// @vitest-environment happy-dom
import React, { act } from "react"
import { createRoot } from "react-dom/client"
import { MemoryRouter, Route, Routes } from "react-router-dom"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import viCourses from "@/shared/i18n/locales/vi/courses"

const mocks = vi.hoisted(() => ({
  quizzes: [],
  startMutate: vi.fn(),
  saveMutate: vi.fn(),
  submitMutate: vi.fn(),
  resultQueryArgs: [],
  resultsByAttempt: {},
}))

vi.mock("@/shared/context/LanguageContext", () => ({
  useLanguage: () => ({ language: "vi", t: { courses: viCourses } }),
}))

vi.mock("@/shared/hooks/useTimezone", () => ({
  useTimezone: () => ({
    formatTime: () => "10:00",
    formatDateTime: (val) => String(val || ""),
  }),
}))

vi.mock("@/store/api/coursesApi", () => ({
  useGetStudentQuizzesQuery: () => ({
    currentData: mocks.quizzes,
    error: null,
    isLoading: false,
    isFetching: false,
    refetch: vi.fn(),
  }),
  useStartStudentQuizAttemptMutation: () => [mocks.startMutate, { isLoading: false }],
  useSaveStudentQuizAnswersMutation: () => [mocks.saveMutate, { isLoading: false }],
  useSubmitStudentQuizAttemptMutation: () => [mocks.submitMutate, { isLoading: false }],
  useGetStudentQuizResultQuery: (args, options) => {
    if (!options?.skip) {
      mocks.resultQueryArgs.push(args)
    }
    const key = args?.attempt ?? "latest"
    return {
      currentData: options?.skip ? undefined : (mocks.resultsByAttempt[key] ?? null),
      error: null,
      isLoading: false,
      isFetching: false,
      refetch: vi.fn(),
    }
  },
}))

import StudentTakeQuizView from "./StudentTakeQuizView"

describe("BUG-04 & BUG-05 StudentTakeQuizView", () => {
  let container
  let root

  beforeEach(() => {
    globalThis.IS_REACT_ACT_ENVIRONMENT = true
    mocks.resultQueryArgs = []
    mocks.startMutate.mockReset()
    mocks.saveMutate.mockReset()
    mocks.submitMutate.mockReset()
    mocks.quizzes = [
      {
        id: 20,
        name: "Shuffled Quiz",
        status: "Open",
        recordStatus: "Submitted",
        timeLimitMinutes: 30,
        maxAttempts: 3,
        remainingAttempts: 1,
      },
    ]
    mocks.resultsByAttempt = {
      latest: {
        id: 20,
        attemptNumber: 2,
        displayScore: 4,
        maxDisplayScore: 10,
        passed: null,
        status: "PendingGrading",
        submittedAt: "2026-06-02T10:00:00Z",
        timeSpentSeconds: 120,
        attempts: [
          { attemptNumber: 1, displayScore: 8, maxDisplayScore: 10, passed: true },
          { attemptNumber: 2, displayScore: 4, maxDisplayScore: 10, passed: null },
        ],
        questions: [
          {
            questionId: 1,
            type: "MultipleChoiceSingle",
            content: "Pick B",
            options: ["B-displayed-first", "A-displayed-second"],
            studentOptions: ["0"],
            correctAnswers: ["0"],
            isCorrect: true,
            pointsEarned: 4,
            points: 4,
          },
          {
            questionId: 2,
            type: "Essay",
            content: "Write essay",
            pointsEarned: null,
            points: 6,
            status: "Pending",
          },
        ],
      },
      1: {
        id: 20,
        attemptNumber: 1,
        displayScore: 8,
        maxDisplayScore: 10,
        passed: true,
        status: "Graded",
        submittedAt: "2026-06-01T10:00:00Z",
        timeSpentSeconds: 90,
        attempts: [
          { attemptNumber: 1, displayScore: 8, maxDisplayScore: 10, passed: true },
          { attemptNumber: 2, displayScore: 4, maxDisplayScore: 10, passed: null },
        ],
        questions: [
          {
            questionId: 1,
            type: "MultipleChoiceSingle",
            content: "Pick B",
            options: ["A-orig", "B-orig"],
            studentOptions: ["1"],
            correctAnswers: ["1"],
            isCorrect: true,
            pointsEarned: 8,
            points: 10,
          },
        ],
      },
    }

    container = document.createElement("div")
    document.body.appendChild(container)
    root = createRoot(container)
  })

  afterEach(() => {
    act(() => root.unmount())
    container.remove()
  })

  it("M3B: renders safe question image/audio in the result view and blocks unsafe media URLs", () => {
    const safeImage = "https://cdn.example.com/result-question.png"
    const safeAudio = "https://cdn.example.com/result-question.mp3"
    mocks.resultsByAttempt.latest.questions[0] = {
      ...mocks.resultsByAttempt.latest.questions[0],
      mediaUrl: safeImage,
      audioUrl: safeAudio,
    }

    const renderResult = () => {
      act(() => {
        root.render(
          <MemoryRouter initialEntries={["/workspace/courses/class/1/quiz/20/take?step=result"]}>
            <Routes>
              <Route
                path="/workspace/courses/class/:classId/quiz/:quizId/take"
                element={<StudentTakeQuizView />}
              />
            </Routes>
          </MemoryRouter>,
        )
      })
    }

    renderResult()

    expect(container.querySelector(`img[src="${safeImage}"]`)).toBeTruthy()
    expect(container.querySelector(`audio[src="${safeAudio}"]`)).toBeTruthy()

    mocks.resultsByAttempt.latest.questions[0] = {
      ...mocks.resultsByAttempt.latest.questions[0],
      mediaUrl: "javascript:alert(1)",
      audioUrl: "javascript:alert(1)",
    }
    act(() => root.unmount())
    root = createRoot(container)
    renderResult()

    expect(container.querySelector("img")).toBeNull()
    expect(container.querySelector("audio")).toBeNull()
  })

  it("BUG-05: renders provisional score label & note for pending essays and switches attempts via Attempt Switcher", () => {
    act(() => {
      root.render(
        <MemoryRouter initialEntries={["/workspace/courses/class/1/quiz/20/take?step=result"]}>
          <Routes>
            <Route
              path="/workspace/courses/class/:classId/quiz/:quizId/take"
              element={<StudentTakeQuizView />}
            />
          </Routes>
        </MemoryRouter>,
      )
    })

    expect(container.textContent).toContain(viCourses.grading.studentQuiz.provisionalScore)
    expect(container.textContent).toContain(viCourses.grading.studentQuiz.provisionalScoreNote)
    expect(container.textContent).toContain("4/10")

    const tabList = container.querySelector('[role="tablist"]')
    expect(tabList).toBeTruthy()
    const attempt1Tab = Array.from(tabList.querySelectorAll('[role="tab"]')).find((t) =>
      t.textContent?.includes("Lần 1"),
    )
    expect(attempt1Tab).toBeTruthy()

    act(() => {
      attempt1Tab.click()
    })

    expect(mocks.resultQueryArgs.some((a) => a.attempt === 1)).toBe(true)
    expect(container.textContent).toContain("8/10")
    expect(container.textContent).toContain("B-orig")
  })

  it("BUG-04: submits 0-based displayed option index when taking a shuffled quiz", async () => {
    mocks.quizzes = [
      {
        id: 20,
        name: "Shuffled Quiz",
        status: "Open",
        recordStatus: "NotStarted",
        timeLimitMinutes: 30,
        maxAttempts: 3,
        remainingAttempts: 3,
      },
    ]
    mocks.startMutate.mockReturnValue({
      unwrap: vi.fn().mockResolvedValue({
        recordId: 77,
        attemptNumber: 1,
        startedAt: new Date().toISOString(),
        timeLimitMinutes: 30,
        questions: [
          {
            id: 1,
            type: "MultipleChoiceSingle",
            content: "Choose shuffled option",
            points: 5,
            options: ["Shuffled-0", "Shuffled-1"],
          },
        ],
      }),
    })
    mocks.saveMutate.mockReturnValue({
      unwrap: vi.fn().mockResolvedValue({ success: true }),
    })
    mocks.submitMutate.mockReturnValue({
      unwrap: vi.fn().mockResolvedValue({
        id: 20,
        attemptNumber: 1,
        displayScore: 5,
        maxDisplayScore: 10,
        passed: true,
        questions: [],
      }),
    })

    act(() => {
      root.render(
        <MemoryRouter initialEntries={["/workspace/courses/class/1/quiz/20/take"]}>
          <Routes>
            <Route
              path="/workspace/courses/class/:classId/quiz/:quizId/take"
              element={<StudentTakeQuizView />}
            />
          </Routes>
        </MemoryRouter>,
      )
    })

    const startBtn = Array.from(container.querySelectorAll("button")).find((b) =>
      b.textContent?.includes(viCourses.grading.studentQuiz.startQuiz),
    )
    await act(async () => {
      startBtn.click()
    })

    const opt0Btn = Array.from(container.querySelectorAll("button")).find((b) =>
      b.textContent?.includes("Shuffled-0"),
    )
    act(() => {
      opt0Btn.click()
    })

    const submitBtn = Array.from(container.querySelectorAll("button")).find((b) =>
      b.textContent?.trim() === viCourses.grading.studentQuiz.submit,
    )
    act(() => {
      submitBtn.click()
    })

    const confirmSubmitBtn = Array.from(container.querySelectorAll("button")).find((b) =>
      b.textContent?.includes(viCourses.grading.studentQuiz.confirmSubmit),
    )
    await act(async () => {
      confirmSubmitBtn.click()
    })

    expect(mocks.submitMutate).toHaveBeenCalledWith({
      classId: "1",
      quizId: "20",
      answers: [
        {
          questionId: 1,
          selectedOptions: ["0"],
          fillText: null,
          isMarkedForReview: false,
        },
      ],
    })
  })

  it("BUG-05: defensively renders pure PascalCase resultData with provisional score and Attempt Switcher", () => {
    mocks.resultsByAttempt = {
      latest: {
        Id: 20,
        AttemptNumber: 2,
        DisplayScore: 6.5,
        MaxDisplayScore: 10,
        Passed: null,
        Status: "PendingGrading",
        SubmittedAt: "2026-06-02T10:00:00Z",
        TimeSpentSeconds: 120,
        Attempts: [
          { AttemptNumber: 1, DisplayScore: 8, MaxDisplayScore: 10, Passed: true },
          { AttemptNumber: 2, DisplayScore: 6.5, MaxDisplayScore: 10, Passed: null },
        ],
        Questions: [],
      },
    }

    act(() => {
      root.render(
        <MemoryRouter initialEntries={["/workspace/courses/class/1/quiz/20/take?step=result"]}>
          <Routes>
            <Route
              path="/workspace/courses/class/:classId/quiz/:quizId/take"
              element={<StudentTakeQuizView />}
            />
          </Routes>
        </MemoryRouter>,
      )
    })

    expect(container.textContent).toContain("6.5/10")
    expect(container.textContent).toContain(viCourses.grading.studentQuiz.provisionalScore)
    expect(container.textContent).toContain(viCourses.grading.studentQuiz.provisionalScoreNote)

    const tabList = container.querySelector('[role="tablist"]')
    expect(tabList).toBeTruthy()
    const tabs = Array.from(tabList.querySelectorAll('[role="tab"]'))
    expect(tabs.some((tab) => tab.textContent?.includes("Lần 1"))).toBe(true)
    expect(tabs.some((tab) => tab.textContent?.includes("Lần 2"))).toBe(true)

    const stickyFooter = container.querySelector(".fixed.bottom-0")
    expect(stickyFooter).toBeTruthy()
    expect(stickyFooter.className).toContain("z-30")
  })

  it("rejects unsafe javascript: question media URLs and hides broken images on error", () => {
    mocks.resultsByAttempt = {
      latest: {
        id: 20,
        attemptNumber: 1,
        displayScore: 10,
        maxDisplayScore: 10,
        passed: true,
        status: "Graded",
        submittedAt: "2026-06-02T10:00:00Z",
        timeSpentSeconds: 60,
        attempts: [{ attemptNumber: 1, displayScore: 10, maxDisplayScore: 10, passed: true }],
        questions: [
          {
            questionId: 1,
            type: "MultipleChoiceSingle",
            content: "Unsafe URL question",
            mediaUrl: "javascript:alert(1)",
            options: ["A"],
            studentOptions: ["0"],
            correctAnswers: ["0"],
            isCorrect: true,
            pointsEarned: 5,
          },
          {
            questionId: 2,
            type: "MultipleChoiceSingle",
            content: "Broken image question",
            mediaUrl: "https://cdn.example.com/missing-question.png",
            options: ["A"],
            studentOptions: ["0"],
            correctAnswers: ["0"],
            isCorrect: true,
            pointsEarned: 5,
          },
        ],
      },
    }

    act(() => {
      root.render(
        <MemoryRouter initialEntries={["/workspace/courses/class/1/quiz/20/take?step=result"]}>
          <Routes>
            <Route
              path="/workspace/courses/class/:classId/quiz/:quizId/take"
              element={<StudentTakeQuizView />}
            />
          </Routes>
        </MemoryRouter>,
      )
    })

    const imgs = Array.from(container.querySelectorAll("img"))
    expect(imgs.some((img) => (img.getAttribute("src") || "").includes("javascript:"))).toBe(false)
    expect(imgs).toHaveLength(1)
    expect(imgs[0].getAttribute("src")).toBe("https://cdn.example.com/missing-question.png")

    act(() => {
      imgs[0].dispatchEvent(new Event("error"))
    })

    expect(container.querySelectorAll("img")).toHaveLength(0)
  })

  it("uses dark:bg-[#B20514] text-white (never dark:bg-[#FF6B6B] text-white) on MultipleChoiceMultiple checkbox", async () => {
    mocks.quizzes = [
      {
        id: 20,
        name: "Multi Quiz",
        status: "Open",
        recordStatus: "NotStarted",
        timeLimitMinutes: 30,
        maxAttempts: 3,
        remainingAttempts: 3,
      },
    ]
    mocks.startMutate.mockReturnValue({
      unwrap: vi.fn().mockResolvedValue({
        recordId: 88,
        attemptNumber: 1,
        startedAt: new Date().toISOString(),
        timeLimitMinutes: 30,
        questions: [
          {
            id: 1,
            type: "MultipleChoiceMultiple",
            content: "Pick multiple",
            points: 10,
            options: ["Opt A", "Opt B"],
          },
        ],
      }),
    })

    act(() => {
      root.render(
        <MemoryRouter initialEntries={["/workspace/courses/class/1/quiz/20/take"]}>
          <Routes>
            <Route
              path="/workspace/courses/class/:classId/quiz/:quizId/take"
              element={<StudentTakeQuizView />}
            />
          </Routes>
        </MemoryRouter>,
      )
    })

    const startBtn = Array.from(container.querySelectorAll("button")).find((b) =>
      b.textContent?.includes(viCourses.grading.studentQuiz.startQuiz),
    )
    await act(async () => {
      startBtn.click()
    })

    const optBtn = Array.from(container.querySelectorAll("button")).find((b) =>
      b.textContent?.includes("Opt A"),
    )
    act(() => {
      optBtn.click()
    })

    const checkBox = optBtn.querySelector('span[aria-hidden="true"]')
    expect(checkBox).toBeTruthy()
    expect(checkBox.className).toContain("dark:bg-[#B20514]")
    expect(checkBox.className).toContain("text-white")
    expect(checkBox.className).not.toContain("dark:bg-[#FF6B6B]")
  })

  const renderTakingQuiz = async ({ withBackRoute = false } = {}) => {
    mocks.quizzes = [
      {
        id: 20,
        name: "Mobile Quiz",
        status: "Open",
        recordStatus: "NotStarted",
        timeLimitMinutes: 30,
        maxAttempts: 3,
        remainingAttempts: 3,
      },
    ]
    mocks.startMutate.mockReturnValue({
      unwrap: vi.fn().mockResolvedValue({
        recordId: 77,
        attemptNumber: 1,
        startedAt: new Date().toISOString(),
        timeLimitMinutes: 30,
        questions: [
          {
            id: 1,
            type: "MultipleChoiceSingle",
            content: "Pick one",
            points: 5,
            options: ["Option A", "Option B"],
          },
        ],
      }),
    })
    mocks.saveMutate.mockReturnValue({
      unwrap: vi.fn().mockResolvedValue({ success: true }),
    })

    const entries = withBackRoute
      ? ["/workspace/courses/class/1", "/workspace/courses/class/1/quiz/20/take"]
      : ["/workspace/courses/class/1/quiz/20/take"]

    act(() => {
      root.render(
        <MemoryRouter initialEntries={entries} initialIndex={entries.length - 1}>
          <Routes>
            <Route path="/workspace/courses/class/1" element={<div>COURSE_HOME</div>} />
            <Route
              path="/workspace/courses/class/:classId/quiz/:quizId/take"
              element={<StudentTakeQuizView />}
            />
          </Routes>
        </MemoryRouter>,
      )
    })

    const startBtn = Array.from(container.querySelectorAll("button")).find((b) =>
      b.textContent?.includes(viCourses.grading.studentQuiz.startQuiz),
    )
    await act(async () => {
      startBtn.click()
    })
  }

  it("W1-09: keeps the quiz header and footer usable on a 390px viewport", async () => {
    await renderTakingQuiz()

    const title = container.querySelector("h1")
    expect(title.className).toContain("min-w-0")
    expect(title.className).toContain("flex-1")
    expect(title.className).toContain("truncate")

    const timerText = Array.from(container.querySelectorAll("span")).find((span) =>
      /^\d{2}:\d{2}$/.test(span.textContent || ""),
    )
    expect(timerText).toBeTruthy()
    const timerBox = timerText.closest("div")
    expect(timerBox.className).toContain("shrink-0")
    expect(timerBox.className).toContain("whitespace-nowrap")

    const submitBtn = Array.from(container.querySelectorAll("button")).find(
      (b) => b.textContent?.trim() === viCourses.grading.studentQuiz.submit,
    )
    expect(submitBtn).toBeTruthy()
    expect(submitBtn.className).toContain("min-h-[44px]")
    expect(submitBtn.parentElement.className).toContain("flex-wrap")
  })

  it("W1-09: shows a pending-release state instead of a fake score when displayScore is null", () => {
    mocks.resultsByAttempt = {
      latest: {
        id: 20,
        attemptNumber: 1,
        displayScore: null,
        maxDisplayScore: 10,
        status: "PendingGrading",
        resultsReleased: false,
        questions: [],
      },
    }

    act(() => {
      root.render(
        <MemoryRouter initialEntries={["/workspace/courses/class/1/quiz/20/take?step=result"]}>
          <Routes>
            <Route
              path="/workspace/courses/class/:classId/quiz/:quizId/take"
              element={<StudentTakeQuizView />}
            />
          </Routes>
        </MemoryRouter>,
      )
    })

    expect(container.textContent).toContain(
      viCourses.grading.studentQuiz.resultPendingRelease,
    )
    expect(container.textContent).not.toMatch(/\b0\s*\/\s*10\b/)
  })

  it("W1-10: blocks beforeunload while an attempt is active", async () => {
    await renderTakingQuiz()

    const event = new Event("beforeunload", { cancelable: true })
    window.dispatchEvent(event)

    expect(event.defaultPrevented).toBe(true)
  })

  it("W1-10: does not block beforeunload when no attempt is active", () => {
    act(() => {
      root.render(
        <MemoryRouter initialEntries={["/workspace/courses/class/1/quiz/20/take?step=result"]}>
          <Routes>
            <Route
              path="/workspace/courses/class/:classId/quiz/:quizId/take"
              element={<StudentTakeQuizView />}
            />
          </Routes>
        </MemoryRouter>,
      )
    })

    const event = new Event("beforeunload", { cancelable: true })
    window.dispatchEvent(event)

    expect(event.defaultPrevented).toBe(false)
  })

  it("W1-10: confirms before leaving the active attempt and navigates only when accepted", async () => {
    const originalConfirm = window.confirm
    const confirmSpy = vi.fn(() => false)
    window.confirm = confirmSpy

    try {
      await renderTakingQuiz({ withBackRoute: true })

      const backBtn = container.querySelector('button[aria-label="Quay lại"]')
      expect(backBtn).toBeTruthy()

      act(() => {
        backBtn.click()
      })
      expect(confirmSpy).toHaveBeenCalledTimes(1)
      expect(container.textContent).not.toContain("COURSE_HOME")

      confirmSpy.mockReturnValue(true)
      act(() => {
        backBtn.click()
      })
      expect(confirmSpy).toHaveBeenCalledTimes(2)
      expect(container.textContent).toContain("COURSE_HOME")
    } finally {
      window.confirm = originalConfirm
    }
  })
})

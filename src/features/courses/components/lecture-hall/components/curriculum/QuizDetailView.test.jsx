// @vitest-environment happy-dom
import React, { act } from "react"
import { createRoot } from "react-dom/client"
import { MemoryRouter, Route, Routes } from "react-router-dom"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import viCourses from "@/shared/i18n/locales/vi/courses"

vi.mock("@/shared/context/LanguageContext", () => ({
  useLanguage: () => ({ language: "vi", t: { courses: viCourses } }),
}))

vi.mock("@/shared/hooks/useTimezone", () => ({
  useTimezone: () => ({ formatDateTime: (val) => String(val) }),
}))

import QuizDetailView from "./QuizDetailView"

describe("Quiz 902 Upcoming — QuizDetailView", () => {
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

  it("renders disabled locked CTA instead of active Start Quiz button when quiz is Upcoming", () => {
    act(() => {
      root.render(
        <MemoryRouter initialEntries={["/workspace/learning/class/1"]}>
          <Routes>
            <Route
              path="/workspace/learning/class/:id"
              element={
                <QuizDetailView
                  itemData={{
                    itemId: 902,
                    quiz: {
                      id: 902,
                      name: "Quiz 902",
                      status: "Upcoming",
                      openTime: "2099-06-01T10:00:00Z",
                      closeTime: "2099-06-10T10:00:00Z",
                      timeLimitMinutes: 30,
                      totalQuestions: 5,
                    },
                  }}
                  sectionData={{ name: "Section 1" }}
                  onBack={vi.fn()}
                />
              }
            />
          </Routes>
        </MemoryRouter>,
      )
    })

    const buttons = Array.from(container.querySelectorAll("button"))
    const lockedButton = buttons.find((b) =>
      b.textContent?.includes(viCourses.grading.studentQuiz.notOpenYet),
    )
    const startButton = buttons.find((b) =>
      b.textContent?.includes(viCourses.grading.startQuizBtn),
    )

    expect(lockedButton).toBeTruthy()
    expect(lockedButton.disabled).toBe(true)
    expect(startButton).toBeUndefined()
    expect(container.textContent).toContain(viCourses.grading.badgeUpcomingOpen)
  })

  it('renders "Không thể làm bài" when status is Closed with remainingAttempts: 1', () => {
    act(() => {
      root.render(
        <MemoryRouter initialEntries={["/workspace/learning/class/1"]}>
          <Routes>
            <Route
              path="/workspace/learning/class/:id"
              element={
                <QuizDetailView
                  itemData={{
                    itemId: 906,
                    quiz: {
                      id: 906,
                      name: "Quiz 906",
                      status: "Closed",
                      openTime: "2020-01-01T10:00:00Z",
                      closeTime: "2099-06-10T10:00:00Z",
                      timeLimitMinutes: 30,
                      totalQuestions: 5,
                      remainingAttempts: 1,
                    },
                  }}
                  sectionData={{ name: "Section 1" }}
                  onBack={vi.fn()}
                />
              }
            />
          </Routes>
        </MemoryRouter>,
      )
    })

    const buttons = Array.from(container.querySelectorAll("button"))
    const startButton = buttons.find((b) =>
      b.textContent?.includes(viCourses.grading.startQuizBtn),
    )

    expect(startButton).toBeUndefined()
    expect(container.textContent).toContain(viCourses.grading.studentQuiz.cannotTakeQuiz)
  })

  it('renders "Không thể làm bài" when status is Closed with remainingAttempts undefined', () => {
    act(() => {
      root.render(
        <MemoryRouter initialEntries={["/workspace/learning/class/1"]}>
          <Routes>
            <Route
              path="/workspace/learning/class/:id"
              element={
                <QuizDetailView
                  itemData={{
                    itemId: 907,
                    quiz: {
                      id: 907,
                      name: "Quiz 907",
                      status: "Closed",
                      openTime: "2020-01-01T10:00:00Z",
                      closeTime: "2099-06-10T10:00:00Z",
                      timeLimitMinutes: 30,
                      totalQuestions: 5,
                    },
                  }}
                  sectionData={{ name: "Section 1" }}
                  onBack={vi.fn()}
                />
              }
            />
          </Routes>
        </MemoryRouter>,
      )
    })

    const buttons = Array.from(container.querySelectorAll("button"))
    const startButton = buttons.find((b) =>
      b.textContent?.includes(viCourses.grading.startQuizBtn),
    )

    expect(startButton).toBeUndefined()
    expect(container.textContent).toContain(viCourses.grading.studentQuiz.cannotTakeQuiz)
  })

  it("never renders Start Quiz alongside cannotTakeQuiz when !isDone and remainingAttempts is 0", () => {
    act(() => {
      root.render(
        <MemoryRouter initialEntries={["/workspace/learning/class/1"]}>
          <Routes>
            <Route
              path="/workspace/learning/class/:id"
              element={
                <QuizDetailView
                  itemData={{
                    itemId: 908,
                    quiz: {
                      id: 908,
                      name: "Quiz 908",
                      status: "Published",
                      openTime: "2020-01-01T10:00:00Z",
                      closeTime: "2099-06-10T10:00:00Z",
                      maxAttempts: 1,
                      remainingAttempts: 0,
                    },
                  }}
                  sectionData={{ name: "Section 1" }}
                  onBack={vi.fn()}
                />
              }
            />
          </Routes>
        </MemoryRouter>,
      )
    })

    const buttons = Array.from(container.querySelectorAll("button"))
    expect(
      buttons.find((b) => b.textContent?.includes(viCourses.grading.startQuizBtn)),
    ).toBeUndefined()
    expect(container.textContent).toContain(viCourses.grading.studentQuiz.cannotTakeQuiz)
  })

  it("prioritizes isClosed and isExpired over isUpcoming", () => {
    for (const quiz of [
      {
        id: 909,
        name: "Closed Future Quiz",
        status: "Closed",
        openTime: "2099-06-01T10:00:00Z",
        closeTime: "2099-06-10T10:00:00Z",
        remainingAttempts: 1,
      },
      {
        id: 910,
        name: "Expired Future OpenTime Quiz",
        status: "Published",
        openTime: "2099-06-01T10:00:00Z",
        closeTime: "2020-01-01T10:00:00Z",
        remainingAttempts: 1,
      },
    ]) {
      act(() => {
        root.render(
          <MemoryRouter initialEntries={["/workspace/learning/class/1"]}>
            <Routes>
              <Route
                path="/workspace/learning/class/:id"
                element={
                  <QuizDetailView
                    itemData={{ itemId: quiz.id, quiz }}
                    sectionData={{ name: "Section 1" }}
                    onBack={vi.fn()}
                  />
                }
              />
            </Routes>
          </MemoryRouter>,
        )
      })

      expect(container.textContent).toContain(viCourses.grading.studentQuiz.cannotTakeQuiz)
      expect(container.textContent).not.toContain(viCourses.grading.studentQuiz.notOpenYet)
    }
  })
})

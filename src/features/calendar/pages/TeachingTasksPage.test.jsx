// @vitest-environment happy-dom
import React from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { describe, expect, it, vi } from "vitest"
import TeachingTasksPage from "./TeachingTasksPage"
import { translations } from "@/shared/i18n"

const mockNavigate = vi.fn()

vi.mock("react-router-dom", () => ({
  useNavigate: () => mockNavigate,
  useSearchParams: () => [new URLSearchParams(), vi.fn()],
}))

vi.mock("@/shared/context/LanguageContext", () => ({
  useLanguage: () => ({
    language: "vi",
    t: translations.vi,
  }),
}))

vi.mock("@/shared/hooks/useTimezone", () => ({
  useTimezone: () => ({
    formatDateMonth: () => "01/09/2026",
    formatScheduleTime: () => "19:00",
    formatDateTime: () => "01/09/2026 19:00",
  }),
}))

vi.mock("@/store/api/coursesApi", () => ({
  useGetAllClassesQuery: () => ({
    currentData: { data: [] },
    isLoading: false,
    isFetching: false,
    error: null,
    refetch: vi.fn(),
  }),
  useGetScheduleSessionsQuery: () => ({
    currentData: { data: [] },
    isLoading: false,
    error: null,
    refetch: vi.fn(),
  }),
}))

vi.mock("@/features/courses/components/assignments/TeachingTasksSection", () => ({
  default: ({ emptyLabel }) => <div data-testid="teaching-tasks-empty">{emptyLabel}</div>,
}))

vi.mock("@/features/courses/components/sessions/UpcomingSessionsPanel", () => ({
  default: ({ onViewSchedule, viewClassLabel }) => (
    <button
      type="button"
      data-testid="view-schedule-btn"
      data-view-class-label={viewClassLabel}
      onClick={onViewSchedule}
    >
      view-schedule
    </button>
  ),
}))

describe("TeachingTasksPage i18n (M3B)", () => {
  it("passes localized vi emptyText instead of hardcoded English 'No teaching tasks available.'", () => {
    const html = renderToStaticMarkup(<TeachingTasksPage />)
    expect(html).toContain(translations.vi.courses.grading.noTeachingTasks)
    expect(html).not.toContain("No teaching tasks available")
  })

  it("navigates to /workspace/events?view=calendar&preset=teaching on viewSchedule", async () => {
    const { act } = await import("react")
    const { createRoot } = await import("react-dom/client")
    globalThis.IS_REACT_ACT_ENVIRONMENT = true
    const container = document.createElement("div")
    document.body.appendChild(container)
    const root = createRoot(container)
    act(() => {
      root.render(<TeachingTasksPage />)
    })
    const btn = container.querySelector('[data-testid="view-schedule-btn"]')
    expect(btn).toBeTruthy()
    act(() => {
      btn.click()
    })
    expect(mockNavigate).toHaveBeenCalledWith(
      "/workspace/events?view=calendar&preset=teaching",
    )
    act(() => root.unmount())
    container.remove()
  })
})

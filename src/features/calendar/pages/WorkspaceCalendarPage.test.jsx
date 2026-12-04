// @vitest-environment happy-dom
import React from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { describe, expect, it, vi } from "vitest"
import WorkspaceCalendarPage from "./WorkspaceCalendarPage"
import { translations } from "@/shared/i18n"

vi.mock("react-router-dom", () => ({
  useNavigate: () => vi.fn(),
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
  default: () => <div data-testid="upcoming-sessions-panel" />,
}))

describe("WorkspaceCalendarPage i18n (M3B)", () => {
  it("passes localized vi emptyText instead of hardcoded English 'No teaching tasks available.'", () => {
    const html = renderToStaticMarkup(<WorkspaceCalendarPage />)
    expect(html).toContain(translations.vi.courses.grading.noTeachingTasks)
    expect(html).not.toContain("No teaching tasks available")
  })
})

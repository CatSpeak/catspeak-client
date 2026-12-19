// @vitest-environment happy-dom
import React, { act } from "react"
import { createRoot } from "react-dom/client"
import { MemoryRouter, Route, Routes } from "react-router-dom"
import { beforeEach, describe, expect, it, vi } from "vitest"

const state = vi.hoisted(() => ({
  discoverArgs: null,
  isAuthenticated: false,
  isTeacher: false,
  navigate: vi.fn(),
  openAuthModal: vi.fn(),
}))

vi.mock("react-router-dom", async (importOriginal) => ({
  ...(await importOriginal()),
  useNavigate: () => state.navigate,
}))

vi.mock("react-redux", () => ({
  useDispatch: () => vi.fn(),
  useSelector: () => state.isAuthenticated,
}))

vi.mock("@/shared/context/LanguageContext", () => ({
  useLanguage: () => ({ t: { calendar: {} }, language: "vi" }),
}))

vi.mock("@/store/api/eventsApi", () => ({
  useGetEventTopicsQuery: () => ({
    data: {
      items: [
        { id: 1, slug: "exam-prep" },
        { id: 2, slug: "career" },
      ],
    },
  }),
  useGetEventCountsQuery: () => ({
    data: { counts: [] },
    isFetching: false,
  }),
  useDiscoverEventsQuery: (args) => {
    state.discoverArgs = args
    const payload = {
      events: [],
      total: 0,
      hasMore: false,
      topicFacets: { all: 0, "exam-prep": { count: 0 }, career: { count: 0 } },
    }
    return {
      data: payload,
      currentData: payload,
      isLoading: false,
      isFetching: false,
      isError: false,
      refetch: vi.fn(),
    }
  },
  useLazyDiscoverEventsQuery: () => [vi.fn()],
  useSaveEventBookmarkMutation: () => [vi.fn(), { isLoading: false }],
  useDeleteEventBookmarkMutation: () => [vi.fn(), { isLoading: false }],
}))

vi.mock("@/features/auth/hooks/useAuth", () => ({
  useAuth: () => ({
    user: state.isAuthenticated ? { accountId: 7, id: 7 } : null,
    isAuthenticated: state.isAuthenticated,
  }),
}))

vi.mock("@/store/slices/authSlice", async (importOriginal) => ({
  ...(await importOriginal()),
  selectIsAuthenticated: () => state.isAuthenticated,
}))

vi.mock("@/shared/context/AuthModalContext", () => ({
  useAuthModal: () => ({ openAuthModal: state.openAuthModal }),
}))

vi.mock("@/features/courses/components/RoleSwitcher", () => ({
  useRoleOverride: () => ({ isTeacher: state.isTeacher }),
}))

vi.mock("@/shared/hooks/useTimezone", () => ({
  useTimezone: () => ({ userTimeZone: "UTC", formatDateTime: (v) => String(v || ""), formatDate: (v) => String(v || "") }),
}))

vi.mock("@/features/calendar/components/DiscoverySpotlight", () => ({
  default: () => <div data-testid="discovery-spotlight" />,
}))

vi.mock("@/features/calendar/components/EventDetailModal/index", () => ({
  default: ({ event, onClose }) => (
    <div
      data-testid="event-detail"
      data-event-id={event?.eventId ?? ""}
      data-occurrence-id={event?.occurrenceId ?? ""}
      data-token={event?.token ?? ""}
    >
      <button type="button" data-testid="close-detail" onClick={onClose} />
    </div>
  ),
}))

vi.mock("@/features/calendar/components/CreateEventPermissionModal", () => ({
  default: ({ open }) => (open ? <div data-testid="permission-modal" /> : null),
}))

import CalendarPage from "../pages/CalendarPage"

const mount = (entry = "/cat-speak/calendar") => {
  globalThis.IS_REACT_ACT_ENVIRONMENT = true
  const container = document.createElement("div")
  document.body.appendChild(container)
  const root = createRoot(container)
  act(() => {
    root.render(
      <MemoryRouter initialEntries={[entry]}>
        <Routes>
          <Route path="/:lang/cat-speak/calendar" element={<CalendarPage />} />
          <Route path="/cat-speak/calendar" element={<CalendarPage />} />
        </Routes>
      </MemoryRouter>,
    )
  })
  return { container, root }
}

describe("CalendarPage P1 navigation", () => {
  beforeEach(() => {
    state.discoverArgs = null
    state.isAuthenticated = false
    state.isTeacher = false
    state.navigate.mockReset()
    state.openAuthModal.mockReset()
  })

  it("opens detail from ?eventId=, ?occurrenceId=, ?token= URL guards and clears params on close", () => {
    const { container, root } = mount("/cat-speak/calendar?eventId=5&occurrenceId=42&token=tok123")

    const modal = container.querySelector('[data-testid="event-detail"]')
    expect(modal).not.toBeNull()
    expect(modal.dataset.eventId).toBe("5")
    expect(modal.dataset.occurrenceId).toBe("42")
    expect(modal.dataset.token).toBe("tok123")

    act(() => container.querySelector('[data-testid="close-detail"]').click())
    expect(container.querySelector('[data-testid="event-detail"]')).toBeNull()

    act(() => root.unmount())
    container.remove()
  })

  it("isolates discovery query by route community and falls back to active language", () => {
    const jaMount = mount("/ja/cat-speak/calendar")
    expect(state.discoverArgs).toMatchObject({ community: "ja", page: 1, sort: "soonest" })
    act(() => jaMount.root.unmount())
    jaMount.container.remove()

    const fallbackMount = mount("/cat-speak/calendar")
    expect(state.discoverArgs).toMatchObject({ community: "vi", page: 1, sort: "soonest" })
    act(() => fallbackMount.root.unmount())
    fallbackMount.container.remove()
  })

  it("forwards active topic filter slugs to discover query and resets on Clear", () => {
    const { container, root } = mount("/zh/cat-speak/calendar")
    const chipGroup = container.querySelector('[role="group"][aria-label="Topics"]')
    const examChip = Array.from(chipGroup.querySelectorAll("button")).find((b) =>
      b.textContent.includes("Exam Prep"),
    )

    act(() => examChip.click())
    expect(state.discoverArgs).toMatchObject({
      community: "zh",
      topicSlugs: ["exam-prep"],
      page: 1,
      pageSize: 24,
      sort: "soonest",
    })

    const allChip = Array.from(chipGroup.querySelectorAll("button")).find((b) =>
      b.textContent.includes("All topics"),
    )
    act(() => allChip.click())
    expect(state.discoverArgs.topicSlugs).toBeUndefined()

    act(() => root.unmount())
    container.remove()
  })

  it("enforces Teacher gating on Create Event", () => {
    const guest = mount("/en/cat-speak/calendar")
    act(() => guest.container.querySelector('button[aria-label="Create Event"]').click())
    expect(state.openAuthModal).toHaveBeenCalledWith("login")
    act(() => guest.root.unmount())
    guest.container.remove()

    state.isAuthenticated = true
    state.isTeacher = false
    const student = mount("/en/cat-speak/calendar")
    act(() => student.container.querySelector('button[aria-label="Create Event"]').click())
    expect(student.container.querySelector('[data-testid="permission-modal"]')).not.toBeNull()
    act(() => student.root.unmount())
    student.container.remove()

    state.isTeacher = true
    const teacher = mount("/en/cat-speak/calendar")
    act(() => teacher.container.querySelector('button[aria-label="Create Event"]').click())
    expect(state.navigate).toHaveBeenCalledWith("/en/cat-speak/calendar/create", {
      state: { from: "/en/cat-speak/calendar", fromCommunityCalendar: true },
    })
    act(() => teacher.root.unmount())
    teacher.container.remove()
  })
})

// @vitest-environment happy-dom
import React from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { MemoryRouter } from "react-router-dom"
import { describe, expect, it, vi } from "vitest"
import WorkspaceEventsPage from "./WorkspaceEventsPage"
import CreateEventPage from "./CreateEventPage"

const formState = vi.hoisted(() => ({
  title: "Sự kiện mẫu",
  startTime: null,
  endTime: null,
  eventLocation: "",
  description: "",
  isOnline: null,
  eventColor: "#990011",
  selectedTimezone: { id: "Asia/Ho_Chi_Minh", name: "Asia/Ho_Chi_Minh" },
  isLoading: false,
  errors: {},
  handleSubmit: vi.fn(),
}))

vi.mock("react-router-dom", async (importOriginal) => ({
  ...(await importOriginal()),
  useNavigate: () => vi.fn(),
  useLocation: () => ({
    key: "location-1",
    pathname: "/workspace/events/create",
    search: "",
    state: {},
  }),
  useParams: () => ({ lang: "zh" }),
}))

vi.mock("react-redux", async (importOriginal) => ({
  ...(await importOriginal()),
  useSelector: () => true,
}))

vi.mock("@/shared/context/LanguageContext", () => ({
  useLanguage: () => ({ t: {}, language: "vi" }),
}))

vi.mock("@/shared/context/AuthModalContext", () => ({
  useAuthModal: () => ({ openAuthModal: vi.fn() }),
}))

vi.mock("@/shared/hooks/useTimezone", () => ({
  useTimezone: () => ({ formatTime: (value) => value }),
}))

vi.mock("@/features/auth", () => ({
  useAuth: () => ({ user: { accountId: 1 } }),
}))

vi.mock("@/features/auth/hooks/useAuth", () => ({
  useAuth: () => ({ user: { accountId: 1 } }),
}))

vi.mock("@/features/courses/components/RoleSwitcher", () => ({
  useRoleOverride: () => ({ isTeacher: true }),
}))

vi.mock("@/store/api/eventsApi", () => ({
  useGetMyEventsQuery: () => ({
    data: { occurrences: [] },
    isLoading: false,
    error: null,
  }),
  useGetEventDraftsQuery: () => ({ data: [] }),
  useGetEventTopicsQuery: () => ({ data: { items: [] } }),
  useGetRegisteredEventsQuery: () => ({
    data: { occurrences: [] },
    isLoading: false,
    error: null,
  }),
  useGetStudentRegisteredEventsQuery: () => ({
    data: { occurrences: [] },
    isLoading: false,
    error: null,
  }),
  useGetMySavedEventsQuery: () => ({
    data: { events: [], totalCount: 0 },
    isLoading: false,
    error: null,
  }),
  useDeleteEventMutation: () => [vi.fn(), { isLoading: false }],
  useCancelEventOccurrenceMutation: () => [vi.fn(), { isLoading: false }],
  useCancelRegistrationMutation: () => [vi.fn(), { isLoading: false }],
  useSaveEventBookmarkMutation: () => [vi.fn(), { isLoading: false }],
  useDeleteEventBookmarkMutation: () => [vi.fn(), { isLoading: false }],
  useCreateSharedLinkMutation: () => [vi.fn(), { isLoading: false }],
}))

vi.mock("../hooks/useEventForm", () => ({
  useEventForm: () => formState,
}))

vi.mock("../components/workspace-events/RegistrationsModal", () => ({
  default: () => null,
}))
vi.mock("../components/workspace-events/EventFetcher", () => ({
  default: () => null,
}))
vi.mock("../components/CreateEventModal/EventDateTimeSection", () => ({
  default: () => null,
}))
vi.mock("../components/CreateEventModal/EventRecurrenceSection", () => ({
  default: () => null,
}))
vi.mock("../components/CreateEventModal/EventDetailsSection", () => ({
  default: () => null,
}))
vi.mock("../components/EventDetailModal/EditChoiceModal", () => ({
  default: () => null,
}))
vi.mock("../components/Mapview", () => ({ default: () => null }))
vi.mock("@/shared/components/ui/Modal", () => ({ default: () => null }))
vi.mock("@/shared/components/ui/Dropdown", () => ({ default: () => null }))

describe("WorkspaceEventsPage dark mode", () => {
  it("renders the hub surface and empty state with dark surfaces", () => {
    const html = renderToStaticMarkup(
      <MemoryRouter initialEntries={["/workspace/events"]}>
        <WorkspaceEventsPage />
      </MemoryRouter>,
    )

    expect(html).toContain("bg-[#F6F6F6] p-4 dark:bg-zinc-950")
    expect(html).toContain("bg-white shadow-sm dark:border-zinc-800 dark:bg-[#1A1A1A]")
    expect(html).toContain("text-zinc-600 dark:text-zinc-400")
  })
})

describe("CreateEventPage dark mode", () => {
  it("renders the description label and textarea with dark variants", () => {
    const html = renderToStaticMarkup(<CreateEventPage />)

    expect(html).toContain("Mô tả sự kiện (tùy chọn)")
    expect(html).toContain("text-gray-700 dark:text-gray-300")
    expect(html).toContain("dark:bg-[#242424]")
    expect(html).toContain("dark:border-[#3F3F3F]")
    expect(html).toContain("dark:placeholder:text-neutral-500")
    expect(html).toContain("dark:focus:border-red-400")
    expect(html).toContain("text-gray-500 dark:text-neutral-400")
  })
})

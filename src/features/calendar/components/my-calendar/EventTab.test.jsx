// @vitest-environment happy-dom
import React, { act } from "react"
import { createRoot } from "react-dom/client"
import { MemoryRouter } from "react-router-dom"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

const fixtures = vi.hoisted(() => {
  const now = Date.now()
  const day = 24 * 60 * 60 * 1000
  return {
    occurrences: [
      {
        id: 1,
        eventId: 101,
        title: "Alpha upcoming",
        startTime: new Date(now + day).toISOString(),
        endTime: new Date(now + day + 3600000).toISOString(),
        location: "Hanoi",
        isOnline: false,
        ticketPrice: 50000,
        maxParticipants: 20,
        registeredCount: 5,
      },
      {
        id: 2,
        eventId: 102,
        title: "Beta past",
        startTime: new Date(now - 2 * day).toISOString(),
        endTime: new Date(now - day).toISOString(),
        location: "",
        isOnline: true,
      },
      {
        id: 3,
        eventId: 103,
        title: "Gamma upcoming",
        startTime: new Date(now + 2 * day).toISOString(),
        endTime: new Date(now + 2 * day + 3600000).toISOString(),
        location: "HCM",
        isOnline: false,
      },
    ],
  }
})

vi.mock("react-router-dom", async (importOriginal) => ({
  ...(await importOriginal()),
  useNavigate: () => vi.fn(),
}))

vi.mock("@/shared/context/LanguageContext", () => ({
  useLanguage: () => ({ t: { calendar: {} }, language: "vi" }),
}))

vi.mock("@/features/auth", () => ({
  useAuth: () => ({ user: { accountId: 1 } }),
}))

vi.mock("@/features/courses/components/RoleSwitcher", () => ({
  useRoleOverride: () => ({ isTeacher: true }),
}))

vi.mock("@/store/api/eventsApi", () => ({
  useGetMyEventsQuery: () => ({
    data: { occurrences: fixtures.occurrences },
    isLoading: false,
    error: null,
  }),
  useGetEventDraftsQuery: () => ({ data: [] }),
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
  useDeleteEventMutation: () => [vi.fn(), { isLoading: false }],
  useCancelRegistrationMutation: () => [vi.fn(), { isLoading: false }],
}))

vi.mock("../EventDetailModal/index", () => ({
  default: () => null,
}))
vi.mock("../workspace-events/EventFetcher", () => ({
  default: () => null,
}))
vi.mock("../workspace-events/RegistrationsModal", () => ({
  default: () => null,
}))
vi.mock("../workspace-events/WorkspaceEventCard", () => ({
  default: ({ event }) => (
    <div data-testid="event-card">{event.title}</div>
  ),
}))
vi.mock("@/shared/components/ui/Modal", () => ({
  default: () => null,
}))

import EventTab from "./EventTab"

describe("EventTab KPI, search and status filters", () => {
  let container
  let root

  beforeEach(() => {
    globalThis.IS_REACT_ACT_ENVIRONMENT = true
    container = document.createElement("div")
    document.body.appendChild(container)
    root = createRoot(container)
    act(() => {
      root.render(
        <MemoryRouter initialEntries={["/workspace/my-calendar"]}>
          <EventTab />
        </MemoryRouter>,
      )
    })
  })

  afterEach(() => {
    act(() => root.unmount())
    container.remove()
    document.body.innerHTML = ""
  })

  it("renders Total / Upcoming / Past KPI values", () => {
    const html = container.innerHTML
    expect(html).toMatch(/Total Events<\/span><span[^>]*>3</)
    expect(html).toMatch(/Upcoming<\/span><span[^>]*>2</)
    expect(html).toMatch(/Past<\/span><span[^>]*>1</)
  })

  it("filters events by search query", () => {
    const input = container.querySelector('input[type="text"]')
    const setValue = Object.getOwnPropertyDescriptor(
      window.HTMLInputElement.prototype,
      "value",
    ).set

    act(() => {
      setValue.call(input, "beta")
      input.dispatchEvent(new Event("input", { bubbles: true }))
    })

    const cards = [...container.querySelectorAll('[data-testid="event-card"]')]
    expect(cards).toHaveLength(1)
    expect(cards[0].textContent).toContain("Beta past")
  })

  it("filters events with the Past KPI filter and restores with Total Events", () => {
    const buttons = () => [...container.querySelectorAll("button[aria-pressed]")]

    const pastButton = buttons().find((button) =>
      /^Past\d+$/.test(button.textContent.trim()),
    )
    expect(pastButton).toBeTruthy()
    act(() => pastButton.click())

    let cards = [...container.querySelectorAll('[data-testid="event-card"]')]
    expect(cards).toHaveLength(1)
    expect(cards[0].textContent).toContain("Beta past")

    const allButton = buttons().find((button) =>
      /^Total Events\d+$/.test(button.textContent.trim()),
    )
    expect(allButton).toBeTruthy()
    act(() => allButton.click())

    cards = [...container.querySelectorAll('[data-testid="event-card"]')]
    expect(cards).toHaveLength(3)
  })
})

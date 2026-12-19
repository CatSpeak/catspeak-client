// @vitest-environment happy-dom
import React, { act } from "react"
import { createRoot } from "react-dom/client"
import { MemoryRouter } from "react-router-dom"
import dayjs from "dayjs"
import { beforeEach, describe, expect, it, vi } from "vitest"

const state = vi.hoisted(() => ({
  countsArgs: null,
  panelProps: null,
  filterProps: null,
}))

vi.mock("react-redux", () => ({
  useDispatch: () => vi.fn(),
  useSelector: () => false,
}))

vi.mock("@/shared/context/LanguageContext", () => ({
  useLanguage: () => ({ t: { calendar: {} }, language: "vi" }),
}))

vi.mock("@/store/api/eventsApi", () => ({
  useGetEventCountsQuery: (args) => {
    state.countsArgs = args
    return {
      data: {
        counts: [],
        totalUniqueEvents: 0,
        totalUniqueRegisteredEvents: 0,
      },
      isError: false,
      refetch: vi.fn(),
    }
  },
}))

vi.mock("@/features/rooms", () => ({
  CreateRoomModal: () => null,
  JoinRoomModal: () => null,
  AISessionSettingsModal: () => null,
  useRoomsPageLogic: () => ({ state: {}, actions: {} }),
}))

vi.mock("@/store/api/roomsApi", () => ({
  useCreateAISessionMutation: () => [vi.fn()],
}))

vi.mock("@/store/slices/videoCallSlice", () => ({
  leaveCall: () => ({ type: "video/leave" }),
}))

vi.mock("@/store/slices/authSlice", () => ({
  selectIsAuthenticated: () => false,
}))

vi.mock("@/shared/context/AuthModalContext", () => ({
  useAuthModal: () => ({ openAuthModal: vi.fn() }),
}))

vi.mock("@/features/courses/components/RoleSwitcher", () => ({
  useRoleOverride: () => ({ isTeacher: false }),
}))

vi.mock("@/features/video-call/components/SwitchCallModal", () => ({
  default: () => null,
}))

vi.mock("@/features/video-call/services/callBroadcastChannel", () => ({
  pingActiveCall: async () => false,
  requestLeaveActiveCall: vi.fn(),
}))

vi.mock("@/features/workshops/components/WorkshopCoverflowCarousel", () => ({
  default: () => null,
}))

vi.mock("@/features/calendar/assets", () => ({
  HeaderImage: "header.png",
}))

vi.mock("@/features/calendar/components/CalendarMonthPanel.jsx", () => ({
  default: (props) => {
    state.panelProps = props
    return (
      <div data-testid="month-panel" data-selected={props.selectedDate ?? ""}>
        <span data-testid="month-title">{props.localizedMonth}</span>
        <button type="button" data-testid="prev" onClick={props.onPrevMonth} />
        <button type="button" data-testid="next" onClick={props.onNextMonth} />
        <button type="button" data-testid="today" onClick={props.onGoToday} />
        <button
          type="button"
          data-testid="pick-day"
          onClick={() => props.onSelectDate(15)}
        />
      </div>
    )
  },
}))

vi.mock("@/features/calendar/components/DaySchedule", () => ({
  default: (props) => (
    <div data-testid="day-schedule" data-selected={props.selectedDate ?? ""} />
  ),
}))

vi.mock("@/features/calendar/components/FilterModal", () => ({
  default: (props) => {
    state.filterProps = props
    return (
      <button
        type="button"
        data-testid="apply-filters"
        onClick={() =>
          props.onApply({
            eventType: "online",
            priceMin: 200000,
            priceMax: 500000,
            startTime: "09:00",
            endTime: "17:00",
          })
        }
      />
    )
  },
}))

vi.mock("@/features/calendar/components/EventDetailModal/index", () => ({
  default: () => <div data-testid="event-detail" />,
}))

vi.mock("@/features/calendar/components/Mapview", () => ({
  default: () => <div data-testid="map" />,
}))

vi.mock("@/features/calendar/components/CreateEventPermissionModal", () => ({
  default: () => null,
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
        <CalendarPage />
      </MemoryRouter>,
    )
  })
  return { container, root }
}

const click = (container, testId) => {
  act(() => container.querySelector(`[data-testid="${testId}"]`).click())
}

describe("CalendarPage P1 navigation", () => {
  beforeEach(() => {
    state.countsArgs = null
    state.panelProps = null
  })

  it("resets the selected day and closes detail when changing months", () => {
    const { container, root } = mount("/cat-speak/calendar?eventId=5")

    expect(container.querySelector('[data-testid="event-detail"]')).not.toBeNull()

    click(container, "pick-day")
    expect(
      container.querySelector('[data-testid="month-panel"]').dataset.selected,
    ).toBe("15")

    const nextMonth = dayjs().add(1, "month")
    click(container, "next")

    expect(
      container.querySelector('[data-testid="month-panel"]').dataset.selected,
    ).toBe("")
    expect(container.querySelector('[data-testid="event-detail"]')).toBeNull()
    expect(container.querySelector('[data-testid="month-title"]').textContent).toBe(
      `Tháng ${nextMonth.month() + 1} ${nextMonth.year()}`,
    )

    click(container, "prev")
    expect(container.querySelector('[data-testid="month-title"]').textContent).toBe(
      `Tháng ${dayjs().month() + 1} ${dayjs().year()}`,
    )

    act(() => root.unmount())
    container.remove()
  })

  it("goes back to today and selects the current day", () => {
    const { container, root } = mount()
    click(container, "prev")
    click(container, "today")

    const today = dayjs()
    expect(
      container.querySelector('[data-testid="month-panel"]').dataset.selected,
    ).toBe(String(today.date()))
    expect(
      container.querySelector('[data-testid="day-schedule"]').dataset.selected,
    ).toBe(String(today.date()))
    expect(container.querySelector('[data-testid="month-title"]').textContent).toBe(
      `Tháng ${today.month() + 1} ${today.year()}`,
    )

    act(() => root.unmount())
    container.remove()
  })

  it("forwards active filters to the daily-counts query in thousands", () => {
    const { container, root } = mount()
    click(container, "apply-filters")

    expect(state.countsArgs).toMatchObject({
      isOnline: true,
      minPrice: 200,
      maxPrice: 500,
      startTime: "09:00",
      endTime: "17:00",
    })
    expect(state.countsArgs).not.toHaveProperty("eventType")

    act(() => root.unmount())
    container.remove()
  })
})

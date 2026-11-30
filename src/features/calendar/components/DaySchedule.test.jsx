// @vitest-environment happy-dom
import React, { act } from "react"
import { createRoot } from "react-dom/client"
import dayjs from "dayjs"
import { renderToStaticMarkup } from "react-dom/server"
import { beforeEach, describe, expect, it, vi } from "vitest"
import DaySchedule from "./DaySchedule"

const api = vi.hoisted(() => {
  const refetchRegistered = vi.fn()
  const refetchStudent = vi.fn()

  return {
    refetchRegistered,
    refetchStudent,
    getRegistered: vi.fn(() => ({
      data: undefined,
      isLoading: false,
      isError: false,
      refetch: refetchRegistered,
    })),
    getStudentRegistered: vi.fn(() => ({
      data: undefined,
      isLoading: false,
      isError: false,
      refetch: refetchStudent,
    })),
  }
})

const monthViewProps = vi.hoisted(() => ({ current: null }))

let mockAuth = false
let mockRole = { isTeacher: false }

vi.mock("react-router-dom", async (importOriginal) => ({
  ...(await importOriginal()),
  useParams: () => ({ lang: "zh" }),
}))

vi.mock("react-redux", async (importOriginal) => ({
  ...(await importOriginal()),
  useSelector: () => mockAuth,
}))

vi.mock("@/features/courses/components/RoleSwitcher", () => ({
  useRoleOverride: () => mockRole,
}))

vi.mock("@/shared/context/LanguageContext", () => ({
  useLanguage: () => ({ t: {}, language: "vi" }),
}))

vi.mock("@/shared/hooks/useTimezone", () => ({
  useTimezone: () => ({ formatCustom: (v) => v }),
}))

vi.mock("@/store/api/eventsApi", () => ({
  useGetEventsByDateQuery: () => ({ data: undefined, isLoading: false }),
  useGetRegisteredEventsQuery: api.getRegistered,
  useGetStudentRegisteredEventsQuery: api.getStudentRegistered,
  useGetEventByIdQuery: () => ({ data: undefined }),
  useGetEventOccurrenceByIdQuery: () => ({ data: undefined }),
}))

vi.mock("./day-schedule/DayScheduleMonthView", () => ({
  default: (props) => {
    monthViewProps.current = props
    return (
      <div>
        month
        <button
          type="button"
          data-testid="registered-tab"
          onClick={() => props.setMonthTab("registered")}
        >
          registered
        </button>
        <button type="button" data-testid="retry" onClick={props.onRetry}>
          retry
        </button>
      </div>
    )
  },
}))
vi.mock("./day-schedule/DayScheduleDayView", () => ({
  default: () => <div>day</div>,
}))
vi.mock("./day-schedule/DayScheduleEventDetail", () => ({
  default: () => <div>detail</div>,
}))

const scheduleProps = {
  currentDate: dayjs("2026-11-01"),
  selectedDate: null,
  activeFilters: { eventTypes: [], classIds: [] },
  eventCountsByDay: {},
  totalUniqueEvents: 0,
  totalUniqueRegisteredEvents: 0,
  onSelectDate: () => {},
}

const render = (selectedDate = null) =>
  renderToStaticMarkup(
    <DaySchedule {...scheduleProps} selectedDate={selectedDate} />,
  )

const renderInteractive = () => {
  globalThis.IS_REACT_ACT_ENVIRONMENT = true
  const container = document.createElement("div")
  document.body.appendChild(container)
  const root = createRoot(container)

  act(() => {
    root.render(<DaySchedule {...scheduleProps} />)
  })

  return { container, root }
}

describe("ISS-08 / ISS-09: DaySchedule query gating", () => {
  beforeEach(() => {
    api.getRegistered.mockClear()
    api.getStudentRegistered.mockClear()
    api.refetchRegistered.mockClear()
    api.refetchStudent.mockClear()
    api.getRegistered.mockReturnValue({
      data: undefined,
      isLoading: false,
      isError: false,
      refetch: api.refetchRegistered,
    })
    api.getStudentRegistered.mockReturnValue({
      data: undefined,
      isLoading: false,
      isError: false,
      refetch: api.refetchStudent,
    })
    monthViewProps.current = null
  })

  it("skips both registered-event queries for guests", () => {
    mockAuth = false
    mockRole = { isTeacher: false }

    render()

    expect(api.getRegistered).toHaveBeenCalledWith(undefined, { skip: true })
    expect(api.getStudentRegistered).toHaveBeenCalledWith(undefined, {
      skip: true,
    })
  })

  it("lets an authenticated teacher load registered events", () => {
    mockAuth = true
    mockRole = { isTeacher: true }

    render()

    expect(api.getRegistered).toHaveBeenCalledWith(undefined, { skip: false })
    expect(api.getStudentRegistered).toHaveBeenCalledWith(undefined, {
      skip: false,
    })
  })

  it("skips teacher management queries for an authenticated student", () => {
    mockAuth = true
    mockRole = { isTeacher: false }

    render()

    expect(api.getRegistered).toHaveBeenCalledWith(undefined, { skip: true })
    expect(api.getStudentRegistered).toHaveBeenCalledWith(undefined, {
      skip: false,
    })
  })

  it("uses the same unfiltered registered queries in day view", () => {
    mockAuth = true
    mockRole = { isTeacher: true }

    render(16)

    expect(api.getRegistered).toHaveBeenCalledTimes(1)
    expect(api.getRegistered).toHaveBeenCalledWith(undefined, { skip: false })
    expect(api.getStudentRegistered).toHaveBeenCalledTimes(1)
    expect(api.getStudentRegistered).toHaveBeenCalledWith(undefined, {
      skip: false,
    })
  })

  it("does not let a student registered-query error cover the upcoming tab", () => {
    mockAuth = true
    mockRole = { isTeacher: false }
    api.getStudentRegistered.mockReturnValue({
      data: undefined,
      isLoading: false,
      isError: true,
      refetch: api.refetchStudent,
    })

    render()

    expect(monthViewProps.current.isError).toBe(false)
  })

  it("retries only started queries for a student on the registered tab", () => {
    mockAuth = true
    mockRole = { isTeacher: false }
    api.getStudentRegistered.mockReturnValue({
      data: undefined,
      isLoading: false,
      isError: true,
      refetch: api.refetchStudent,
    })

    const { container, root } = renderInteractive()

    act(() => {
      container.querySelector('[data-testid="registered-tab"]').click()
    })
    act(() => {
      container.querySelector('[data-testid="retry"]').click()
    })

    expect(api.refetchRegistered).not.toHaveBeenCalled()
    expect(api.refetchStudent).toHaveBeenCalledTimes(1)

    act(() => root.unmount())
    container.remove()
  })
})

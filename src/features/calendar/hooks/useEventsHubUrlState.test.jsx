// @vitest-environment happy-dom
import React, { act, useEffect } from "react"
import { createRoot } from "react-dom/client"
import { MemoryRouter, useLocation } from "react-router-dom"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

const optionLog = vi.hoisted(() => [])

vi.mock("react-router-dom", async (importOriginal) => {
  const actual = await importOriginal()
  return {
    ...actual,
    useSearchParams: (...args) => {
      const [params, setParams] = actual.useSearchParams(...args)
      return [
        params,
        (next, options) => {
          optionLog.push(options)
          return setParams(next, options)
        },
      ]
    },
  }
})

import useEventsHubUrlState from "./useEventsHubUrlState"

const localToday = () => {
  const now = new Date()
  const year = now.getFullYear()
  const month = String(now.getMonth() + 1).padStart(2, "0")
  const day = String(now.getDate()).padStart(2, "0")
  return `${year}-${month}-${day}`
}

let api
let container
let root

const Harness = ({ options }) => {
  const value = useEventsHubUrlState(options)
  useEffect(() => {
    api = value
  })
  return null
}

const LocationProbe = () => {
  const location = useLocation()
  return <div data-testid="location-search">{location.search}</div>
}

const render = (path = "/workspace/events", options) => {
  act(() => {
    root.render(
      <MemoryRouter initialEntries={[path]}>
        <Harness options={options} />
        <LocationProbe />
      </MemoryRouter>,
    )
  })
}

const search = () =>
  container.querySelector('[data-testid="location-search"]').textContent

const searchParams = () => new URLSearchParams(search().slice(1))

const invoke = (callback) => {
  act(() => {
    callback()
  })
}

beforeEach(() => {
  optionLog.length = 0
  api = null
  container = document.createElement("div")
  document.body.appendChild(container)
  root = createRoot(container)
  globalThis.IS_REACT_ACT_ENVIRONMENT = true
})

afterEach(() => {
  act(() => root.unmount())
  container.remove()
  document.body.innerHTML = ""
})

describe("useEventsHubUrlState", () => {
  it("exposes defaults when the URL has no hub params", () => {
    render()

    expect(api.view).toBe("list")
    expect(api.calMode).toBe("week")
    expect(api.date).toBe(localToday())
    expect(api.filter).toBe("")
    expect(api.q).toBe("")
    expect(search()).toBe("")
  })

  it("coerces invalid view, calMode and date values", () => {
    render(
      "/workspace/events?view=paipu&calMode=year&date=not-a-date&filter=online&q=math",
    )

    expect(api.view).toBe("list")
    expect(api.calMode).toBe("week")
    expect(api.date).toBe(localToday())
    expect(api.filter).toBe("online")
    expect(api.q).toBe("math")
  })

  it("rejects impossible calendar dates", () => {
    render("/workspace/events?date=2026-13-45")

    expect(api.date).toBe(localToday())
  })

  it("updates params while preserving unrelated query params", () => {
    render("/workspace/events?foo=bar&tab=registered")

    invoke(() => api.setView("calendar"))
    expect(searchParams().get("view")).toBe("calendar")
    expect(searchParams().get("foo")).toBe("bar")
    expect(searchParams().get("tab")).toBe("registered")
    expect(optionLog.at(-1)).toEqual({
      preventScrollReset: true,
      replace: false,
    })

    invoke(() => api.setCalMode("month"))
    expect(api.calMode).toBe("month")
    expect(searchParams().get("calMode")).toBe("month")
    expect(searchParams().get("foo")).toBe("bar")

    invoke(() => api.setDate("2026-03-15"))
    expect(api.date).toBe("2026-03-15")
    expect(searchParams().get("date")).toBe("2026-03-15")

    invoke(() => api.setFilter("offline"))
    expect(api.filter).toBe("offline")
    expect(searchParams().get("filter")).toBe("offline")

    invoke(() => api.setQuery("speaking"))
    expect(api.q).toBe("speaking")
    expect(searchParams().get("q")).toBe("speaking")
    expect(optionLog.at(-1)).toEqual({
      preventScrollReset: true,
      replace: true,
    })
    expect(searchParams().get("foo")).toBe("bar")
    expect(searchParams().get("tab")).toBe("registered")
  })

  it("deletes params when values return to defaults or empty", () => {
    render(
      "/workspace/events?view=calendar&calMode=month&date=2026-03-15&filter=offline&q=speaking&foo=bar",
    )

    invoke(() => api.setView("list"))
    invoke(() => api.setCalMode("week"))
    invoke(() => api.setDate(localToday()))
    invoke(() => api.setFilter(""))
    invoke(() => api.setQuery(""))

    expect(api.view).toBe("list")
    expect(api.calMode).toBe("week")
    expect(api.date).toBe(localToday())
    expect(api.filter).toBe("")
    expect(api.q).toBe("")
    expect(searchParams().has("view")).toBe(false)
    expect(searchParams().has("calMode")).toBe(false)
    expect(searchParams().has("date")).toBe(false)
    expect(searchParams().has("filter")).toBe(false)
    expect(searchParams().has("q")).toBe(false)
    expect(searchParams().get("foo")).toBe("bar")
    expect(search()).toBe("?foo=bar")
    expect(optionLog.length).toBeGreaterThan(0)
    for (const options of optionLog) {
      expect(options?.preventScrollReset).toBe(true)
    }
  })

  it("round-trips updates through updateParams and keeps unknown params", () => {
    render("/workspace/events?keep=1")

    invoke(() =>
      api.updateParams(
        {
          view: "calendar",
          calMode: "month",
          date: "2026-05-20",
          filter: "online",
          q: "ielts",
        },
        { replace: true },
      ),
    )

    expect(api.view).toBe("calendar")
    expect(api.calMode).toBe("month")
    expect(api.date).toBe("2026-05-20")
    expect(api.filter).toBe("online")
    expect(api.q).toBe("ielts")
    expect(searchParams().get("keep")).toBe("1")
    expect(optionLog.at(-1)).toEqual({
      preventScrollReset: true,
      replace: true,
    })

    invoke(() =>
      api.updateParams({
        view: "list",
        calMode: "week",
        date: localToday(),
        filter: "",
        q: "",
      }),
    )

    expect(searchParams().has("view")).toBe(false)
    expect(searchParams().has("calMode")).toBe(false)
    expect(searchParams().has("date")).toBe(false)
    expect(searchParams().has("filter")).toBe(false)
    expect(searchParams().has("q")).toBe(false)
    expect(search()).toBe("?keep=1")
  })

  it("initializes filter to types:teaching-schedule for Teachers when view=calendar and preset=teaching", () => {
    render("/workspace/events?view=calendar&preset=teaching", { isTeacher: true })

    expect(api.view).toBe("calendar")
    expect(api.filter).toBe("types:teaching-schedule")
  })

  it("falls back to empty default filter for Students when preset=teaching", () => {
    render("/workspace/events?view=calendar&preset=teaching", { isTeacher: false })
    expect(api.view).toBe("calendar")
    expect(api.filter).toBe("")
  })

  it("falls back to empty default filter when role is unresolved", () => {
    render("/workspace/events?view=calendar&preset=teaching", { isTeacher: null })
    expect(api.view).toBe("calendar")
    expect(api.filter).toBe("")
  })

  it("prefers an explicit filter param over preset=teaching", () => {
    render(
      "/workspace/events?view=calendar&preset=teaching&filter=types:my-event",
      { isTeacher: true },
    )
    expect(api.filter).toBe("types:my-event")
  })

  it("ignores preset=teaching outside calendar view", () => {
    render("/workspace/events?preset=teaching", { isTeacher: true })
    expect(api.view).toBe("list")
    expect(api.filter).toBe("")
  })

  it("clears preset=teaching when filter is updated or cleared so all-types reset sticks", () => {
    render("/workspace/events?view=calendar&preset=teaching", { isTeacher: true })
    expect(api.filter).toBe("types:teaching-schedule")

    invoke(() => api.setFilter(""))
    expect(api.filter).toBe("")
    expect(searchParams().has("preset")).toBe(false)
    expect(searchParams().has("filter")).toBe(false)
  })
})

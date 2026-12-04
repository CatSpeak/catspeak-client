// @vitest-environment happy-dom
import React, { act } from "react"
import { createRoot } from "react-dom/client"
import { afterEach, describe, expect, it, vi } from "vitest"
import DashboardFilterBar from "./DashboardFilterBar"
import { ALL_CLASSES_VALUE, ALL_COURSES_VALUE } from "./filterConstants"

globalThis.IS_REACT_ACT_ENVIRONMENT = true

vi.mock("@/shared/context/LanguageContext", () => ({
  useLanguage: () => ({ t: { courses: {} }, language: "vi" }),
}))

vi.mock("@/shared/components/ui/inputs/DatePicker", () => ({
  default: () => null,
}))

let root = null

const mount = (props = {}) => {
  const container = document.createElement("div")
  document.body.appendChild(container)
  root = createRoot(container)
  act(() => {
    root.render(
      <DashboardFilterBar
        preset="month"
        setPreset={vi.fn()}
        fromDate="2026-08-01"
        setFromDate={vi.fn()}
        toDate="2026-08-31"
        setToDate={vi.fn()}
        compare="prev"
        setCompare={vi.fn()}
        course={ALL_COURSES_VALUE}
        setCourse={vi.fn()}
        className={ALL_CLASSES_VALUE}
        setClassName={vi.fn()}
        courses={[{ id: 12, name: "HSK 2" }]}
        classes={[{ id: 99, courseId: 12, name: "HSK 2 - Tối" }]}
        {...props}
      />,
    )
  })
  return container
}

afterEach(() => {
  if (root) {
    act(() => root.unmount())
    root = null
  }
  document.body.innerHTML = ""
})

describe("BUG-12: DashboardFilterBar atomic filter updates", () => {
  it("batches preset=all and compare=none into a single updateFilters call", () => {
    const updateFilters = vi.fn()
    const container = mount({ updateFilters })

    const presetSelect = container.querySelector("#dash-preset")
    act(() => {
      presetSelect.value = "all"
      presetSelect.dispatchEvent(new Event("change", { bubbles: true }))
    })

    expect(updateFilters).toHaveBeenCalledTimes(1)
    expect(updateFilters).toHaveBeenCalledWith({ p: "all", c: "none" })
  })

  it("batches course selection and class reset into a single updateFilters call", () => {
    const updateFilters = vi.fn()
    const container = mount({ updateFilters })

    const courseSelect = container.querySelector("#dash-course")
    act(() => {
      courseSelect.value = "12"
      courseSelect.dispatchEvent(new Event("change", { bubbles: true }))
    })

    expect(updateFilters).toHaveBeenCalledTimes(1)
    expect(updateFilters).toHaveBeenCalledWith({
      course: "12",
      class: ALL_CLASSES_VALUE,
    })
  })
})

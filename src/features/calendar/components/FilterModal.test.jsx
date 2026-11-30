// @vitest-environment happy-dom
import React, { act } from "react"
import { createRoot } from "react-dom/client"
import { describe, expect, it, vi } from "vitest"
import FilterModal from "./FilterModal"

vi.mock("@/shared/context/LanguageContext", () => ({
  useLanguage: () => ({
    language: "vi",
    t: {
      calendar: {
        filterTitle: "Bộ lọc",
        filterReset: "Đặt lại",
        filterApply: "Áp dụng",
        selectTime: "Chọn giờ",
      },
    },
  }),
}))

vi.mock("@/shared/components/ui/Modal", () => ({
  default: ({ children, footer }) => (
    <div>
      {children}
      {footer}
    </div>
  ),
}))

vi.mock("./ui/TimeDropdown", () => ({
  default: ({ value, placeholder }) => (
    <div data-testid="time-dropdown">{value || placeholder}</div>
  ),
}))

const mount = (props) => {
  globalThis.IS_REACT_ACT_ENVIRONMENT = true
  const container = document.createElement("div")
  document.body.appendChild(container)
  const root = createRoot(container)
  act(() => {
    root.render(
      <FilterModal
        open
        onClose={vi.fn()}
        onApply={vi.fn()}
        initialFilters={{}}
        {...props}
      />,
    )
  })
  return { container, root }
}

const clickByText = (container, text) => {
  const button = Array.from(container.querySelectorAll("button")).find(
    (item) => item.textContent === text,
  )
  expect(button).toBeDefined()
  act(() => button.click())
}

describe("FilterModal P1 behavior", () => {
  it("applies time filters without clearing them first", () => {
    const onApply = vi.fn()
    const onClose = vi.fn()
    const { container, root } = mount({ onApply, onClose })

    // Simulate the initial filters opening inside the modal.
    const start = container.querySelectorAll('[data-testid="time-dropdown"]')[0]
    expect(start).toBeDefined()

    clickByText(container, "Áp dụng")

    expect(onApply).toHaveBeenCalledTimes(1)
    expect(onApply.mock.calls[0][0]).toMatchObject({
      startTime: null,
      endTime: null,
    })
    expect(onClose).toHaveBeenCalled()

    act(() => root.unmount())
    container.remove()
  })

  it("keeps the existing initial time range when applying", () => {
    const onApply = vi.fn()
    const { container, root } = mount({
      onApply,
      initialFilters: { startTime: "09:00", endTime: "10:30" },
    })

    const values = Array.from(
      container.querySelectorAll('[data-testid="time-dropdown"]'),
    ).map((node) => node.textContent)
    expect(values).toEqual(["09:00", "10:30"])

    clickByText(container, "Áp dụng")

    expect(onApply.mock.calls[0][0]).toMatchObject({
      startTime: "09:00",
      endTime: "10:30",
    })

    act(() => root.unmount())
    container.remove()
  })

  it("resets every filter and closes the modal", () => {
    const onApply = vi.fn()
    const onClose = vi.fn()
    const { container, root } = mount({
      onApply,
      onClose,
      initialFilters: {
        eventType: "online",
        startTime: "09:00",
        endTime: "10:30",
        priceMin: 100000,
        priceMax: 900000,
      },
    })

    clickByText(container, "Đặt lại")

    expect(onApply).toHaveBeenCalledWith({})
    expect(onClose).toHaveBeenCalled()

    act(() => root.unmount())
    container.remove()
  })

  it("syncs state when reopened with new initial filters", () => {
    const { container, root } = mount({
      initialFilters: { startTime: "08:00", endTime: "09:00" },
    })

    act(() => {
      root.render(
        <FilterModal
          open
          onClose={vi.fn()}
          onApply={vi.fn()}
          initialFilters={{ startTime: "13:00", endTime: "14:00" }}
        />,
      )
    })

    const values = Array.from(
      container.querySelectorAll('[data-testid="time-dropdown"]'),
    ).map((node) => node.textContent)
    expect(values).toEqual(["13:00", "14:00"])

    act(() => root.unmount())
    container.remove()
  })
})

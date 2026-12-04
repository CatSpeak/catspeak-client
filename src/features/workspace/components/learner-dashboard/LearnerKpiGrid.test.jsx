// @vitest-environment happy-dom
import React, { act } from "react"
import { createRoot } from "react-dom/client"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

vi.mock("@/shared/context/LanguageContext", () => ({
  useLanguage: () => ({ language: "vi" }),
}))

import { LearnerKpiCard } from "./LearnerKpiGrid"

describe("LearnerKpiCard unit spacing", () => {
  let container
  let root

  beforeEach(() => {
    container = document.createElement("div")
    document.body.appendChild(container)
    root = createRoot(container)
  })

  afterEach(() => {
    act(() => root.unmount())
    container.remove()
  })

  const renderCard = (kpiKey, data) => {
    act(() => {
      root.render(<LearnerKpiCard kpiKey={kpiKey} data={data} />)
    })
    return container.textContent
  }

  it("separates a zero value from its unit with a literal space", () => {
    const text = renderCard("totalLearningHours", { value: 0, unit: "giờ" })

    expect(text).toContain("0\u00A0giờ")
    expect(text).not.toContain("0giờ")
  })

  it("separates a room count from its unit with a literal space", () => {
    const text = renderCard("roomsJoined", { value: 1, unit: "phòng" })

    expect(text).toContain("1\u00A0phòng")
    expect(text).not.toContain("1phòng")
  })
})

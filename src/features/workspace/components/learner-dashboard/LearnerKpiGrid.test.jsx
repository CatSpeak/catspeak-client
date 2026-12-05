// @vitest-environment happy-dom
import React, { act } from "react"
import { createRoot } from "react-dom/client"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

vi.mock("@/shared/context/LanguageContext", () => ({
  useLanguage: () => ({ language: "vi" }),
}))

import LearnerKpiGrid, { LearnerKpiCard } from "./LearnerKpiGrid"

globalThis.IS_REACT_ACT_ENVIRONMENT = true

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

describe("R5-BUG-05: KPI grid label wrapping", () => {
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

  const kpis = {
    totalLearningHours: { value: 12, unit: "giờ" },
    roomsJoined: { value: 4, unit: "phòng" },
    speakingStreak: { value: 3, unit: "ngày" },
    totalPoints: { value: 120, unit: "điểm" },
    aiSpeakingScore: { value: 82, unit: "/ 100" },
    averageRating: { value: 4.8, unit: "/ 5" },
  }

  it("renders all six cards with wrap-friendly labels and a rebalanced grid", () => {
    act(() => {
      root.render(<LearnerKpiGrid kpis={kpis} />)
    })

    const articles = [...container.querySelectorAll("article")]
    expect(articles).toHaveLength(6)

    for (const title of container.querySelectorAll("article span[title]")) {
      expect(title.className).not.toContain("truncate")
      expect(title.className).toContain("min-w-0")
    }

    const grid = container.querySelector("section > div")
    expect(grid.className).toContain("2xl:grid-cols-6")
    expect(grid.className.split(/\s+/)).not.toContain("xl:grid-cols-6")
  })

  it("hides the speaking streak card when the metric is null", () => {
    act(() => {
      root.render(
        <LearnerKpiGrid
          kpis={{ ...kpis, speakingStreak: { value: null } }}
        />,
      )
    })

    expect(container.querySelectorAll("article")).toHaveLength(5)
    expect(container.textContent).not.toContain("Speaking Streak")
    expect(container.querySelector("section > div").className).toContain(
      "2xl:grid-cols-5",
    )
  })
})

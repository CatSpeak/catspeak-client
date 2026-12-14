// @vitest-environment happy-dom
import React from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { beforeEach, describe, expect, it, vi } from "vitest"

import viCourses from "@/shared/i18n/locales/vi/courses"
import enCourses from "@/shared/i18n/locales/en/courses"
import jaCourses from "@/shared/i18n/locales/ja/courses"
import zhCourses from "@/shared/i18n/locales/zh/courses"
import { money } from "../../../data/analyticsData"

const langState = vi.hoisted(() => ({
  language: "en",
  t: {},
}))

const overviewState = vi.hoisted(() => ({ value: {} }))

const topClassesState = vi.hoisted(() => ({ value: { data: [] } }))

const barChartCapture = vi.hoisted(() => ({ rows: [], formatter: null }))

vi.mock("../AnalyticsBarChart", () => ({
  default: ({ rows = [], formatter }) => {
    barChartCapture.rows = rows
    barChartCapture.formatter = formatter
    return null
  },
}))

vi.mock("react-router-dom", async (importOriginal) => ({
  ...(await importOriginal()),
  useNavigate: () => vi.fn(),
}))

vi.mock("@/shared/context/LanguageContext", () => ({
  useLanguage: () => langState,
}))

vi.mock("@/store/api/coursesApi", () => ({
  useGetAnalyticsRevenueOverviewQuery: () => ({ data: overviewState.value }),
  useGetAnalyticsRevenueTrendQuery: () => ({ data: { trendData: [] } }),
  useGetAnalyticsRevenueByClassQuery: () => ({
    data: {
      data: [
        {
          classId: 1,
          className: "Class A1",
          courseName: "Course A",
          studentCount: 3,
          grossRevenue: 5000000,
          platformFee: 500000,
          netReceipt: 4500000,
          heldAmountVnd: 800000,
          releasedAmountVnd: 1200000,
        },
      ],
    },
  }),
  useGetAnalyticsRevenueTopClassesQuery: () => ({ data: topClassesState.value }),
  useGetAllClassesQuery: () => ({ data: { data: [] }, isFetching: false }),
  useLazyGetAllClassesQuery: () => [vi.fn(), { isFetching: false }],
}))

import RevenueTab from "./RevenueTab"

const COURSES_BY_LOCALE = {
  vi: viCourses,
  en: enCourses,
  ja: jaCourses,
  zh: zhCourses,
}

const HOLDS = [
  {
    settlementHoldId: 1,
    classId: 1,
    className: "Class A1",
    grossAmountVnd: 1000000,
    commissionAmountVnd: 200000,
    netAmountVnd: 800000,
    releaseAtUtc: "2026-12-20T10:30:00Z",
    status: "Held",
  },
  {
    settlementHoldId: 2,
    classId: 1,
    className: "Class A1",
    netAmountVnd: 400000,
    releaseAtUtc: "2026-12-25T09:00:00Z",
    status: "Frozen",
  },
  {
    settlementHoldId: 3,
    classId: 1,
    className: "Class A1",
    netAmountVnd: 1200000,
    releaseAtUtc: "2026-11-30T09:00:00Z",
    status: "Released",
  },
  {
    settlementHoldId: 4,
    classId: 1,
    className: "Class A1",
    netAmountVnd: 150000,
    releaseAtUtc: "2026-11-29T09:00:00Z",
    status: "Reversed",
  },
]

const overview = (holds = HOLDS) => ({
  totalRevenue: 5000000,
  netReceipt: 4500000,
  platformFee: 500000,
  heldAmountVnd: 800000,
  releasedAmountVnd: 1200000,
  settledAmountVnd: 5000000,
  topClassByRevenue: "Class A1",
  averageRevenuePerClass: 2500000,
  holds,
})

const applyLocale = (locale) => {
  langState.language = locale
  langState.t = { courses: { analytics: COURSES_BY_LOCALE[locale].analytics } }
  return COURSES_BY_LOCALE[locale].analytics
}

const render = () => renderToStaticMarkup(<RevenueTab group="month" />)

beforeEach(() => {
  overviewState.value = overview()
  topClassesState.value = {
    data: [
      { classId: 1, className: "Class A1", grossRevenue: 5000000 },
      { classId: 2, className: "Class B1", grossRevenue: 2500000 },
    ],
  }
})

describe("Ticket 24D: held settlement revenue analytics", () => {
  it("renders the Held KPI with the released contextual note", () => {
    const analytics = applyLocale("en")
    const html = render()

    expect(html).toContain(analytics.kpis.pendingHolds)
    expect(html).toContain(money(800000, "en"))
    expect(html).toContain(
      analytics.kpis.pendingHoldsNote.replace(
        "{{amount}}",
        money(1200000, "en"),
      ),
    )
    // Six KPI cards now share the wider 2xl grid.
    expect(html).toContain("2xl:grid-cols-6")
  })

  it("adds a Held column to the by-class revenue table", () => {
    const analytics = applyLocale("en")
    const html = render()

    expect(html).toContain(analytics.tableCols.held)
    expect(html).toContain(money(800000, "en"))
  })

  it("renders the ReleaseAtUtc schedule with localized status pills", () => {
    const analytics = applyLocale("en")
    const html = render()

    expect(html).toContain(analytics.sections.settlementHolds)
    expect(html).toContain(analytics.tableCols.releaseAt)
    expect(html).toContain(analytics.tableCols.netAmount)
    expect(html).toContain(analytics.tableCols.holdStatus)
    expect(html).toContain(analytics.holdsStatus.held)
    expect(html).toContain(analytics.holdsStatus.frozen)
    expect(html).toContain(analytics.holdsStatus.released)
    expect(html).toContain(analytics.holdsStatus.reversed)
    // ReleaseAtUtc is localized, never a raw ISO timestamp.
    expect(html).not.toContain("2026-12-20T10:30:00Z")
  })

  it("falls back to zero and an empty state when canonical hold fields are absent", () => {
    const analytics = applyLocale("en")
    overviewState.value = { totalRevenue: 0, netReceipt: 0, platformFee: 0 }
    const html = render()

    expect(html).toContain(money(0, "en"))
    expect(html).toContain(analytics.sections.holdsEmpty)
  })

  it("formats the top-class bars with the active language", () => {
    applyLocale("vi")
    render()
    expect(barChartCapture.rows).toHaveLength(2)
    const viValue = barChartCapture.formatter(5000000)
    expect(viValue).toBe(money(5000000, "vi"))
    expect(viValue).toContain("5.000.000")

    applyLocale("en")
    render()
    const enValue = barChartCapture.formatter(5000000)
    expect(enValue).toBe(money(5000000, "en"))
    expect(enValue).not.toBe(viValue)

    applyLocale("ja")
    render()
    expect(barChartCapture.formatter(5000000)).toBe(money(5000000, "ja"))
  })

  it("keeps the held KPI, schedule and status pills localized in vi/en/ja/zh", () => {
    for (const locale of ["vi", "en", "ja", "zh"]) {
      const analytics = applyLocale(locale)
      const html = render()

      expect(html, locale).toContain(analytics.kpis.pendingHolds)
      expect(html, locale).toContain(analytics.sections.settlementHolds)
      expect(html, locale).toContain(analytics.tableCols.held)
      expect(html, locale).toContain(analytics.holdsStatus.held)
      expect(html, locale).toContain(analytics.holdsStatus.frozen)
      expect(html, locale).toContain(analytics.holdsStatus.released)
      expect(html, locale).toContain(analytics.holdsStatus.reversed)
    }
  })
})

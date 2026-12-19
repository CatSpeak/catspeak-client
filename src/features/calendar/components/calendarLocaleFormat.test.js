import dayjs from "dayjs"
import { describe, expect, it } from "vitest"
import {
  formatCalendarMonthTitle,
  formatDayHeaderLabel,
  formatEventDateTimeLocalized,
  formatFilterPrice,
  formatMonthDayRowLabel,
  formatMonthScheduleHeading,
} from "../utils/calendarLocaleFormat"

describe("calendar locale formatting", () => {
  const date = dayjs("2026-11-19T09:30:00")

  it("formats month titles for all four languages", () => {
    expect(formatCalendarMonthTitle(date, "vi")).toBe("Tháng 11 2026")
    expect(formatCalendarMonthTitle(date, "en")).toBe("November 2026")
    expect(formatCalendarMonthTitle(date, "zh")).toBe("2026年11月")
    expect(formatCalendarMonthTitle(date, "ja")).toBe("2026年11月")
  })

  it("formats month schedule headings for all four languages", () => {
    expect(formatMonthScheduleHeading(11, "vi")).toBe(
      "Lịch trình sự kiện tháng 11",
    )
    expect(formatMonthScheduleHeading(11, "en")).toBe(
      "Event schedule for month 11",
    )
    expect(formatMonthScheduleHeading(11, "zh")).toBe("11月活动日程")
    expect(formatMonthScheduleHeading(11, "ja")).toBe(
      "11月のイベントスケジュール",
    )
  })

  it("formats month day rows with two-digit Vietnamese days", () => {
    expect(formatMonthDayRowLabel(5, "vi")).toBe("Ngày 05")
    expect(formatMonthDayRowLabel(5, "en")).toBe("Day 05")
    expect(formatMonthDayRowLabel(5, "zh")).toBe("5日")
    expect(formatMonthDayRowLabel(5, "ja")).toBe("5日")
  })

  it("formats day headers without mixing DMY and MDY", () => {
    expect(formatDayHeaderLabel(date, "vi")).toContain("19/11")
    expect(formatDayHeaderLabel(date, "vi")).toContain("Thứ Năm")
    expect(formatDayHeaderLabel(date, "en")).toBe("Thu, Nov 19")
    expect(formatDayHeaderLabel(date, "zh")).toBe("11月19日 周四")
    expect(formatDayHeaderLabel(date, "ja")).toBe("11月19日(木)")
  })

  it("formats event date-times consistently per language", () => {
    const iso = "2026-11-19T09:30:00Z"
    expect(formatEventDateTimeLocalized(iso, "UTC", "vi")).toBe(
      "19/11/2026, 09:30",
    )
    expect(formatEventDateTimeLocalized(iso, "UTC", "en")).toBe(
      "Nov 19, 2026, 09:30",
    )
    expect(formatEventDateTimeLocalized(iso, "UTC", "zh")).toBe(
      "2026年11月19日 09:30",
    )
    expect(formatEventDateTimeLocalized(iso, "UTC", "ja")).toBe(
      "2026年11月19日 09:30",
    )
  })

  it("treats timezone-less ISO strings as UTC before applying the timezone", () => {
    expect(
      formatEventDateTimeLocalized(
        "2026-11-19T02:30:00",
        "Asia/Ho_Chi_Minh",
        "vi",
      ),
    ).toBe("19/11/2026, 09:30")
  })

  it("returns an empty string for invalid dates instead of throwing", () => {
    expect(formatEventDateTimeLocalized("not-a-date", "UTC", "vi")).toBe("")
    expect(formatEventDateTimeLocalized(null, "UTC", "vi")).toBe("")
  })

  it("formats filter prices in thousands with locale separators", () => {
    expect(formatFilterPrice(0, "vi")).toBe("0")
    expect(formatFilterPrice(1000000, "vi")).toBe("1.000k")
    expect(formatFilterPrice(500000, "vi")).toBe("500k")
    expect(formatFilterPrice(1000000, "en")).toBe("1,000k VND")
    expect(formatFilterPrice(500000, "zh")).toBe("500k VND")
    expect(formatFilterPrice(500000, "ja")).toBe("500k VND")
  })
})

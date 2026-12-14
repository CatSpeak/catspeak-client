import { describe, expect, it } from "vitest"
import {
  convertTimeStrToTz,
  formatScheduleDays,
  formatTimeAgo,
  formatWeeklyScheduleText,
  getDisplayLocale,
  getLocalizedDayName,
} from "./dateUtils"

describe("dateUtils timezone conversions", () => {
  it("converts UTC HH:mm to target timezone with 2 or 3 args", () => {
    expect(convertTimeStrToTz("11:30", "Asia/Ho_Chi_Minh")).toBe("18:30")
    expect(convertTimeStrToTz("11:30", "Asia/Ho_Chi_Minh", "UTC")).toBe("18:30")
    expect(convertTimeStrToTz("18:30", null)).toBe("18:30")
    expect(convertTimeStrToTz("", "Asia/Ho_Chi_Minh")).toBe("")
  })

  it("respects non-UTC sourceTimeZone when provided as 3rd argument", () => {
    expect(convertTimeStrToTz("18:30", "UTC", "Asia/Ho_Chi_Minh")).toBe("11:30")
    expect(convertTimeStrToTz("18:30", "Asia/Tokyo", "Asia/Ho_Chi_Minh")).toBe(
      "20:30",
    )
    expect(convertTimeStrToTz("2026-08-10T11:30:00Z", "Asia/Ho_Chi_Minh")).toBe(
      "18:30",
    )
  })

  it("formats weekly schedule arrays and objects in target timezone with day shifting", () => {
    expect(
      formatWeeklyScheduleText(
        {
          schedule: [
            { dayOfWeek: "MONDAY", startTime: "18:00", endTime: "19:30" },
          ],
        },
        "en",
        "—",
        "Asia/Ho_Chi_Minh",
      ),
    ).toBe("Tue (01:00 - 02:30)")

    expect(
      formatWeeklyScheduleText(
        {
          schedule: {
            days: ["MON", "WED"],
            startTime: "11:00",
            endTime: "12:30",
          },
        },
        "en",
        "—",
        "Asia/Ho_Chi_Minh",
      ),
    ).toBe("Mon, Wed (18:00 - 19:30)")
  })

  it("localizes full weekday codes in schedule labels", () => {
    expect(formatScheduleDays(["MONDAY", "WEDNESDAY"], "en")).toBe("Mon - Wed")
    expect(formatScheduleDays(["MONDAY", "WEDNESDAY"], "vi")).toBe("Thứ 2 - Thứ 4")
    expect(formatScheduleDays(["MONDAY", "WEDNESDAY"], "en", "", ", ", "UTC", null, "UTC", "long")).toBe(
      "Monday, Wednesday",
    )
  })

  it("localizes Japanese and Chinese weekdays, display locales, and relative time", () => {
    expect(getLocalizedDayName("MON", "ja")).toBe("月")
    expect(getLocalizedDayName("MON", "zh")).toBe("周一")
    expect(formatScheduleDays(["WED", "FRI"], "ja")).toBe("水 - 金")
    expect(formatScheduleDays(["WED", "FRI"], "zh")).toBe("周三 - 周五")
    expect(
      formatWeeklyScheduleText(
        {
          schedule: [
            { dayOfWeek: "MON", startTime: "18:00", endTime: "19:30" },
          ],
        },
        "ja",
        "—",
        "Asia/Ho_Chi_Minh",
      ),
    ).toBe("火 (01:00 - 02:30)")

    expect(getDisplayLocale("ja")).toBe("ja-JP")
    expect(getDisplayLocale("zh")).toBe("zh-CN")

    const fiveMinsAgo = new Date(Date.now() - 5 * 60 * 1000).toISOString()
    expect(formatTimeAgo(fiveMinsAgo, "ja")).toContain("5分")
    expect(formatTimeAgo(fiveMinsAgo, "zh")).toContain("5 分钟")
  })
})

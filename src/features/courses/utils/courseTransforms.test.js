import { describe, expect, it } from "vitest"
import { formatInTimeZone } from "@/shared/utils/dateUtils"
import {
  filterByStatus,
  formatTaskDueText,
  mapClassTableRow,
  mapTeacherClassSummary,
  mapTeacherCourseSummary,
  mapUpcomingSession,
  normalizeCourseStatusKey,
  toApiStatusFilter,
} from "./courseTransforms"
import { getSafeMediaUrl as getCourseSafeMediaUrl } from "./courseUtils"

describe("BUG-07: course status normalization and filtering", () => {
  it("normalizes open, upcoming, archived, and finished aliases case-insensitively", () => {
    expect(normalizeCourseStatusKey("open")).toBe("open_for_enrollment")
    expect(normalizeCourseStatusKey("OPEN_FOR_ENROLLMENT")).toBe("open_for_enrollment")
    expect(normalizeCourseStatusKey("open_enrollment")).toBe("open_for_enrollment")
    expect(normalizeCourseStatusKey("UPCOMING")).toBe("upcoming")
    expect(normalizeCourseStatusKey("completed")).toBe("finished")
    expect(normalizeCourseStatusKey("ALL")).toBe("all")
  })

  it("maps UI filters to canonical backend API status params", () => {
    expect(toApiStatusFilter("open")).toBe("OPEN_FOR_ENROLLMENT")
    expect(toApiStatusFilter("upcoming")).toBe("UPCOMING")
    expect(toApiStatusFilter("archived")).toBe("ARCHIVED")
    expect(toApiStatusFilter("all")).toBeUndefined()
    expect(toApiStatusFilter("all", { emptyForAll: true })).toBe("")
  })

  it("matches OPEN_FOR_ENROLLMENT items when statusFilter is 'open' and UPCOMING when 'upcoming'", () => {
    const items = [
      { id: 1, status: "OPEN_FOR_ENROLLMENT" },
      { id: 2, status: "UPCOMING" },
      { id: 3, status: "TEACHING" },
      { id: 4, status: "ARCHIVED" },
    ]

    expect(filterByStatus(items, "open").map((i) => i.id)).toEqual([1])
    expect(filterByStatus(items, "OPEN").map((i) => i.id)).toEqual([1])
    expect(filterByStatus(items, "upcoming").map((i) => i.id)).toEqual([2])
    expect(filterByStatus(items, "archived").map((i) => i.id)).toEqual([4])
    expect(filterByStatus(items, "all").map((i) => i.id)).toEqual([1, 2, 3, 4])
  })
})

describe("C8: course/class summaries keep a missing status null", () => {
  it("never fabricates TEACHING when the API omits the status", () => {
    const course = mapTeacherCourseSummary({ id: 1, title: "No status" }, 0, {})
    const cls = mapTeacherClassSummary({ id: 2, title: "No status" }, 0, {})

    expect(course.status).toBeNull()
    expect(cls.status).toBeNull()
  })
})

describe("BUG-09: mapUpcomingSession timezone handling", () => {
  it("uses rawStartTime / rawEndTime once without double-shifting pre-localized startTime/date", () => {
    const formatScheduleTime = (isoOrTime) => {
      if (isoOrTime === "2026-08-10T02:00:00Z") return "09:00"
      if (isoOrTime === "2026-08-10T04:00:00Z") return "11:00"
      // Simulate double-shift if pre-converted HH:mm is passed
      if (isoOrTime === "09:00") return "16:00"
      if (isoOrTime === "11:00") return "18:00"
      return String(isoOrTime)
    }
    const formatDate = (iso) => (iso === "2026-08-10T02:00:00Z" ? "10/08/2026" : "wrong-date")

    const mapped = mapUpcomingSession(
      {
        id: 10,
        sessionNumber: 1,
        rawStartTime: "2026-08-10T02:00:00Z",
        rawEndTime: "2026-08-10T04:00:00Z",
        startTime: "09:00",
        endTime: "11:00",
        date: "2026-08-10",
        class: { id: 10, name: "Hán ngữ 1", status: "TEACHING" },
      },
      0,
      [],
      formatDate,
      formatScheduleTime,
    )

    expect(mapped.time).toBe("09:00 - 11:00")
    expect(mapped.date).toBe("10/08/2026")
  })

  it("formats pre-converted local YYYY-MM-DD dates directly without negative-UTC rollback under America/New_York", () => {
    const formatDateNY = (value, fallback) =>
      formatInTimeZone(
        value,
        "America/New_York",
        { year: "numeric", month: "2-digit", day: "2-digit" },
        "vi-VN",
      ) || fallback
    const formatScheduleTimeNY = (timeStr) => String(timeStr || "")

    const mapped = mapUpcomingSession(
      {
        id: 5,
        date: "2026-08-11",
        startTime: "09:00",
        endTime: "10:30",
        class: { id: 10, name: "NYC PreConverted", status: "TEACHING" },
      },
      0,
      [],
      formatDateNY,
      formatScheduleTimeNY,
    )

    expect(mapped.time).toBe("09:00 - 10:30")
    expect(mapped.date).toBe("11/08/2026")
    expect(mapped.date).not.toContain("10/08")
  })
})

describe("P3 Media URLs: courseUtils.getSafeMediaUrl", () => {
  it("rejects protocol-relative, backslashes, control chars, and non-http schemes before URL normalization", () => {
    expect(getCourseSafeMediaUrl("//evil.com/video.mp4")).toBeNull()
    expect(getCourseSafeMediaUrl("/\\evil.com/video.mp4")).toBeNull()
    expect(getCourseSafeMediaUrl("javascript:alert(1)")).toBeNull()
    expect(getCourseSafeMediaUrl("data:text/html,<script>1</script>")).toBeNull()
    expect(getCourseSafeMediaUrl("vbscript:msgbox(1)")).toBeNull()
    expect(getCourseSafeMediaUrl("https://cdn.example.com/\tbad.mp4")).toBeNull()
    expect(getCourseSafeMediaUrl("https://cdn.example.com/ok.mp4")).toBe(
      "https://cdn.example.com/ok.mp4",
    )
    expect(getCourseSafeMediaUrl("/api/media/recordings/1.mp4")).toContain(
      "/api/media/recordings/1.mp4",
    )
  })
})

describe("M3B: courseTransforms sessionStatus, Class 108 capacity & ja due text", () => {
  it("resolves future TEACHING sessionStatus to UPCOMING while preserving item.status", () => {
    const futureStart = new Date(Date.now() + 3 * 24 * 60 * 60 * 1000).toISOString()
    const futureEnd = new Date(Date.now() + 3 * 24 * 60 * 60 * 1000 + 3600000).toISOString()
    const mapped = mapUpcomingSession({
      id: 20,
      sessionNumber: 1,
      rawStartTime: futureStart,
      rawEndTime: futureEnd,
      class: { id: 20, name: "Open Future Class", status: "TEACHING" },
    })

    expect(mapped.status).toBe("TEACHING")
    expect(mapped.sessionStatus).toBe("UPCOMING")
    expect(mapped.rawStartTime).toBe(futureStart)
    expect(mapped.rawEndTime).toBe(futureEnd)
  })

  it("renders enrolled count without '0 / —' when slots & capacity are missing", () => {
    const row = mapClassTableRow(
      { id: 108, title: "Class 108", slots: null, capacity: null, enrolledStudents: 0 },
      0,
      { studentsRatio: "{{enrolled}} / {{slots}} học viên", studentsCount: "{{count}} học viên" },
    )
    expect(row.students).toBe("0 học viên")
    expect(row.students).not.toContain("—")

    const summary = mapTeacherClassSummary(
      { id: 108, title: "Class 108", slots: null, capacity: null, studentCount: 0 },
      0,
      { studentsRatio: "{{enrolled}} / {{slots}} học viên", studentsCount: "{{count}} học viên" },
    )
    expect(summary.students).toBe("0 học viên")
    expect(summary.slots).toBeNull()
  })

  it("S4-BUG-06: derives a missing enrolled count from capacity - remainingSlots", () => {
    const labels = {
      studentsRatio: "{{enrolled}} / {{slots}} học viên",
      studentsCount: "{{count}} học viên",
    }

    const row = mapClassTableRow(
      { id: 120, title: "Class 120", capacity: 15, remainingSlots: 12 },
      0,
      labels,
    )
    expect(row.students).toBe("3 / 15 học viên")

    const staleZeroRow = mapClassTableRow(
      { id: 121, title: "Class 121", capacity: 15, remainingSlots: 12, enrolledStudents: 0 },
      0,
      labels,
    )
    expect(staleZeroRow.students).toBe("3 / 15 học viên")

    const summary = mapTeacherClassSummary(
      { id: 120, title: "Class 120", capacity: 15, remainingSlots: 12 },
      0,
      labels,
    )
    expect(summary.studentCount).toBe(3)
    expect(summary.students).toBe("3 / 15 học viên")
  })

  it("prefers backend capacity over legacy slots and maxStudents", () => {
    const labels = {
      studentsRatio: "{{enrolled}} / {{slots}} học viên",
      studentsCount: "{{count}} học viên",
    }

    const capacityRow = mapClassTableRow(
      {
        id: 109,
        title: "Capacity Class",
        capacity: 6,
        slots: 2,
        maxStudents: 3,
        enrolledStudents: 0,
      },
      0,
      labels,
    )
    expect(capacityRow.students).toBe("0 / 6 học viên")

    const slotsFallbackRow = mapClassTableRow(
      {
        id: 110,
        title: "Slots Class",
        capacity: null,
        slots: 4,
        maxStudents: 3,
        enrolledStudents: 1,
      },
      0,
      labels,
    )
    expect(slotsFallbackRow.students).toBe("1 / 4 học viên")
  })

  it("formats Japanese task due text without falling back to English", () => {
    expect(formatTaskDueText({}, { language: "ja" })).toBe("期限なし")
    const inThreeDays = new Date(Date.now() + 3 * 24 * 60 * 60 * 1000).toISOString()
    expect(formatTaskDueText({ dueDate: inThreeDays }, { language: "ja" })).toContain("日")
    expect(formatTaskDueText({ daysSinceDue: 2 }, { language: "ja" })).toBe("2日超過")
  })
})

describe("R5-BUG-01: upcoming session enrolled count fallback", () => {
  it("derives the count from the matched class capacity - remainingSlots when the session omits it", () => {
    const mapped = mapUpcomingSession(
      {
        id: 21,
        sessionNumber: 1,
        date: "2026-08-11",
        startTime: "09:00",
        endTime: "10:30",
        class: { id: 21, name: "Class 9", status: "TEACHING", capacity: 15, remainingSlots: 12 },
      },
      0,
      [{ id: 21, title: "Class 9", capacity: 15, remainingSlots: 12 }],
    )

    expect(mapped.studentCount).toBe(3)
  })
})

import { describe, expect, it } from "vitest"
import { computeEditClassLocks, normalizeRecurrenceForApi } from "./classEditLocks"

const NOW = new Date("2026-12-26T05:00:00Z")
const FUTURE = "2027-02-01T00:00:00Z"

describe("computeEditClassLocks", () => {
  it("returns unlocked defaults outside edit mode", () => {
    const result = computeEditClassLocks(
      { status: "TEACHING", studentCount: 4, slots: 10 },
      null,
      { isEditMode: false, now: NOW },
    )
    expect(result.isStructureLocked).toBe(false)
    expect(result.isEnrollmentDateLocked).toBe(false)
    expect(result.isPriceLocked).toBe(false)
    expect(result.isLevelDisabled).toBe(false)
    expect(result.capacityBounds).toBeNull()
  })

  it("locks structure, enrollment dates, price, and level for class 30 scenario", () => {
    const result = computeEditClassLocks(
      {
        status: "TEACHING",
        studentCount: 4,
        slots: 10,
        enrollmentStart: "2026-12-19T11:00:00Z",
        startDate: "2026-12-25T17:00:00Z",
      },
      null,
      { isEditMode: true, now: NOW },
    )
    expect(result.enrolledCount).toBe(4)
    expect(result.hasConfirmedEnrollments).toBe(true)
    expect(result.isTeaching).toBe(true)
    expect(result.isClassArchivedOrFinished).toBe(false)
    expect(result.isStructureLocked).toBe(true)
    expect(result.isEnrollmentDateLocked).toBe(true)
    expect(result.isPriceLocked).toBe(true)
    expect(result.isLevelDisabled).toBe(true)
    expect(result.capacityBounds).toEqual({
      tierMin: 7,
      tierMax: 20,
      min: 7,
      max: 20,
    })
  })

  it("locks structure and price but not enrollment dates for OPEN_FOR_ENROLLMENT with students", () => {
    const result = computeEditClassLocks(
      {
        status: "OPEN_FOR_ENROLLMENT",
        studentCount: 2,
        slots: 6,
        enrollmentStart: FUTURE,
        startDate: FUTURE,
      },
      null,
      { isEditMode: true, now: NOW },
    )
    expect(result.isStructureLocked).toBe(true)
    expect(result.isPriceLocked).toBe(true)
    expect(result.isEnrollmentDateLocked).toBe(false)
    expect(result.capacityBounds).toEqual({ tierMin: 1, tierMax: 6, min: 2, max: 6 })
  })

  it("keeps OPEN_FOR_ENROLLMENT with 0 students unlocked", () => {
    const result = computeEditClassLocks(
      {
        status: "OPEN_FOR_ENROLLMENT",
        studentCount: 0,
        slots: 6,
        enrollmentStart: FUTURE,
        startDate: FUTURE,
      },
      null,
      { isEditMode: true, now: NOW },
    )
    expect(result.isStructureLocked).toBe(false)
    expect(result.isEnrollmentDateLocked).toBe(false)
    expect(result.isPriceLocked).toBe(false)
    expect(result.isLevelDisabled).toBe(false)
  })

  it("locks structure and enrollment dates but not price for TEACHING with 0 students", () => {
    const result = computeEditClassLocks(
      {
        status: "TEACHING",
        studentCount: 0,
        slots: 6,
        enrollmentStart: "2026-12-20T00:00:00Z",
        startDate: "2026-12-25T00:00:00Z",
      },
      null,
      { isEditMode: true, now: NOW },
    )
    expect(result.isStructureLocked).toBe(true)
    expect(result.isEnrollmentDateLocked).toBe(true)
    expect(result.isPriceLocked).toBe(false)
  })

  it("locks everything for ARCHIVED and FINISHED classes", () => {
    for (const status of ["ARCHIVED", "FINISHED"]) {
      const result = computeEditClassLocks(
        { status, studentCount: 0, slots: 6 },
        null,
        { isEditMode: true, now: NOW },
      )
      expect(result.isClassArchivedOrFinished).toBe(true)
      expect(result.isStructureLocked).toBe(true)
      expect(result.isEnrollmentDateLocked).toBe(true)
      expect(result.isPriceLocked).toBe(true)
      expect(result.isLevelDisabled).toBe(true)
    }
  })

  it("raises capacity minimum to enrolledCount when enrolledCount exceeds tier min", () => {
    const result = computeEditClassLocks(
      { status: "OPEN_FOR_ENROLLMENT", studentCount: 15, slots: 20 },
      null,
      { isEditMode: true, now: NOW },
    )
    expect(result.capacityBounds).toEqual({
      tierMin: 7,
      tierMax: 20,
      min: 15,
      max: 20,
    })
  })
})

describe("normalizeRecurrenceForApi", () => {
  it("normalizes daily interval 1 to weekly interval 1 for backend compatibility", () => {
    expect(normalizeRecurrenceForApi({
      frequency: "daily",
      interval: 1,
      endCondition: "count",
      endDate: "2027-01-01",
    })).toEqual({
      recurrenceFrequency: "weekly",
      recurrenceInterval: 1,
      recurrenceEndType: "count",
      recurrenceEndDate: null,
    })
  })

  it("normalizes single recurrence to count with null end date", () => {
    expect(normalizeRecurrenceForApi({
      frequency: "single",
      interval: 3,
      endCondition: "until",
      endDate: "2027-01-01",
    })).toEqual({
      recurrenceFrequency: "single",
      recurrenceInterval: 1,
      recurrenceEndType: "count",
      recurrenceEndDate: null,
    })
  })

  it("preserves weekly interval and until end date", () => {
    expect(normalizeRecurrenceForApi({
      frequency: "weekly",
      interval: 2,
      endCondition: "until",
      endDate: "2027-03-01",
    })).toEqual({
      recurrenceFrequency: "weekly",
      recurrenceInterval: 2,
      recurrenceEndType: "until",
      recurrenceEndDate: "2027-03-01",
    })
  })
})

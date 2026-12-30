import { describe, expect, it } from "vitest"
import { resolveClassErrorMessage } from "./classErrorMessages"

const cc = {
  toastUpdateFail: "Lỗi cập nhật lớp học!",
  toastCreateFail: "Lỗi tạo lớp học!",
  toastInvalidParticipants: "INVALID_PARTICIPANTS",
  toastVoucherUnavailable: "VOUCHER_UNAVAILABLE",
  languageNotAllowed: "LANGUAGE_NOT_ALLOWED",
  levelNotAllowed: "LEVEL_NOT_ALLOWED",
  toastScheduleConflict: "Conflict: {{class}}",
  toastScheduleConflictDefault: "SCHEDULE_CONFLICT_DEFAULT",
  cannotChangeScheduleDirectly: "CANNOT_CHANGE_SCHEDULE_DIRECTLY_MSG",
  scheduleLocked: "SCHEDULE_LOCKED_MSG",
  languageLocked: "LANGUAGE_LOCKED_MSG",
  levelsLocked: "LEVELS_LOCKED_MSG",
  totalSessionsLocked: "TOTAL_SESSIONS_LOCKED_MSG",
  cannotChangeStartDate: "CANNOT_CHANGE_START_DATE_MSG",
  cannotChangeEnrollmentDate: "CANNOT_CHANGE_ENROLLMENT_DATE_MSG",
  cannotChangeCourse: "CANNOT_CHANGE_COURSE_MSG",
  courseInheritanceViolation: "COURSE_INHERITANCE_VIOLATION_MSG",
  priceLocked: "PRICE_LOCKED_MSG",
  classArchived: "CLASS_ARCHIVED_MSG",
  toastAdmissionStartPast: "ADMISSION_START_PAST_MSG",
  toastAdmissionEndLater: "ADMISSION_END_LATER_MSG",
  toastStartLater: "START_LATER_MSG",
  recurrenceEndDateInvalid: "RECURRENCE_END_INVALID_MSG",
  recurrencePreviewOnly: "RECURRENCE_PREVIEW_ONLY_MSG",
  toastInvalidDates: "INVALID_DATES_MSG",
  toastEnterClassName: "NAME_REQUIRED_MSG",
  toastEnterCapacity: "INVALID_CAPACITY_MSG",
  capacityBelowEnrolled: "CAPACITY_BELOW_ENROLLED_MSG",
  slotHoldViolation: "SLOT_HOLD_VIOLATION_MSG",
  slotTierViolation: "SLOT_TIER_VIOLATION_MSG",
  toastEnterSessions: "INVALID_TOTAL_SESSIONS_MSG",
  minTuitionFeeNote: "Tối thiểu {{minFee}} VNĐ",
  invalidTuitionFee: "INVALID_TUITION_FEE_MSG",
  toastInvalidImage: "INVALID_IMAGE_MSG",
  toastFileTooLarge: "FILE_TOO_LARGE_MSG",
  toastInvalidScheduleTime: "INVALID_SCHEDULE_TIME_MSG",
  invalidTimezone: "INVALID_TIMEZONE_MSG",
  courseNotFound: "COURSE_NOT_FOUND_MSG",
  classNotFound: "CLASS_NOT_FOUND_MSG",
  forbiddenAction: "FORBIDDEN_MSG",
  rateLimitExceeded: "RATE_LIMIT_MSG",
  toastVerifyProfile: "VERIFY_PROFILE_MSG",
  toastStartDateMismatchFirstSession: "Mismatch {{startDate}} vs {{firstSessionDate}}",
  toastStartDateMismatchFirstSessionDefault: "MISMATCH_DEFAULT",
}

const makeErr = (errorCode, message = errorCode, extra = {}) => ({
  data: { errorCode, message, ...extra },
})

describe("resolveClassErrorMessage", () => {
  it("maps lock and class-edit error codes to specific localized messages", () => {
    const cases = [
      ["CANNOT_CHANGE_SCHEDULE_DIRECTLY", "CANNOT_CHANGE_SCHEDULE_DIRECTLY_MSG"],
      ["SCHEDULE_LOCKED", "SCHEDULE_LOCKED_MSG"],
      ["LANGUAGE_LOCKED", "LANGUAGE_LOCKED_MSG"],
      ["LEVELS_LOCKED", "LEVELS_LOCKED_MSG"],
      ["TOTAL_SESSIONS_LOCKED", "TOTAL_SESSIONS_LOCKED_MSG"],
      ["CANNOT_CHANGE_START_DATE", "CANNOT_CHANGE_START_DATE_MSG"],
      ["CANNOT_CHANGE_ENROLLMENT_DATE", "CANNOT_CHANGE_ENROLLMENT_DATE_MSG"],
      ["CANNOT_CHANGE_COURSE", "CANNOT_CHANGE_COURSE_MSG"],
      ["COURSE_INHERITANCE_VIOLATION", "COURSE_INHERITANCE_VIOLATION_MSG"],
      ["PRICE_LOCKED", "PRICE_LOCKED_MSG"],
      ["CLASS_ARCHIVED", "CLASS_ARCHIVED_MSG"],
      ["CLASS_FINISHED", "CLASS_ARCHIVED_MSG"],
      ["CAPACITY_BELOW_ENROLLED", "CAPACITY_BELOW_ENROLLED_MSG"],
      ["SLOT_HOLD_VIOLATION", "SLOT_HOLD_VIOLATION_MSG"],
      ["SLOT_TIER_VIOLATION", "SLOT_TIER_VIOLATION_MSG"],
      ["NAME_REQUIRED", "NAME_REQUIRED_MSG"],
      ["UNSUPPORTED_FILE_TYPE", "INVALID_IMAGE_MSG"],
      ["FILE_TOO_LARGE", "FILE_TOO_LARGE_MSG"],
      ["COMMON_PAYLOAD_TOO_LARGE", "FILE_TOO_LARGE_MSG"],
      ["INVALID_SCHEDULE_DAY_OF_WEEK", "INVALID_SCHEDULE_TIME_MSG"],
      ["INVALID_SCHEDULE_TIME", "INVALID_SCHEDULE_TIME_MSG"],
      ["INVALID_SCHEDULE_TIME_RANGE", "INVALID_SCHEDULE_TIME_MSG"],
      ["INVALID_TIMEZONE", "INVALID_TIMEZONE_MSG"],
      ["COURSE_NOT_FOUND", "COURSE_NOT_FOUND_MSG"],
      ["CLASS_NOT_FOUND", "CLASS_NOT_FOUND_MSG"],
      ["FORBIDDEN", "FORBIDDEN_MSG"],
      ["COMMON_FORBIDDEN", "FORBIDDEN_MSG"],
      ["RATE_LIMIT_EXCEEDED", "RATE_LIMIT_MSG"],
    ]

    for (const [code, expected] of cases) {
      expect(resolveClassErrorMessage(makeErr(code), { cc, isEditMode: true }), code).toBe(expected)
    }
  })

  it("never interpolates an empty minFee for INVALID_TUITION_FEE or PRICE_LOCKED", () => {
    expect(resolveClassErrorMessage(makeErr("PRICE_LOCKED", "PRICE_LOCKED"), { cc, isEditMode: true }))
      .toBe("PRICE_LOCKED_MSG")
    expect(resolveClassErrorMessage(makeErr("INVALID_TUITION_FEE", "Minimum tuition is 1300000 VND"), { cc }))
      .toBe("Tối thiểu 1.300.000 VNĐ")
    expect(resolveClassErrorMessage(makeErr("INVALID_TUITION_FEE", "INVALID_TUITION_FEE"), { cc, isEditMode: true }))
      .toBe("INVALID_TUITION_FEE_MSG")
  })

  it("matches INVALID_DATE_RANGE messages in the right order", () => {
    expect(resolveClassErrorMessage(
      makeErr("INVALID_DATE_RANGE", "Enrollment start must be in the future"),
      { cc },
    )).toBe("ADMISSION_START_PAST_MSG")

    expect(resolveClassErrorMessage(
      makeErr("INVALID_DATE_RANGE", "Enrollment end must be after enrollment start"),
      { cc },
    )).toBe("ADMISSION_END_LATER_MSG")

    expect(resolveClassErrorMessage(
      makeErr("INVALID_DATE_RANGE", "Start date must be after enrollment end"),
      { cc },
    )).toBe("START_LATER_MSG")

    expect(resolveClassErrorMessage(
      makeErr("INVALID_DATE_RANGE", "Recurrence end date must be on or after the class start date."),
      { cc },
    )).toBe("RECURRENCE_END_INVALID_MSG")

    expect(resolveClassErrorMessage(
      makeErr("INVALID_DATE_RANGE", "INVALID_DATE_RANGE"),
      { cc },
    )).toBe("INVALID_DATES_MSG")
  })

  it("routes validation errors to contextual messages and falls back safely on unknown codes", () => {
    expect(resolveClassErrorMessage(
      makeErr("VALIDATION_ERROR", "Recurrence interval must be between 1 and 4 weeks."),
      { cc },
    )).toBe("RECURRENCE_PREVIEW_ONLY_MSG")

    expect(resolveClassErrorMessage(
      makeErr("VALIDATION_ERROR", "At least one weekday is required to generate class sessions."),
      { cc },
    )).toBe("INVALID_SCHEDULE_TIME_MSG")

    expect(resolveClassErrorMessage(
      makeErr("SOME_UNKNOWN_CODE", "raw internal detail"),
      { cc, isEditMode: true },
    )).toBe("Lỗi cập nhật lớp học!")

    expect(resolveClassErrorMessage(
      makeErr("SOME_UNKNOWN_CODE", "raw internal detail"),
      { cc, isEditMode: false },
    )).toBe("Lỗi tạo lớp học!")
  })
})

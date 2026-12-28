import { parseApiError } from "@/shared/utils/apiError"

/**
 * Central code -> localized-message table for the create/update class flow.
 * The backend (catspeak-api-instructor via cath-api checkout) returns a
 * machine-readable `errorCode`; the client must map it instead of parsing
 * the human-readable English message or echoing `errMsg` raw.
 *
 * Returns a localized string. Never returns the raw server message, so an
 * unknown code falls back to the generic localized create/update failure.
 */
const START_DATE_MISMATCH_RE =
  /Class start date \((.*?)\) does not match the first scheduled session date \((.*?)\)/i

const MIN_TUITION_RE = /minimum tuition is\s+([\d.,]+)/i

function formatMinFee(raw) {
  const numeric = Number(String(raw).replace(/,/g, ""))
  if (Number.isFinite(numeric) && numeric >= 0) {
    return numeric.toLocaleString("vi-VN")
  }
  return raw
}

export function resolveClassErrorMessage(error, { cc = {}, isEditMode = false } = {}) {
  const { errorCode, message: errMsg, res } = parseApiError(error)
  const code = typeof errorCode === "string" && errorCode.trim() ? errorCode.trim() : ""
  const msg = typeof errMsg === "string" ? errMsg : ""
  const failDefault = isEditMode
    ? cc.toastUpdateFail || "Failed to update class!"
    : cc.toastCreateFail || "Failed to create class!"

  // Start-date mismatch carries the two dates inside the message template.
  if (
    msg.includes("does not match the first scheduled session date") ||
    START_DATE_MISMATCH_RE.test(msg)
  ) {
    const m = msg.match(START_DATE_MISMATCH_RE)
    if (m && cc.toastStartDateMismatchFirstSession) {
      return cc.toastStartDateMismatchFirstSession
        .replace("{{startDate}}", m[1])
        .replace("{{firstSessionDate}}", m[2])
    }
    return cc.toastStartDateMismatchFirstSessionDefault || cc.toastInvalidDates || failDefault
  }

  switch (code) {
    case "CLASS_INVITEES_INVALID":
    case "CLASS_COHOST_INVALID":
    case "COHOST_PERMISSION_INVALID":
      return cc.toastInvalidParticipants || "Some selected accounts or co-host permissions are unavailable. Check your selections."
    case "CLASS_VOUCHER_UNAVAILABLE":
      return cc.toastVoucherUnavailable || "This voucher is no longer available. Select one of your draft class vouchers or choose no voucher."
    case "LANGUAGE_NOT_ALLOWED":
    case "LANGUAGE_MISMATCH":
      return cc.languageNotAllowed || failDefault
    case "COURSE_INHERITANCE_VIOLATION":
      return cc.courseInheritanceViolation || cc.languageNotAllowed || failDefault
    case "LEVEL_NOT_ALLOWED":
      return cc.levelNotAllowed || failDefault
    case "SESSION_CONFLICT":
    case "SCHEDULE_CONFLICT": {
      const names = res?.conflictingClassNames || res?.conflicting_class_names
      if (Array.isArray(names) && names.length > 0 && cc.toastScheduleConflict) {
        return cc.toastScheduleConflict
          .replace("{{class}}", names.join(", "))
          .replace("{{start}}", "")
          .replace("{{end}}", "")
      }
      return cc.toastScheduleConflictDefault || failDefault
    }
    case "CANNOT_CHANGE_SCHEDULE_DIRECTLY":
      return cc.cannotChangeScheduleDirectly || cc.scheduleLocked || failDefault
    case "SCHEDULE_LOCKED":
      return cc.scheduleLocked || failDefault
    case "LANGUAGE_LOCKED":
      return cc.languageLocked || failDefault
    case "LEVELS_LOCKED":
      return cc.levelsLocked || failDefault
    case "TOTAL_SESSIONS_LOCKED":
      return cc.totalSessionsLocked || failDefault
    case "CANNOT_CHANGE_START_DATE":
      return cc.cannotChangeStartDate || failDefault
    case "CANNOT_CHANGE_ENROLLMENT_DATE":
      return cc.cannotChangeEnrollmentDate || failDefault
    case "CANNOT_CHANGE_COURSE":
      return cc.cannotChangeCourse || failDefault
    case "PRICE_LOCKED":
      return cc.priceLocked || failDefault
    case "CLASS_ARCHIVED":
    case "CLASS_FINISHED":
      return cc.classArchived || failDefault
    case "INVALID_DATE_RANGE":
      if (/recurrence end/i.test(msg)) return cc.recurrenceEndDateInvalid || cc.toastInvalidDates || failDefault
      if (/must be in the future/i.test(msg)) return cc.toastAdmissionStartPast || failDefault
      if (/enrollment end must be after/i.test(msg)) return cc.toastAdmissionEndLater || failDefault
      if (/start date must be after/i.test(msg)) return cc.toastStartLater || failDefault
      return cc.toastInvalidDates || failDefault
    case "NAME_REQUIRED":
      return cc.toastEnterClassName || failDefault
    case "INVALID_CAPACITY":
      return cc.toastEnterCapacity || failDefault
    case "CAPACITY_BELOW_ENROLLED":
      return cc.capacityBelowEnrolled || failDefault
    case "SLOT_HOLD_VIOLATION":
      return cc.slotHoldViolation || failDefault
    case "SLOT_TIER_VIOLATION":
      return cc.slotTierViolation || failDefault
    case "INVALID_TOTAL_SESSIONS":
      return cc.toastEnterSessions || failDefault
    case "INVALID_TUITION_FEE":
    case "INVALID_PRICE":
    case "INVALID_PRICE_RANGE": {
      const m = msg.match(MIN_TUITION_RE)
      if (m && cc.minTuitionFeeNote) {
        return cc.minTuitionFeeNote.replace("{{minFee}}", formatMinFee(m[1]))
      }
      return cc.invalidTuitionFee || failDefault
    }
    case "UNSUPPORTED_FILE_TYPE":
      return cc.toastInvalidImage || failDefault
    case "FILE_TOO_LARGE":
    case "COMMON_PAYLOAD_TOO_LARGE":
      return cc.toastFileTooLarge || failDefault
    case "INVALID_SCHEDULE_DAY_OF_WEEK":
    case "INVALID_SCHEDULE_TIME":
    case "INVALID_SCHEDULE_TIME_RANGE":
      return cc.toastInvalidScheduleTime || failDefault
    case "INVALID_TIMEZONE":
      return cc.invalidTimezone || failDefault
    case "COURSE_NOT_FOUND":
      return cc.courseNotFound || failDefault
    case "CLASS_NOT_FOUND":
      return cc.classNotFound || failDefault
    case "FORBIDDEN":
    case "COMMON_FORBIDDEN":
      return cc.forbiddenAction || failDefault
    case "RATE_LIMIT_EXCEEDED":
      return cc.rateLimitExceeded || failDefault
    case "TEACHER_PROFILE_NOT_APPROVED":
    case "TEACHER_PROFILE_REQUIRED":
      return cc.toastVerifyProfile || failDefault
    case "VALIDATION_ERROR":
    case "COMMON_BAD_REQUEST":
    case "COMMON_VALIDATION_FAILED":
      if (/recurrence/i.test(msg)) return cc.recurrencePreviewOnly || cc.toastInvalidDates || failDefault
      if (/schedule|weekday|session/i.test(msg)) return cc.toastInvalidScheduleTime || cc.toastInvalidDates || failDefault
      if (/date|enrollment|start/i.test(msg)) return cc.toastInvalidDates || failDefault
      return cc.toastInvalidDates || failDefault
    case "PAYMENT_TRANSACTION_FAILED":
    case "PAYMENT_LINK_FAILED":
    case "PAYOS_ERROR":
    case "COMMON_EXTERNAL_SERVICE_ERROR":
    case "COMMON_INTERNAL_SERVER_ERROR":
    case "":
      return failDefault
    default:
      return failDefault
  }
}

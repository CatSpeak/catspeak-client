/**
 * Machine-readable error/reason codes for the class-checkout flow.
 *
 * These mirror the backend catalogs and must stay in sync:
 * - `BILLING_ERROR_CODE` ↔ `cath_service.Constants.ErrorCodes`
 *   (catspeak-api) and the forwarded instructor gRPC codes.
 * - `VOUCHER_INELIGIBLE_REASON` ↔
 *   `catspeak_instructor_service.Exceptions.ErrorCode.Voucher`
 *   (sent as `ineligibleReasonCode` on each voucher item).
 *
 * Never compare backend messages or hardcode localized text to branch
 * on these cases — always switch on the codes below.
 */

export const BILLING_ERROR_CODE = Object.freeze({
  scheduleConflict: "CLASS_ENROLLMENT_SCHEDULE_CONFLICT",
  voucherUnavailable: "PAYMENT_VOUCHER_UNAVAILABLE",
  voucherDiscountChanged: "PAYMENT_VOUCHER_DISCOUNT_CHANGED",
})

export const VOUCHER_INELIGIBLE_REASON = Object.freeze({
  expired: "VOUCHER_EXPIRED",
  exhausted: "VOUCHER_EXHAUSTED",
  perUserLimit: "VOUCHER_PER_USER_LIMIT",
  newUserOnly: "VOUCHER_NEW_USER_ONLY",
  minLearners: "VOUCHER_MIN_LEARNERS",
  minOrderAmount: "VOUCHER_MIN_ORDER_AMOUNT",
  notStartedYet: "VOUCHER_NOT_STARTED_YET",
  notCombinable: "VOUCHER_NOT_COMBINABLE",
  pointRedemptionRequired: "POINT_VOUCHER_REDEMPTION_REQUIRED",
  pointAlreadyUsed: "POINT_VOUCHER_ALREADY_USED",
  internalCourseOnly: "INTERNAL_COURSE_ONLY",
  specificInstructorOnly: "SPECIFIC_INSTRUCTOR_ONLY",
  notApplicableForClass: "NOT_APPLICABLE_FOR_CLASS",
  // The lookup endpoint answers with `MIN_ORDER_AMOUNT_NOT_MET` while the
  // class voucher list uses `VOUCHER_MIN_ORDER_AMOUNT`. Accept both.
  minOrderAmountLookup: "MIN_ORDER_AMOUNT_NOT_MET",
})

/**
 * Backend embeds the offending voucher code in PAYMENT_VOUCHER_UNAVAILABLE
 * messages as `CODE:{voucherCode}|{detail}` so the client can drop exactly
 * that voucher from the order. Language-independent wire marker.
 */
export const VOUCHER_CODE_PREFIX = "CODE:"

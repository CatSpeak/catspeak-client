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
  // Ticket #24: `v1/billing/checkout` answers ClassEnrollment conflicts with its
  // own catalog (BillingCheckoutErrorCodes) instead of the legacy payment codes.
  billingScheduleConflict: "BILLING_SCHEDULE_CONFLICT",
  classFull: "BILLING_CLASS_FULL",
  alreadyEnrolled: "BILLING_ALREADY_ENROLLED",
  learnerInvalid: "BILLING_LEARNER_INVALID",
  enrollmentUnavailable: "BILLING_ENROLLMENT_UNAVAILABLE",
  voucherUnavailable: "PAYMENT_VOUCHER_UNAVAILABLE",
  voucherQuoteUnavailable: "BILLING_VOUCHER_QUOTE_UNAVAILABLE",
  voucherReservationUnavailable: "BILLING_VOUCHER_RESERVATION_UNAVAILABLE",
  voucherDiscountChanged: "PAYMENT_VOUCHER_DISCOUNT_CHANGED",
  loyaltyPointsInvalid: "BILLING_LOYALTY_POINTS_INVALID",
  holdingPolicyUnavailable: "BILLING_HOLDING_POLICY_UNAVAILABLE",
  walletFrozen: "WALLET_FROZEN",
  // Ticket #25: multi-gateway checkout (MoMo/PayPal) and cached FX rates.
  idempotencyInProgress: "IDEMPOTENCY_IN_PROGRESS",
  fxRateStale: "BILLING_FX_RATE_STALE",
  providerDisabled: "PROVIDER_DISABLED",
  // Ticket #30: instructor tax profile, private vault document and B2B
  // e-invoice guards raised by `BillingInstructorTaxController`.
  taxProfileInvalid: "BILLING_TAX_PROFILE_INVALID",
  vaultDocumentInvalid: "BILLING_VAULT_DOCUMENT_INVALID",
  b2bInvoiceInvalid: "BILLING_B2B_INVOICE_INVALID",
  // Ticket #27D: `v1/billing/refunds` eligibility and lifecycle guards.
  refundOrderNotFound: "REFUND_ORDER_NOT_FOUND",
  refundOrderNotEligible: "REFUND_ORDER_NOT_ELIGIBLE",
  refundItemAlreadyRefunding: "REFUND_ITEM_ALREADY_REFUNDING",
  refundInvalidDestination: "REFUND_INVALID_DESTINATION",
  refundBankDetailsMismatch: "REFUND_BANK_DETAILS_MISMATCH",
  refundBankUnsupported: "REFUND_BANK_UNSUPPORTED",
  refundPolicyViolation: "REFUND_POLICY_VIOLATION",
  refundQuotaExceeded: "REFUND_QUOTA_EXCEEDED",
  refundLifetimeCapReached: "REFUND_LIFETIME_CAP_REACHED",
  refundAttendanceRecorded: "REFUND_ATTENDANCE_RECORDED",
  refundOpeningFeeHasEnrollments: "REFUND_OPENING_FEE_HAS_ENROLLMENTS",
  refundWalletTopUpNotRefundable: "REFUND_WALLET_TOPUP_NOT_REFUNDABLE",
  refundDisputeActive: "REFUND_DISPUTE_ACTIVE",
  refundNotFound: "REFUND_NOT_FOUND",
  refundInvalidStateTransition: "REFUND_INVALID_STATE_TRANSITION",
  refundSbvCapExceeded: "REFUND_SBV_CAP_EXCEEDED",
  refundUsageExceededAfterSubmit: "REFUND_USAGE_EXCEEDED_AFTER_SUBMIT",
})

/** Every backend code that means "one of the applied vouchers is no longer valid". */
export const VOUCHER_UNAVAILABLE_ERROR_CODES = Object.freeze([
  BILLING_ERROR_CODE.voucherUnavailable,
  BILLING_ERROR_CODE.voucherQuoteUnavailable,
  BILLING_ERROR_CODE.voucherReservationUnavailable,
])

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

export const isWalletFrozenError = (err) => {
  if (err?.data?.errorCode === BILLING_ERROR_CODE.walletFrozen) return true
  const status = err?.status
  const code = err?.data?.errorCode || err?.data?.code
  return (
    (status === 403 || status === "403") &&
    code === BILLING_ERROR_CODE.walletFrozen
  )
}

export const getBillingErrorText = (err, t, fallback) => {
  const code = err?.data?.errorCode || err?.data?.code
  const localized = code ? t?.billing?.errorCodes?.[code] : null
  return (
    localized ||
    err?.data?.message ||
    err?.data?.data?.message ||
    fallback
  )
}

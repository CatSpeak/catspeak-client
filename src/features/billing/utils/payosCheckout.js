import { buildPendingClassData } from "@/store/api/coursesApi"

export const buildTransferMemo = (orderCode) => {
  if (!orderCode) return ""
  return `CATSPEAK ${orderCode}`
    .toUpperCase()
    .replace(/[^A-Z0-9 ]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 25)
    .trim()
}

export const formatCountdown = (remainingMs) => {
  const totalSeconds = Math.max(0, Math.ceil(Number(remainingMs) / 1000) || 0)
  const minutes = Math.floor(totalSeconds / 60)
  const seconds = totalSeconds % 60
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`
}

export const normalizeBillingStatus = (value) =>
  typeof value === "string" ? value.trim().toLowerCase() : ""

export const isSettledBillingOrder = (order) => {
  if (!order) return false
  const status = normalizeBillingStatus(order.status)
  const fulfillment = normalizeBillingStatus(order.fulfillmentStatus)
  return status === "paid" || fulfillment === "fulfilled"
}

export const isTerminalUnpaidBillingOrder = (order) => {
  const status = normalizeBillingStatus(order?.status)
  return status === "expired" || status === "cancelled" || status === "canceled"
}

/**
 * Ticket 23D: cache tags invalidated when a paid ClassOpeningFee settles.
 * `v1/billing/checkout` deliberately does not know about class/course caches,
 * so the client must drop every dependent view before navigating.
 */
export const CLASS_OPENING_FEE_INVALIDATION_TAGS = [
  "Classes",
  "Courses",
  "Schedule",
  "Wallet",
  "BillingOrders",
  "Vouchers",
  "VoucherDetail",
  "CourseDetail",
]

/**
 * Ticket 24D: cache tags dropped when a ClassEnrollment order settles. The
 * unified checkout QR leg confirms seconds after order creation, so the
 * mutation-level invalidation alone leaves the class/learning views stale.
 */
export const CLASS_ENROLLMENT_SETTLEMENT_INVALIDATION_TAGS = [
  "Wallet",
  "BillingOrders",
  "ClassDetail",
  "StudentClasses",
  "Classes",
]

/**
 * Body for `POST /v1/billing/checkout` (ClassOpeningFee). The class payload is
 * normalised through the same helper `createClass` uses, so the backend
 * provisions an identical class on settlement.
 */
export const buildClassOpeningFeeCheckoutBody = (payload = {}) => ({
  productType: "ClassOpeningFee",
  classSlotCount: Number(payload?.slots ?? payload?.capacity) || 0,
  classDataJson: JSON.stringify(buildPendingClassData(payload)),
  useWallet: false,
})

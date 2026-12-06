import {
  SCOPE_TYPES,
  SCOPE_TYPE_VALUES,
  SPONSOR_TYPES,
  SPONSOR_TYPE_VALUES,
  VOUCHER_STATUSES,
  VOUCHER_STATUS_VALUES,
} from "../constants/voucherConstants"

const DELETABLE_STATUSES = [
  VOUCHER_STATUSES.DRAFT,
  VOUCHER_STATUSES.PENDING_DEPOSIT,
  VOUCHER_STATUSES.REJECTED,
  VOUCHER_STATUSES.STOPPED,
  VOUCHER_STATUSES.EXPIRED,
  VOUCHER_STATUSES.DISABLED,
]

const EDITABLE_STATUSES = [VOUCHER_STATUSES.DRAFT, VOUCHER_STATUSES.REJECTED]

export const getVoucherStatusValue = (voucher) => {
  const status = voucher?.status
  if (typeof status === "number") return status
  if (typeof status === "string") {
    if (/^\d+$/.test(status)) return Number(status)
    return VOUCHER_STATUS_VALUES[status]
  }
  return undefined
}

export const getVoucherScopeValue = (voucher) => {
  const scope = voucher?.scopeType
  if (typeof scope === "number") return scope
  if (typeof scope === "string") {
    if (/^\d+$/.test(scope)) return Number(scope)
    return SCOPE_TYPE_VALUES[scope]
  }
  return undefined
}

export const isCatSpeakVoucher = (voucher) => {
  const sponsor = voucher?.sponsorType
  if (sponsor === SPONSOR_TYPE_VALUES.CatSpeak) return true
  if (typeof sponsor === "string") {
    return sponsor.toLowerCase() === SPONSOR_TYPES.CATSPEAK.toLowerCase()
  }
  return false
}

/** CatSpeak vouchers and vouchers the teacher cannot manage are read-only. */
export const canManageVoucher = (voucher) =>
  Boolean(voucher) && voucher.canManage !== false && !isCatSpeakVoucher(voucher)

export const canEditVoucher = (voucher) => {
  if (!canManageVoucher(voucher)) return false
  if (Number(voucher?.usedCount) > 0) return false
  return EDITABLE_STATUSES.includes(getVoucherStatusValue(voucher))
}

export const canLinkVoucherTargets = (voucher) => {
  if (!canManageVoucher(voucher)) return false
  if (voucher?.canLinkTargets) return true
  if (Number(voucher?.usedCount) > 0) return false
  return EDITABLE_STATUSES.includes(getVoucherStatusValue(voucher))
}

export const canDeleteVoucher = (voucher) => {
  if (!canManageVoucher(voucher)) return false
  if (voucher?.canDelete) return true
  if (Number(voucher?.usedCount) > 0) return false
  return DELETABLE_STATUSES.includes(getVoucherStatusValue(voucher))
}

const targetName = (entity) => entity?.name || entity?.title || ""

/**
 * Builds the display state for the "Phạm vi / Khóa học" cell.
 * Returns { type, label, items, overflow, readOnly } so tables and cards can
 * render the same chips with a consistent 2-item + "+N" overflow.
 */
export const getVoucherTargetDisplay = (voucher, t) => {
  const vt = t?.vouchers || {}
  const scopeValue = getVoucherScopeValue(voucher)
  const readOnly = !canManageVoucher(voucher)

  if (scopeValue === SCOPE_TYPE_VALUES.All || voucher?.scopeType === SCOPE_TYPES.ALL) {
    return {
      type: "all",
      label: vt.allMyCourses || "Tất cả khóa học của tôi",
      items: [],
      overflow: 0,
      readOnly,
    }
  }

  const isCourseScope =
    scopeValue === SCOPE_TYPE_VALUES.SpecificCourses ||
    voucher?.scopeType === SCOPE_TYPES.SPECIFIC_COURSES
  const rawItems = isCourseScope ? voucher?.courses : voucher?.classes
  const items = (Array.isArray(rawItems) ? rawItems : [])
    .map(targetName)
    .filter(Boolean)

  return {
    type: isCourseScope ? "courses" : "classes",
    label: isCourseScope
      ? vt.table?.scopeCourse || "Khóa học"
      : vt.table?.scopeClass || "Lớp học",
    items,
    overflow: Math.max(0, items.length - 2),
    readOnly,
  }
}

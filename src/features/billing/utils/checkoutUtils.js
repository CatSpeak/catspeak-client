/**
 * Locale used for currency/date formatting, mapped from the active interface
 * language (vi / en / ja / zh).
 */
const FORMAT_LOCALES = {
  vi: 'vi-VN',
  en: 'en-US',
  ja: 'ja-JP',
  zh: 'zh-CN',
}

/**
 * Resolves the Intl locale for the given interface language, falling back to
 * the persisted language and then to the document language.
 */
export const resolveFormattingLocale = (language) => {
  if (language && FORMAT_LOCALES[language]) return FORMAT_LOCALES[language]
  try {
    const saved = localStorage.getItem('interfaceLanguage')
    if (saved && FORMAT_LOCALES[saved]) return FORMAT_LOCALES[saved]
  } catch {
    // Storage can be unavailable (private mode); fall through to <html lang>.
  }
  const documentLanguage =
    typeof document !== 'undefined' ? document.documentElement.lang : ''
  return FORMAT_LOCALES[documentLanguage] || FORMAT_LOCALES.vi
}

/**
 * Định dạng số tiền sang chuẩn VND theo ngôn ngữ giao diện hiện tại.
 */
export const formatCurrency = (amount, language) => {
  return new Intl.NumberFormat(resolveFormattingLocale(language), {
    style: 'currency',
    currency: 'VND',
  }).format(amount)
}

/**
 * Tính toán số tiền được giảm giá của một voucher
 */
export const calculateVoucherDiscount = (voucher, subtotal) => {
  const isPercentage = voucher.discountType?.toLowerCase() === 'percentage'
  let discount
  if (isPercentage) {
    discount = (subtotal * voucher.discountValue) / 100
    if (voucher.maxDiscountAmount) {
      discount = Math.min(discount, voucher.maxDiscountAmount)
    }
  } else {
    discount = voucher.discountValue || 0
  }
  return Math.max(0, Math.min(discount, subtotal))
}

/**
 * CS-14: backend applies vouchers sequentially to the remaining amount. The
 * checkout preview and `expectedTotalDiscountVnd` must use the same rule,
 * otherwise selecting two overlapping vouchers makes the server reject the
 * order with `VoucherDiscountChanged`.
 */
export const calculateVoucherDiscountsSequential = (vouchers = [], subtotal = 0) => {
  let totalDiscount = 0
  const details = vouchers.map((voucher) => {
    const remaining = Math.max(0, subtotal - totalDiscount)
    const rawDiscount = calculateVoucherDiscount(voucher, remaining)
    const discountAmount = Math.max(
      0,
      Math.min(Math.round(rawDiscount), remaining),
    )
    totalDiscount += discountAmount
    return { ...voucher, discountAmount }
  })
  return { details, totalDiscount }
}

/**
 * Whether a voucher can be added next to the current selection.
 * A voucher flagged `isNotCombineOther` cannot share the order with any other
 * voucher, and vice versa.
 */
export const isVoucherCombinableWithSelection = (voucher, selectedVouchers = []) => {
  if (!voucher) return false
  if (selectedVouchers.some((item) => item.id === voucher.id)) return true
  const others = selectedVouchers.filter((item) => item.id !== voucher.id)
  if (others.length === 0) return true
  if (voucher.isNotCombineOther) return false
  return !others.some((item) => item.isNotCombineOther)
}

import { VOUCHER_INELIGIBLE_REASON } from './billingErrorCodes'

/**
 * Dịch và format lý do không đủ điều kiện dùng voucher.
 *
 * Luôn ưu tiên mã máy `voucher.ineligibleReasonCode` (xem
 * `VOUCHER_INELIGIBLE_REASON`) để map sang i18n. Tuyệt đối không so khớp
 * nội dung message trả về từ backend vì message thay đổi theo thời gian
 * và không mang tính ổn định để rẽ nhánh.
 *
 * @param {object|string} voucher - voucher item hoặc chuỗi lý do legacy
 * @param {object} tc - `t.billing.checkoutClass`
 * @param {object} [context] - `{ orderAmount, category }`
 */
export const translateIneligibleReason = (voucher, tc, context = {}) => {
  const { orderAmount, category, language } = context
  const code = typeof voucher === 'string'
    ? voucher
    : typeof voucher === 'object' && voucher !== null
      ? voucher.ineligibleReasonCode
      : undefined

  switch (code) {
    case VOUCHER_INELIGIBLE_REASON.expired:
      return tc.reasonExpired || tc.categoryExpired || tc.ineligible
    case VOUCHER_INELIGIBLE_REASON.exhausted:
      return tc.reasonExhausted || tc.categoryExhausted || tc.ineligible
    case VOUCHER_INELIGIBLE_REASON.perUserLimit:
      return tc.reasonPerUserLimit || tc.categoryExhausted || tc.ineligible
    case VOUCHER_INELIGIBLE_REASON.newUserOnly:
      return tc.reasonNewUserOnly || tc.ineligible
    case VOUCHER_INELIGIBLE_REASON.notStartedYet:
      return tc.reasonNotStartedYet || tc.ineligible
    case VOUCHER_INELIGIBLE_REASON.notCombinable:
      return tc.reasonNotCombinable || tc.notCombinableHint || tc.ineligible
    case VOUCHER_INELIGIBLE_REASON.pointRedemptionRequired:
      return tc.reasonPointRedemptionRequired || tc.ineligible
    case VOUCHER_INELIGIBLE_REASON.pointAlreadyUsed:
      return tc.reasonPointAlreadyUsed || tc.ineligible
    case VOUCHER_INELIGIBLE_REASON.internalCourseOnly:
      return tc.reasonInternalCourseOnly || tc.ineligible
    case VOUCHER_INELIGIBLE_REASON.specificInstructorOnly:
      return tc.reasonSpecificInstructorOnly || tc.ineligible
    case VOUCHER_INELIGIBLE_REASON.notApplicableForClass:
      return tc.reasonNotApplicableForClass || tc.categoryInvalidClass || tc.ineligible
    case VOUCHER_INELIGIBLE_REASON.minLearners: {
      const count = voucher?.minLearners
      if (count === undefined || count === null) return tc.ineligible
      return (tc.reasonMinLearners || tc.ineligible).replace('{{count}}', String(count))
    }
    case VOUCHER_INELIGIBLE_REASON.minOrderAmount:
    case VOUCHER_INELIGIBLE_REASON.minOrderAmountLookup: {
      const minAmount = voucher?.minOrderAmount
      if (minAmount === undefined || minAmount === null || orderAmount === undefined || orderAmount === null) {
        return tc.ineligible
      }
      return (tc.reasonMinOrder || tc.ineligible)
        .replace('{{minAmount}}', formatCurrency(minAmount, language))
        .replace('{{currentAmount}}', formatCurrency(orderAmount, language))
    }
    default:
      break
  }

  // Fallback khi backend chưa gửi code (chênh phiên bản deploy):
  // suy ra từ category của danh sách, vốn đã là hằng nội bộ của UI.
  if (category === 'expired') return tc.reasonExpired || tc.categoryExpired || tc.ineligible
  if (category === 'out_of_uses') return tc.reasonExhausted || tc.categoryExhausted || tc.ineligible
  return tc.ineligible
}

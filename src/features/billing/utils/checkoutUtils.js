/**
 * Định dạng số tiền sang chuẩn VND
 */
export const formatCurrency = (amount) => {
  return new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(amount)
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
  const { orderAmount, category } = context
  const code = typeof voucher === 'object' && voucher !== null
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
    case VOUCHER_INELIGIBLE_REASON.minLearners: {
      const count = voucher?.minLearners
      if (count === undefined || count === null) return tc.ineligible
      return (tc.reasonMinLearners || tc.ineligible).replace('{{count}}', String(count))
    }
    case VOUCHER_INELIGIBLE_REASON.minOrderAmount: {
      const minAmount = voucher?.minOrderAmount
      if (minAmount === undefined || minAmount === null || orderAmount === undefined || orderAmount === null) {
        return tc.ineligible
      }
      return (tc.reasonMinOrder || tc.ineligible)
        .replace('{{minAmount}}', formatCurrency(minAmount))
        .replace('{{currentAmount}}', formatCurrency(orderAmount))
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

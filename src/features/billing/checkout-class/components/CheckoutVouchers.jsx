import VoucherSection from "./VoucherSection"
import {
  calculateVoucherDiscountsSequential,
  isVoucherCombinableWithSelection,
} from "../../utils/checkoutUtils"

export default function CheckoutVouchers({
  subtotal,
  vouchers,
  suggestedTags,
  selectedVouchers,
  onToggleVoucher,
  onRemoveVoucher,
  onApplyCode,
  isApplyingCode,
  onOpenModal,
  isVoucherLoading,
  isVoucherError,
  t,
}) {
  const { details: discountDetails, totalDiscount } =
    calculateVoucherDiscountsSequential(selectedVouchers, subtotal)
  const recommendedVouchers = []
  if (!isVoucherLoading && !isVoucherError && selectedVouchers.length < 2) {
    for (const code of new Set(suggestedTags)) {
      const voucher = vouchers?.find((offer) => offer.code === code)
      if (
        !voucher ||
        selectedVouchers.some(({ id }) => id === voucher.id) ||
        !isVoucherCombinableWithSelection(voucher, selectedVouchers)
      ) continue
      const [offer] = calculateVoucherDiscountsSequential(
        [voucher],
        subtotal - totalDiscount,
      ).details
      if (offer.discountAmount > 0) recommendedVouchers.push(offer)
    }
    recommendedVouchers.sort((a, b) => b.discountAmount - a.discountAmount)
  }

  return (
    <VoucherSection
      recommendedVouchers={recommendedVouchers}
      selectedVouchers={discountDetails}
      onToggleVoucher={onToggleVoucher}
      onRemoveVoucher={(voucher) => onRemoveVoucher(voucher.id)}
      onApplyCode={onApplyCode}
      isApplyingCode={isApplyingCode}
      onOpenModal={onOpenModal}
      isLoading={isVoucherLoading}
      t={t}
    />
  )
}

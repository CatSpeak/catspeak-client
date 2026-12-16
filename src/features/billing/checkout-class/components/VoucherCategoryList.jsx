import React from "react"
import Label from "@/shared/components/ui/Label"
import VoucherCard from "./VoucherCard"
import { isVoucherCombinableWithSelection } from "../../utils/checkoutUtils"

const VoucherCategoryList = ({
  title,
  vouchers,
  category,
  selectedVouchers,
  onToggleVoucher,
  orderAmount,
  t,
}) => {
  const tc = t.billing.checkoutClass
  if (vouchers.length === 0) return null

  return (
    <div className="mb-4">
      <Label as="h4" className="mb-1 block px-1">
        {title} ({vouchers.length} {tc.voucherCountSuffix})
      </Label>

      <ul className="flex flex-col gap-1">
        {vouchers.map((voucher) => {
          const isSelected = selectedVouchers.some((v) => v.id === voucher.id)
          const canUse =
            category === "valid" &&
            !isSelected &&
            selectedVouchers.length < 2 &&
            isVoucherCombinableWithSelection(voucher, selectedVouchers)

          return (
            <VoucherCard
              key={voucher.id}
              voucher={voucher}
              category={category}
              isSelected={isSelected}
              canUse={canUse}
              onToggleVoucher={onToggleVoucher}
              orderAmount={orderAmount}
              t={t}
            />
          )
        })}
      </ul>
    </div>
  )
}

export default VoucherCategoryList

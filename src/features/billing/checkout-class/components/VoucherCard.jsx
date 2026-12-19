import React from "react"
import PillButton from "@/shared/components/ui/buttons/PillButton"
import Badge from "@/shared/components/ui/indicators/Badge"
import { useTimezone } from "@/shared/hooks/useTimezone"
import {
  formatCurrency,
  translateIneligibleReason,
} from "../../utils/checkoutUtils"

const VoucherCard = ({
  voucher,
  category,
  isSelected,
  canUse,
  onToggleVoucher,
  orderAmount,
  t,
}) => {
  const tc = t.billing.checkoutClass
  const { formatDate } = useTimezone()
  const isAvailable = category === "valid"
  const reasonColor =
    category === "expired" || category === "out_of_uses"
      ? "text-red-700 dark:text-red-300"
      : "text-amber-800 dark:text-amber-300"

  return (
    <li className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1 rounded border border-border bg-neutral-50 py-3 px-4 text-foreground first:rounded-t-xl last:rounded-b-xl dark:border-darkBorder dark:bg-[#2B2B2B] dark:text-white">
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <span className="break-words font-semibold">{voucher.code}</span>
          <Badge>
            {voucher.sponsorType === "CatSpeak"
              ? "CATSPEAK"
              : tc.sponsorInstructorBadge}
          </Badge>

          {voucher.isPointRedeemed && (
            <Badge variant="amber">
              {tc.pointVoucherBadge}
              {voucher.redeemedCode && <span>{voucher.redeemedCode}</span>}
            </Badge>
          )}
        </div>

        <div className="text-sm text-secondary dark:text-[#AAAAAA]">
          <p>{voucher.description}</p>
          {voucher.maxDiscountAmount &&
            voucher.discountType?.toLowerCase() === "percentage" && (
              <p>
                {tc.maxDiscountLabel}{" "}
                {formatCurrency(voucher.maxDiscountAmount)}
              </p>
            )}
          <p>
            {tc.expiry}{" "}
            {voucher.isNeverExpired
              ? tc.neverExpires
              : formatDate(voucher.validTo)}
          </p>
          {!isAvailable && (
            <p className={reasonColor}>
              {translateIneligibleReason(voucher, tc, {
                orderAmount,
                category,
              })}
            </p>
          )}
          {isAvailable && voucher.isNotCombineOther && (
            <p className="text-amber-700 dark:text-amber-300">
              {tc.notCombinableHint}
            </p>
          )}
        </div>
      </div>

      {isAvailable && (
        <PillButton
          onClick={() => onToggleVoucher(voucher)}
          disabled={!canUse && !isSelected}
          variant={isSelected ? "secondary" : "primary"}
        >
          {isSelected ? tc.removeVoucherConfirm : tc.use}
        </PillButton>
      )}
    </li>
  )
}

export default VoucherCard

import React from 'react'
import { CheckCircle2, AlertTriangle, XCircle, Clock, TriangleAlert } from 'lucide-react'
import { PillButton } from '@/shared/components/ui/buttons'
import { useTimezone } from '@/shared/hooks/useTimezone'
import { formatCurrency, translateIneligibleReason } from '../../utils/checkoutUtils'

const VoucherCard = ({ voucher, category, isSelected, canUse, onToggleVoucher, orderAmount, t }) => {
  const tc = t.billing.checkoutClass
  const { formatDate } = useTimezone()
  let Icon = CheckCircle2
  let iconColor = 'text-emerald-700 dark:text-emerald-300'
  let bgClass = 'bg-emerald-50 dark:bg-emerald-950/20 border-emerald-200 dark:border-emerald-800/40'

  if (category === 'invalid_class' || category === 'ineligible') {
    Icon = AlertTriangle
    iconColor = 'text-amber-800 dark:text-amber-300'
    bgClass = 'bg-amber-50 dark:bg-amber-950/20 border-amber-200 dark:border-amber-800/40'
  } else if (category === 'expired' || category === 'out_of_uses') {
    Icon = XCircle
    iconColor = 'text-red-700 dark:text-red-300'
    bgClass = 'bg-red-50 dark:bg-rose-950/20 border-red-200 dark:border-rose-900/40'
  }

  return (
    <div className={`p-4 rounded-xl border ${bgClass}`}>
      <div className="flex items-start justify-between">
        <div className="flex gap-3">
          <Icon size={20} className={`${iconColor} shrink-0 mt-0.5`} />
          <div className='space-y-1'>
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="font-semibold text-[#0B1C30] dark:text-white">{voucher.code}</span>
              <span className={`text-xs px-2 py-0.5 rounded-md font-bold ${voucher.sponsorType === 'CatSpeak' ? 'bg-amber-400 text-amber-950' : 'bg-blue-200 text-blue-900 dark:bg-blue-900/40 dark:text-blue-200'}`}>
                {voucher.sponsorType === 'CatSpeak' ? 'CATSPEAK' : tc.sponsorInstructorBadge}
              </span>
              {voucher.isPointRedeemed && (
                <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wide bg-amber-100 text-amber-900 dark:bg-amber-400/20 dark:text-amber-200 border border-amber-200 dark:border-amber-400/30 rounded-md px-1.5 py-0.5">
                  {tc.pointVoucherBadge}
                  {voucher.redeemedCode ? (
                    <span className="font-mono normal-case">{voucher.redeemedCode}</span>
                  ) : null}
                </span>
              )}
            </div>
            <p className="text-sm text-[#5B403E] dark:text-neutral-300">{voucher.description}</p>
            {voucher.maxDiscountAmount && voucher.discountType?.toLowerCase() === 'percentage' && (
              <p className="text-xs text-[#5B403E] dark:text-neutral-300">
                {tc.maxDiscountLabel} {formatCurrency(voucher.maxDiscountAmount)}
              </p>
            )}
            <div className='flex items-center gap-1'>
              <Clock size={12} className="text-[#5B403E] dark:text-neutral-300" />
              <p className="text-xs font-bold text-[#5B403E] dark:text-neutral-300"> {tc.expiry} {voucher.isNeverExpired ? tc.neverExpires : formatDate(voucher.validTo)}</p>
            </div>

            {(category === 'invalid_class' || category === 'ineligible' || category === 'expired' || category === 'out_of_uses') && (
              <div className="mt-2 text-xs flex items-start gap-1">
                <div className='flex items-center gap-1'>
                  <TriangleAlert size={12} className={`${iconColor} shrink-0 mt-0.5`} />
                  <span className={`${iconColor} font-bold`}> {translateIneligibleReason(voucher, tc, { orderAmount, category })}</span>
                </div>
              </div>
            )}

            {category === 'valid' && voucher.isNotCombineOther && (
              <p className="mt-1 text-xs font-semibold text-amber-800 dark:text-amber-300">
                {tc.notCombinableHint}
              </p>
            )}
          </div>
        </div>

        {category === 'valid' && (
          <PillButton
            onClick={() => onToggleVoucher(voucher)}
            disabled={!canUse && !isSelected}
            roundedClass='rounded-xl'
            variant={isSelected ? 'outline' : 'primary'}
          >
            {isSelected ? tc.applied : tc.use}
          </PillButton>
        )}
      </div>
    </div>
  )
}

export default VoucherCard

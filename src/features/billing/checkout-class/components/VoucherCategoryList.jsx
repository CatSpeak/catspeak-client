import React from 'react'
import { AlertTriangle, XCircle } from 'lucide-react'
import VoucherCard from './VoucherCard'
import { isVoucherCombinableWithSelection } from '../../utils/checkoutUtils'

const VoucherCategoryList = ({ title, vouchers, category, selectedVouchers, onToggleVoucher, orderAmount, t }) => {
  const tc = t.billing.checkoutClass
  if (vouchers.length === 0) return null

  let headerColor = 'text-[#111827] dark:text-white'
  if (category === 'invalid_class' || category === 'ineligible') headerColor = 'text-amber-800 dark:text-amber-300'
  if (category === 'expired' || category === 'out_of_uses') headerColor = 'text-red-700 dark:text-red-300'

  return (
    <div className="mb-6">
      <h4 className={`text-sm font-bold mb-3 uppercase flex items-center gap-2 ${headerColor}`}>
        {category === 'invalid_class' || category === 'ineligible' ? <AlertTriangle size={14} /> : category === 'expired' || category === 'out_of_uses' ? <XCircle size={14} /> : null}
        {title} ({vouchers.length} {tc.voucherCountSuffix})
      </h4>
      <div className='space-y-4'>
        {vouchers.map(voucher => {
          const isSelected = selectedVouchers.some(v => v.id === voucher.id)
          const canUse =
            category === 'valid' &&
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
      </div>
    </div>
  )
}

export default VoucherCategoryList

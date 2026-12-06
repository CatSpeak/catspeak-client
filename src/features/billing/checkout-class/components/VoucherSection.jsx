import React, { useState } from 'react'
import { Tag, ChevronDown, Check, Search, Loader2, X } from 'lucide-react'
import TextInput from '@/shared/components/ui/inputs/TextInput'
import Checkbox from '@/shared/components/ui/inputs/Checkbox'
import Popover from '@/shared/components/ui/Popover'
import { useTimezone } from '@/shared/hooks/useTimezone'
import { formatCurrency } from '../../utils/checkoutUtils'
import { LoadingSpinner } from '@/shared/components/ui/indicators'

const PointVoucherBadge = ({ voucher, tc }) => {
  if (!voucher?.isPointRedeemed) return null
  return (
    <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wide bg-amber-100 text-amber-900 dark:bg-amber-400/20 dark:text-amber-200 border border-amber-200 dark:border-amber-400/30 rounded-md px-1.5 py-0.5 whitespace-nowrap">
      <Tag size={10} aria-hidden="true" />
      {tc.pointVoucherBadge}
      {voucher.redeemedCode ? (
        <span className="font-mono normal-case">{voucher.redeemedCode}</span>
      ) : null}
    </span>
  )
}

const VoucherSection = ({
  vouchers, // from availableVouchers
  suggestedTags, // array of strings (codes)
  selectedVouchers,
  onToggleVoucher,
  onRemoveVoucher,
  onOpenModal,
  onApplyCode,
  isApplyingCode = false,
  isLoading,
  t
}) => {
  const tc = t.billing.checkoutClass
  const [search, setSearch] = useState('')
  const [codeInput, setCodeInput] = useState('')
  const [codeError, setCodeError] = useState('')
  const { formatDate } = useTimezone()

  // The dropdown shows all available vouchers
  const validVouchers = vouchers || []
  const suggestedVouchers = validVouchers.filter(v => (suggestedTags || []).includes(v.code))
  const selectedNonCombinable = selectedVouchers.some(v => v.isNotCombineOther)

  const filteredVouchers = validVouchers.filter(v =>
    v.code.toLowerCase().includes(search.toLowerCase()) ||
    v.title.toLowerCase().includes(search.toLowerCase())
  )

  const handleToggle = (voucher) => {
    // If already selected, we can unselect
    // If not selected, only select if we have less than 2 and it can be combined
    const isSelected = selectedVouchers.some(v => v.id === voucher.id)
    if (!isSelected && (selectedVouchers.length >= 2 || selectedNonCombinable || (voucher.isNotCombineOther && selectedVouchers.length > 0))) {
      return
    }
    onToggleVoucher(voucher)
  }

  const handleApplyCode = async () => {
    const code = codeInput.trim()
    if (!code) {
      setCodeError(tc.manualCodeEmpty)
      return
    }
    if (typeof onApplyCode !== 'function') return
    setCodeError('')
    const result = await onApplyCode(code)
    if (result?.success) {
      setCodeInput('')
    } else {
      setCodeError(result?.message || tc.ineligible)
    }
  }

  const renderDropdownContent = (close) => (
    <div className="w-[340px] bg-white dark:bg-[#1A1A1A] border border-border dark:border-[#3F3F3F] rounded-xl shadow-lg flex flex-col max-h-[400px]">
      <div className="p-3 border-b border-border dark:border-[#3F3F3F]">
        <TextInput
          icon={Search}
          placeholder={tc.searchVoucher}
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>
      <div className="overflow-y-auto flex-1">
        {filteredVouchers.map(voucher => {
          const isSelected = selectedVouchers.some(v => v.id === voucher.id)
          const isDisabled =
            !isSelected &&
            (selectedVouchers.length >= 2 ||
              selectedNonCombinable ||
              (voucher.isNotCombineOther && selectedVouchers.length > 0))

          return (
            <div
              key={voucher.id}
              className={`p-3 border-b border-border dark:border-[#3F3F3F] flex items-start gap-3 cursor-pointer last:border-0 ${isDisabled ? 'opacity-50 cursor-not-allowed' : 'hover:bg-gray-50 dark:hover:bg-[#272727]'}`}
              onClick={() => !isDisabled && handleToggle(voucher)}
            >
              <div className="mt-0.5">
                <Checkbox
                  checked={isSelected}
                  onChange={() => { }}
                  disabled={isDisabled}
                />
              </div>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-1.5">
                  <p className="font-bold text-sm text-[#111827] dark:text-white">{voucher.code}</p>
                  <PointVoucherBadge voucher={voucher} tc={tc} />
                </div>
                <p className="text-xs text-gray-600 dark:text-gray-300 mt-1">{voucher.title}</p>
                {voucher.maxDiscountAmount && voucher.discountType?.toLowerCase() === 'percentage' && (
                  <p className="text-xs text-gray-600 dark:text-gray-300 mt-1">{tc.maxDiscount} {formatCurrency(voucher.maxDiscountAmount)}</p>
                )}
                <p className="text-xs text-gray-600 dark:text-gray-300 mt-1">{tc.expiry} {voucher.isNeverExpired ? tc.neverExpires : formatDate(voucher.validTo)}</p>
                {isDisabled && !isSelected && (voucher.isNotCombineOther || selectedNonCombinable) && (
                  <p className="text-[11px] font-semibold text-amber-700 dark:text-amber-300 mt-1">{tc.notCombinableHint}</p>
                )}
              </div>
            </div>
          )
        })}
      </div>
      <div className="p-3 border-t border-border dark:border-[#3F3F3F] text-center shrink-0">
        <button
          onClick={(e) => {
            e.stopPropagation();
            close();
            onOpenModal();
          }}
          className="text-[#B20000] dark:text-red-400 text-sm font-semibold hover:underline"
        >
          {tc.viewAllOffers}
        </button>
      </div>
    </div>
  )

  const manualCodeEntry = (
    <div className="space-y-1.5">
      <label htmlFor="voucher-code-input" className="block text-xs font-bold text-[#111827] dark:text-white">
        {tc.manualCodeLabel}
      </label>
      <div className="flex items-stretch gap-2">
        <TextInput
          id="voucher-code-input"
          value={codeInput}
          onChange={(e) => {
            setCodeInput(e.target.value)
            if (codeError) setCodeError('')
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault()
              handleApplyCode()
            }
          }}
          placeholder={tc.manualCodePlaceholder}
          className="h-11 text-sm font-mono"
          containerClassName="flex-1 min-w-0"
          error={codeError || undefined}
          aria-label={tc.manualCodeLabel}
          autoComplete="off"
          spellCheck={false}
        />
        <button
          type="button"
          onClick={handleApplyCode}
          disabled={isApplyingCode || !codeInput.trim()}
          className="inline-flex items-center justify-center gap-1.5 h-11 px-4 rounded-xl bg-[#B20000] hover:bg-[#990011] dark:bg-[#B20000] text-white text-sm font-semibold transition-colors disabled:opacity-50 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B20000]/50 shrink-0"
        >
          {isApplyingCode ? <Loader2 size={14} className="animate-spin" aria-hidden="true" /> : <Check size={14} aria-hidden="true" />}
          <span>{isApplyingCode ? tc.applyingCode : tc.applyCode}</span>
        </button>
      </div>
      <p className="text-[11px] text-gray-500 dark:text-gray-400 leading-relaxed">{tc.manualCodeHint}</p>
    </div>
  )

  // If there are selected vouchers, show the "Applied" state
  if (selectedVouchers.length > 0) {
    return (
      <div className="space-y-4">
        <div className="flex items-center justify-between mb-1">
          <h3 className="font-bold text-[#111827] dark:text-white">{tc.voucherCode}</h3>
          {isLoading && <Loader2 size={16} className="animate-spin text-[#B20000] dark:text-red-400" />}
        </div>
        <div className="bg-emerald-50 dark:bg-emerald-950/20 border border-emerald-200 dark:border-emerald-800/40 rounded-xl p-4">
          <div className="flex justify-between items-start mb-4">
            <div className="flex items-center gap-2 text-emerald-700 dark:text-emerald-300 font-bold mt-0.5">
              <Check size={18} />
              <span>{tc.appliedCount.replace('{{count}}', selectedVouchers.length)}</span>
            </div>
          </div>

          <div className="space-y-3">
            {selectedVouchers.map(voucher => (
              <div key={voucher.id} className="flex justify-between items-start gap-3 text-sm">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="font-bold text-[#111827] dark:text-white">{voucher.code}</span>
                    <span className="text-gray-600 dark:text-gray-300">({voucher.sponsorType === 'CatSpeak' ? 'CatSpeak' : tc.sponsorInstructor})</span>
                    <PointVoucherBadge voucher={voucher} tc={tc} />
                  </div>
                  {voucher.isNotCombineOther && (
                    <p className="text-[11px] text-amber-700 dark:text-amber-300 mt-0.5">{tc.notCombinableHint}</p>
                  )}
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span className="text-[#111827] dark:text-white">
                    - {voucher.discountType?.toLowerCase() === 'percentage' ? `${voucher.discountValue}%` : `${voucher.discountValue / 1000}k`}
                  </span>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      onRemoveVoucher(voucher);
                    }}
                    className="text-gray-500 hover:text-[#B20000] dark:text-gray-300 dark:hover:text-red-400 transition-colors p-1 -m-1 rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B20000]/50"
                    aria-label={`${tc.removeVoucherConfirm || tc.removeVoucherTitle || 'Remove'} ${voucher.code}`}
                    title={`${tc.removeVoucherConfirm || tc.removeVoucherTitle || 'Remove'} ${voucher.code}`}
                  >
                    <X size={16} aria-hidden="true" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
        {manualCodeEntry}
      </div>
    )
  }

  // Default state: no vouchers selected
  return (
    <div className="space-y-4">
      <h3 className="font-bold text-[#111827] dark:text-white">{tc.voucherCode}</h3>

      {manualCodeEntry}

      {isLoading ? (
        <LoadingSpinner />
      ) : (
        <div>
          {/* Suggested Tags */}
          {suggestedVouchers.length > 0 && (
            <div className="flex flex-wrap gap-2 mb-3">
              {suggestedVouchers.map(voucher => (
                <button
                  key={voucher.id}
                  onClick={() => handleToggle(voucher)}
                  className="inline-flex items-center gap-1 px-3 py-1.5 border border-emerald-200 dark:border-emerald-800/40 text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/30 rounded-full text-xs font-semibold hover:bg-emerald-100 dark:hover:bg-emerald-900/40 transition-colors whitespace-nowrap"
                >
                  <Tag size={12} />
                  {voucher.code}
                </button>
              ))}
            </div>
          )}

          {validVouchers.length > 0 ? (
            <Popover
              placement="top-right"
              triggerClassName="w-full flex-1"
              trigger={
                <div className="w-full flex items-center justify-between p-3 border border-border dark:border-[#3F3F3F] rounded-xl text-sm bg-[#f3f3f3] dark:bg-[#242424] hover:bg-[#e5e5e5] dark:hover:bg-[#2c2c2c] transition-colors">
                  <span className="flex items-center gap-2 text-[#B20000] dark:text-red-400 font-semibold">
                    <Tag size={16} /> {tc.selectFromMyVouchers}
                  </span>
                  <ChevronDown size={16} className="text-gray-600 dark:text-gray-300" />
                </div>
              }
              content={renderDropdownContent}
            />
          ) : (
            <div className="p-4 border border-border dark:border-[#3F3F3F] rounded-xl text-center bg-[#f3f3f3] dark:bg-[#242424]">
              <p className="text-sm text-gray-600 dark:text-gray-300 mb-2">{tc.noVouchersForClass}</p>
              <button
                onClick={onOpenModal}
                className="text-[#B20000] dark:text-red-400 text-sm font-semibold hover:underline"
              >
                {tc.viewAllOffers}
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  )
}

export default VoucherSection

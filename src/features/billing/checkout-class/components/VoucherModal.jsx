import React, { useState } from 'react'
import { Search, Tag, Check, Loader2 } from 'lucide-react'
import Modal from '@/shared/components/ui/Modal'
import TextInput from '@/shared/components/ui/inputs/TextInput'
import VoucherCategoryList from './VoucherCategoryList'

const VoucherModal = ({
  isOpen,
  onClose,
  voucherData,
  selectedVouchers = [],
  onToggleVoucher,
  onApplyCode,
  isApplyingCode = false,
  orderAmount,
  t
}) => {
  const tc = t.billing.checkoutClass
  const [search, setSearch] = useState('')
  const [codeInput, setCodeInput] = useState('')
  const [codeError, setCodeError] = useState('')

  if (!isOpen) return null

  const filterBySearch = (list) => {
    if (!list) return []
    if (!search) return list
    return list.filter(v =>
      (v.code && v.code.toLowerCase().includes(search.toLowerCase())) ||
      (v.title && v.title.toLowerCase().includes(search.toLowerCase()))
    )
  }

  // Categorize vouchers based on API response structure
  const validVouchers = filterBySearch(voucherData?.availableVouchers)
  const invalidForClass = filterBySearch(voucherData?.notApplicableForClass)
  const ineligible = filterBySearch(voucherData?.notEligible)
  const expired = filterBySearch(voucherData?.expired)
  const outOfUses = filterBySearch(voucherData?.exhausted)

  const isAllEmpty = validVouchers.length === 0 && invalidForClass.length === 0 && ineligible.length === 0 && expired.length === 0 && outOfUses.length === 0
  const selectedNonCombinable = selectedVouchers.some(v => v.isNotCombineOther)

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

  return (
    <Modal
      open={isOpen}
      onClose={onClose}
      className="w-full max-w-2xl"
      title={tc.myOffers}
      headerClassName="p-4 border-b border-border flex justify-between items-center shrink-0"
      subHeader={
        <TextInput
          icon={Search}
          placeholder={tc.searchOffers}
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          containerClassName="w-full"
          aria-label={tc.searchOffers}
        />
      }
      subHeaderClassName="p-4 border-b border-border shrink-0"
      bodyClassName="p-4 flex-1 overflow-y-auto !mb-0"
    >
      <div className="mb-5 rounded-2xl border border-border dark:border-[#3F3F3F] bg-gray-50/60 dark:bg-[#232323] p-3.5 space-y-1.5">
        <label htmlFor="modal-voucher-code-input" className="block text-xs font-bold text-[#111827] dark:text-white">
          {tc.manualCodeLabel}
        </label>
        <div className="flex items-stretch gap-2">
          <TextInput
            id="modal-voucher-code-input"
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
            className="inline-flex items-center justify-center gap-1.5 h-11 px-4 rounded-xl bg-[#B20000] hover:bg-[#990011] text-white text-sm font-semibold transition-colors disabled:opacity-50 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B20000]/50 shrink-0"
          >
            {isApplyingCode ? <Loader2 size={14} className="animate-spin" aria-hidden="true" /> : <Check size={14} aria-hidden="true" />}
            <span>{isApplyingCode ? tc.applyingCode : tc.applyCode}</span>
          </button>
        </div>
        <p className="text-[11px] text-gray-500 dark:text-gray-400 leading-relaxed">{tc.manualCodeHint}</p>
      </div>

      {selectedNonCombinable && (
        <div role="note" className="mb-4 flex items-start gap-2 rounded-xl border border-amber-200 dark:border-amber-800/40 bg-amber-50 dark:bg-amber-950/20 px-3 py-2 text-xs font-semibold text-amber-800 dark:text-amber-300">
          <Tag size={13} className="shrink-0 mt-0.5" aria-hidden="true" />
          <span>{tc.notCombinableHint}</span>
        </div>
      )}

      {isAllEmpty ? (
        <div className="text-center py-12">
          <div className="w-16 h-16 bg-blue-50 dark:bg-blue-950/40 rounded-full flex items-center justify-center mx-auto mb-4 text-blue-800 dark:text-blue-300">
            <Tag size={24} />
          </div>
          <h3 className="font-bold text-[#111827] dark:text-white mb-2">{tc.noOffersTitle}</h3>
          <p className="text-sm text-gray-600 dark:text-gray-300 max-w-xs mx-auto">
            {tc.noOffersDesc}
          </p>
        </div>
      ) : (
        <>
          <VoucherCategoryList title={tc.categoryValid} vouchers={validVouchers} category="valid" selectedVouchers={selectedVouchers} onToggleVoucher={onToggleVoucher} orderAmount={orderAmount} t={t} />
          <VoucherCategoryList title={tc.categoryInvalidClass} vouchers={invalidForClass} category="invalid_class" selectedVouchers={selectedVouchers} onToggleVoucher={onToggleVoucher} orderAmount={orderAmount} t={t} />
          <VoucherCategoryList title={tc.categoryIneligible} vouchers={ineligible} category="ineligible" selectedVouchers={selectedVouchers} onToggleVoucher={onToggleVoucher} orderAmount={orderAmount} t={t} />
          <VoucherCategoryList title={tc.categoryExpired} vouchers={expired} category="expired" selectedVouchers={selectedVouchers} onToggleVoucher={onToggleVoucher} orderAmount={orderAmount} t={t} />
          <VoucherCategoryList title={tc.categoryExhausted} vouchers={outOfUses} category="out_of_uses" selectedVouchers={selectedVouchers} onToggleVoucher={onToggleVoucher} orderAmount={orderAmount} t={t} />
        </>
      )}
    </Modal>
  )
}

export default VoucherModal

import React, { useState } from "react"
import { Tag } from "lucide-react"
import Modal from "@/shared/components/ui/Modal"
import EmptyState from "@/shared/components/ui/indicators/EmptyState"
import PillButton from "@/shared/components/ui/buttons/PillButton"
import SearchInput from "@/shared/components/ui/inputs/SearchInput"
import TextInput from "@/shared/components/ui/inputs/TextInput"
import VoucherCategoryList from "./VoucherCategoryList"

const VoucherModal = ({
  isOpen,
  onClose,
  voucherData,
  selectedVouchers = [],
  onToggleVoucher,
  onApplyCode,
  isApplyingCode = false,
  orderAmount,
  t,
}) => {
  const tc = t.billing.checkoutClass
  const [search, setSearch] = useState("")
  const [codeInput, setCodeInput] = useState("")
  const [codeError, setCodeError] = useState("")

  if (!isOpen) return null

  const filterBySearch = (list) => {
    if (!list) return []
    if (!search) return list
    return list.filter(
      (v) =>
        (v.code && v.code.toLowerCase().includes(search.toLowerCase())) ||
        (v.title && v.title.toLowerCase().includes(search.toLowerCase())),
    )
  }

  // Categorize vouchers based on API response structure
  const validVouchers = filterBySearch(voucherData?.availableVouchers)
  const invalidForClass = filterBySearch(voucherData?.notApplicableForClass)
  const ineligible = filterBySearch(voucherData?.notEligible)
  const expired = filterBySearch(voucherData?.expired)
  const outOfUses = filterBySearch(voucherData?.exhausted)

  const isAllEmpty =
    validVouchers.length === 0 &&
    invalidForClass.length === 0 &&
    ineligible.length === 0 &&
    expired.length === 0 &&
    outOfUses.length === 0

  const handleApplyCode = async () => {
    if (isApplyingCode) return
    const code = codeInput.trim()
    if (!code) {
      setCodeError(tc.manualCodeEmpty)
      return
    }
    if (typeof onApplyCode !== "function") return
    setCodeError("")
    const result = await onApplyCode(code)
    if (result?.success) {
      setCodeInput("")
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
      headerClassName="pl-4 pr-1 py-2 flex justify-between items-center shrink-0"
      subHeader={
        <SearchInput
          placeholder={tc.searchOffers}
          value={search}
          onChange={setSearch}
          searchLabel={tc.searchOffers}
          aria-label={tc.searchOffers}
        />
      }
      subHeaderClassName="p-4 pt-0 shrink-0"
      bodyClassName="px-4 flex-1 overflow-y-auto !mb-0"
    >
      <div className="mb-4">
        <TextInput
          id="modal-voucher-code-input"
          label={tc.manualCodeLabel}
          value={codeInput}
          onChange={(e) => {
            setCodeInput(e.target.value)
            if (codeError) setCodeError("")
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault()
              handleApplyCode()
            }
          }}
          placeholder={tc.manualCodePlaceholder}
          variant="rounded"
          helperText={tc.manualCodeHint}
          error={codeError || undefined}
          autoComplete="off"
          spellCheck={false}
        />
        <div className="flex justify-end">
          <PillButton
            onClick={handleApplyCode}
            disabled={!codeInput.trim()}
            loading={isApplyingCode}
            loadingText={tc.applyingCode}
          >
            {tc.applyCode}
          </PillButton>
        </div>
      </div>

      {isAllEmpty ? (
        <EmptyState
          icon={Tag}
          title={tc.noOffersTitle}
          description={tc.noOffersDesc}
        />
      ) : (
        <>
          <VoucherCategoryList
            title={tc.categoryValid}
            vouchers={validVouchers}
            category="valid"
            selectedVouchers={selectedVouchers}
            onToggleVoucher={onToggleVoucher}
            orderAmount={orderAmount}
            t={t}
          />
          <VoucherCategoryList
            title={tc.categoryInvalidClass}
            vouchers={invalidForClass}
            category="invalid_class"
            selectedVouchers={selectedVouchers}
            onToggleVoucher={onToggleVoucher}
            orderAmount={orderAmount}
            t={t}
          />
          <VoucherCategoryList
            title={tc.categoryIneligible}
            vouchers={ineligible}
            category="ineligible"
            selectedVouchers={selectedVouchers}
            onToggleVoucher={onToggleVoucher}
            orderAmount={orderAmount}
            t={t}
          />
          <VoucherCategoryList
            title={tc.categoryExpired}
            vouchers={expired}
            category="expired"
            selectedVouchers={selectedVouchers}
            onToggleVoucher={onToggleVoucher}
            orderAmount={orderAmount}
            t={t}
          />
          <VoucherCategoryList
            title={tc.categoryExhausted}
            vouchers={outOfUses}
            category="out_of_uses"
            selectedVouchers={selectedVouchers}
            onToggleVoucher={onToggleVoucher}
            orderAmount={orderAmount}
            t={t}
          />
        </>
      )}
    </Modal>
  )
}

export default VoucherModal

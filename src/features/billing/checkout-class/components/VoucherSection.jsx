import React, { forwardRef, useId, useState } from "react"
import {
  AnimatePresence,
  motion as Motion,
  useReducedMotion,
} from "framer-motion"
import { M3_MOTION } from "@/shared/constants/motion"
import { Plus, X } from "lucide-react"
import Label from "@/shared/components/ui/Label"
import LoadingSpinner from "@/shared/components/ui/indicators/LoadingSpinner"
import IconButton from "@/shared/components/ui/buttons/IconButton"
import PillButton from "@/shared/components/ui/buttons/PillButton"
import TextInput from "@/shared/components/ui/inputs/TextInput"
import { formatCurrency } from "../../utils/checkoutUtils"

const VoucherRow = forwardRef(function VoucherRow(
  { voucher, tc, children, animation },
  ref,
) {
  return (
    <Motion.li
      ref={ref}
      {...animation}
      className={`flex ${voucher.isNotCombineOther ? "min-h-[72px]" : "min-h-14"} flex-col justify-center rounded border border-border bg-white pl-4 pr-1 text-foreground first:rounded-t-xl last:rounded-b-xl dark:border-darkBorder dark:bg-[#1A1A1A] dark:text-white`}
    >
      <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-0 py-1">
        <div className="min-w-0 flex-1">
          <span className="break-words">{voucher.code}</span>
          {voucher.isNotCombineOther && (
            <p className="text-sm text-amber-700 dark:text-amber-300">
              {tc.notCombinableHint}
            </p>
          )}
        </div>
        <div className="ml-auto flex shrink-0 items-center gap-1">
          <span className="text-xs tabular-nums text-secondary dark:text-[#AAAAAA]">
            {tc.voucherOfferValue.replace(
              "{{amount}}",
              formatCurrency(voucher.discountAmount),
            )}
          </span>
          {children}
        </div>
      </div>
    </Motion.li>
  )
})

const VoucherSection = ({
  recommendedVouchers = [],
  selectedVouchers,
  onToggleVoucher,
  onRemoveVoucher,
  onOpenModal,
  onApplyCode,
  isApplyingCode = false,
  isLoading,
  t,
}) => {
  const tc = t.billing.checkoutClass
  const reduceMotion = useReducedMotion()
  const layoutMotion = {
    layout: reduceMotion ? false : "position",
    transition: reduceMotion
      ? { duration: 0 }
      : {
          opacity: M3_MOTION.standard.effects.fast,
          layout: M3_MOTION.standard.spatial.fast,
        },
  }
  const animation = {
    ...layoutMotion,
    initial: { opacity: 0 },
    animate: { opacity: 1 },
    exit: { opacity: 0, pointerEvents: "none" },
  }
  const inputId = useId()
  const [codeInput, setCodeInput] = useState("")
  const [codeError, setCodeError] = useState("")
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

  const manualCodeEntry = (
    <Motion.div {...layoutMotion}>
      <Label htmlFor={inputId} className="mb-1 block px-1">
        {tc.manualCodeLabel}
      </Label>
      <TextInput
        id={inputId}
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
        variant="rounded"
        placeholder={tc.manualCodePlaceholder}
        error={codeError || undefined}
        helperText={tc.manualCodeHint}
        autoComplete="off"
        spellCheck={false}
      />

      <div className="mt-4 flex flex-wrap justify-end gap-2">
        <PillButton variant="secondary" onClick={onOpenModal}>
          {tc.viewAllOffers}
        </PillButton>
        <PillButton
          onClick={handleApplyCode}
          disabled={!codeInput.trim()}
          loading={isApplyingCode}
          loadingIndicator={<LoadingSpinner decorative size="h-5 w-5" className="inline-flex shrink-0" iconClassName="!text-current" showTrack={false} />}
          loadingText={tc.applyingCode}
        >
          {tc.applyCode}
        </PillButton>
      </div>
    </Motion.div>
  )

  return (
    <section className="flex flex-col gap-4">
      <Motion.div {...layoutMotion}>
        <Label as="h2" className="mb-1 block px-1">
          {tc.appliedVouchers}
        </Label>
        <ul className="relative flex min-h-14 flex-col gap-1">
          <AnimatePresence initial={false} mode="popLayout">
            {selectedVouchers.length === 0 && (
              <Motion.li
                key="empty"
                {...animation}
                className="flex min-h-14 items-center justify-center rounded-xl border border-border bg-white px-4 text-center text-sm italic text-secondary dark:border-darkBorder dark:bg-[#1A1A1A] dark:text-[#AAAAAA]"
              >
                {tc.noAppliedVouchers}
              </Motion.li>
            )}
            {selectedVouchers.map((voucher) => (
              <VoucherRow
                key={voucher.id}
                voucher={voucher}
                tc={tc}
                animation={animation}
              >
                <IconButton
                  variant="ghost"
                  onClick={() => onRemoveVoucher(voucher)}
                  aria-label={tc.removeVoucherConfirm + " " + voucher.code}
                  title={tc.removeVoucherConfirm + " " + voucher.code}
                >
                  <X aria-hidden="true" />
                </IconButton>
              </VoucherRow>
            ))}
          </AnimatePresence>
        </ul>
      </Motion.div>

      <Motion.div
        {...layoutMotion}
        layout={isLoading ? false : layoutMotion.layout}
      >
        <Label as="h2" className="mb-1 block px-1">
          {tc.recommendedVoucher}
        </Label>
        <ul className="relative flex min-h-14 flex-col gap-1">
          <AnimatePresence initial={false} mode="popLayout">
            {isLoading && (
              <Motion.li
                key="loading"
                {...animation}
                layout={false}
                className="flex min-h-14 items-center justify-center rounded-xl border border-border bg-white px-4 text-sm text-secondary dark:border-darkBorder dark:bg-[#1A1A1A] dark:text-[#AAAAAA]"
              >
                <span role="status" className="flex items-center gap-2">
                    <svg
                      aria-hidden="true"
                      className="h-5 w-5 shrink-0 motion-safe:animate-spin motion-safe:[animation-duration:1.4s]"
                    viewBox="0 0 40 40"
                    fill="none"
                  >
                    <circle
                      cx="20"
                      cy="20"
                      r="16"
                      stroke="currentColor"
                      strokeWidth="4"
                      strokeLinecap="round"
                        pathLength="100"
                        strokeDasharray="65 35"
                      >
                        {reduceMotion === false && (
                          <>
                            <animate
                              attributeName="stroke-dasharray"
                              values="1 99;75 25;1 99"
                              dur="1.4s"
                              repeatCount="indefinite"
                              calcMode="spline"
                              keyTimes="0;0.5;1"
                              keySplines="0.4 0 0.2 1;0.4 0 0.2 1"
                            />
                            <animate
                              attributeName="stroke-dashoffset"
                              values="0;-10;-100"
                              dur="1.4s"
                              repeatCount="indefinite"
                              calcMode="spline"
                              keyTimes="0;0.5;1"
                              keySplines="0.4 0 0.2 1;0.4 0 0.2 1"
                            />
                          </>
                        )}
                      </circle>
                  </svg>
                  {tc.loadingVouchers}
                </span>
              </Motion.li>
            )}
            {!isLoading && recommendedVouchers.length === 0 && (
              <Motion.li
                key="empty"
                {...animation}
                className="flex min-h-14 items-center justify-center rounded-xl border border-border bg-white px-4 text-center text-sm italic text-secondary dark:border-darkBorder dark:bg-[#1A1A1A] dark:text-[#AAAAAA]"
              >
                {tc.noRecommendedVouchers}
              </Motion.li>
            )}
            {recommendedVouchers.map((voucher) => (
              <VoucherRow
                key={voucher.id}
                voucher={voucher}
                tc={tc}
                animation={animation}
              >
                <IconButton
                  variant="ghost"
                  onClick={() => onToggleVoucher(voucher)}
                  aria-label={tc.applyCode + " " + voucher.code}
                  title={tc.applyCode + " " + voucher.code}
                >
                  <Plus aria-hidden="true" />
                </IconButton>
              </VoucherRow>
            ))}
          </AnimatePresence>
        </ul>
      </Motion.div>

      {manualCodeEntry}
    </section>
  )
}

export default VoucherSection

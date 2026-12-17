import React, { useState } from "react";
import VoucherSection from "./VoucherSection";
import { PillButton } from "@/shared/components/ui/buttons";
import {
  formatCurrency,
  calculateVoucherDiscountsSequential,
} from "../../utils/checkoutUtils";
import ConfirmationModal from "@/shared/components/ui/ConfirmationModal";
import { AlertTriangle, ChevronDown, ChevronUp, Wallet } from "lucide-react";
import PaymentMethodSelector from "../../checkout/components/PaymentMethodSelector";
import { isPresentmentCurrencyStale } from "../../utils/fxFormatting";
import { computeSplitTender, resolveWalletPromoLots } from "../../utils/billingMath";

const PROVIDER_NAME_BY_ID = {
  payos: "PayOS",
  momo: "MoMo",
  paypal: "PayPal",
  stripe: "Stripe",
};

const OrderSummary = ({
  // className,
  unitPrice,
  learnersCount,
  vouchers,
  suggestedTags,
  selectedVouchers,
  onToggleVoucher,
  onRemoveVoucher,
  onApplyCode,
  isApplyingCode,
  onOpenModal,
  onCheckout,
  isProcessing,
  isVoucherLoading,
  wallet,
  useWallet = false,
  onToggleWallet,
  selectedProvider = "PayOS",
  onProviderChange,
  selectedCurrency,
  onCurrencyChange,
  fxRates = [],
  language = "vi",
  activeStep: controlledActiveStep,
  onStepChange,
  t,
}) => {
  const tc = t.billing.checkoutClass;
  const tw = t.billing.wallet || {};
  const payosT = t.billing.payos || {};
  const acc = tc.accordion || {};
  const [voucherToRemove, setVoucherToRemove] = useState(null);
  const [internalStep, setInternalStep] = useState(1);
  const activeStep = controlledActiveStep ?? internalStep;
  const setActiveStep = (step) => {
    if (typeof onStepChange === "function") {
      onStepChange(step);
    } else {
      setInternalStep(step);
    }
  };

  const subtotal = unitPrice * learnersCount;

  // CS-14: sequential application, exactly like the instructor service.
  const { details: discountDetails, totalDiscount } =
    calculateVoucherDiscountsSequential(selectedVouchers, subtotal);
  const totalPayment = Math.max(0, subtotal - totalDiscount);

  // Split-tender preview using pure billingMath contract (`computeSplitTender`).
  const walletBalance = Math.max(
    0,
    Number(wallet?.paidBalanceVnd || 0) + Number(wallet?.promoBalanceVnd || 0),
  );
  const walletDisabled = Boolean(wallet?.isFrozen) || walletBalance <= 0;
  const applyWallet = Boolean(useWallet) && !walletDisabled;
  const splitTender = computeSplitTender(
    totalPayment,
    resolveWalletPromoLots(wallet),
    Math.max(0, Number(wallet?.paidBalanceVnd || 0)),
    applyWallet,
    false,
  );
  const walletApplied = splitTender.promoUsedVnd + splitTender.paidUsedVnd;
  const gatewayDue = splitTender.gatewayDueVnd;

  // Minor R2: a stale FX snapshot for the currency PayPal would settle in must
  // block the gateway leg; picking a fresh currency (USD <-> JPY) or another
  // provider restores checkout without waiting for a new rate.
  // Only the gateway leg settles through PayPal — when wallet balance covers
  // the whole order (gatewayDue === 0) a stale FX snapshot is irrelevant.
  const isPaypalFxStale =
    gatewayDue > 0 &&
    selectedProvider === "PayPal" &&
    isPresentmentCurrencyStale(fxRates, selectedCurrency);
  const isCheckoutBlocked = isProcessing || isPaypalFxStale;

  const step1Summary = [
    (acc.seatsSummary || "{{count}} seat(s)").replace("{{count}}", String(learnersCount)),
    totalDiscount > 0
      ? (acc.discountSummary || "-{{amount}}").replace(
          "{{amount}}",
          formatCurrency(totalDiscount),
        )
      : null,
    totalPayment === 0 ? tc.free : formatCurrency(totalPayment),
  ]
    .filter(Boolean)
    .join(" · ");

  const step2Summary = wallet?.isFrozen
    ? acc.walletFrozenSummary || tw.frozenTitle || "Wallet frozen"
    : applyWallet && walletApplied > 0
      ? (acc.walletAppliedSummary || "Wallet: -{{amount}}").replace(
          "{{amount}}",
          formatCurrency(walletApplied),
        )
      : (acc.walletUnusedSummary || "No wallet · {{amount}} due").replace(
          "{{amount}}",
          gatewayDue === 0 ? tc.free : formatCurrency(gatewayDue),
        );

  const step3Summary =
    gatewayDue === 0
      ? tc.free
      : `${selectedProvider} · ${formatCurrency(gatewayDue)}`;

  const renderAccordionHeader = (stepNumber, title, summary) => {
    const isExpanded = activeStep === stepNumber;
    return (
      <button
        type="button"
        data-testid={`checkout-accordion-step-${stepNumber}`}
        aria-expanded={isExpanded}
        aria-controls={`checkout-accordion-panel-${stepNumber}`}
        onClick={() => setActiveStep(stepNumber)}
        className={`flex w-full min-h-[44px] items-center justify-between gap-3 rounded-xl border p-3 text-left transition-colors lg:hidden ${
          isExpanded
            ? "border-[#BE0015] bg-[#FFF5F5] text-[#111827] dark:border-red-500 dark:bg-rose-950/20 dark:text-white"
            : "border-border bg-[#FAFAFA] text-[#111827] hover:border-gray-300 dark:border-[#3F3F3F] dark:bg-[#242424] dark:text-white dark:hover:border-neutral-500"
        }`}
      >
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-bold leading-tight">
            {stepNumber}. {title}
          </span>
          {!isExpanded && summary ? (
            <span
              data-testid={`checkout-accordion-summary-${stepNumber}`}
              className="mt-0.5 block truncate text-xs text-gray-600 dark:text-neutral-300"
            >
              {summary}
            </span>
          ) : null}
        </span>
        {isExpanded ? (
          <ChevronUp aria-hidden="true" className="h-4 w-4 shrink-0" />
        ) : (
          <ChevronDown aria-hidden="true" className="h-4 w-4 shrink-0" />
        )}
      </button>
    );
  };

  return (
    <div className="bg-white dark:bg-[#1A1A1A] rounded-xl shadow-faq-card border border-border dark:border-[#3F3F3F] p-4 sm:p-6 sticky top-24 space-y-4">
      <h2 className="text-xl font-bold text-[#111827] dark:text-white">{tc.orderSummary}</h2>

      {/* Step 1: Order, Seats & Vouchers */}
      {renderAccordionHeader(
        1,
        acc.step1Title || "Order, Seats & Vouchers",
        step1Summary,
      )}
      <div
        id="checkout-accordion-panel-1"
        data-testid="checkout-accordion-panel-1"
        className={activeStep === 1 ? "block space-y-4" : "hidden lg:block space-y-4"}
      >
        <div className="space-y-4 text-sm">
          <div className="flex justify-between text-gray-600 dark:text-gray-300">
            <span>{tc.unitPrice}</span>
            <span className="text-[#111827] dark:text-white">
              {unitPrice === 0
                ? tc.free
                : `${formatCurrency(unitPrice)} ${tc.perPerson}`}
            </span>
          </div>
          <div className="flex justify-between text-gray-600 dark:text-gray-300">
            <span>{tc.learnerCount}</span>
            <span className="text-[#111827] dark:text-white">{learnersCount}</span>
          </div>
        </div>

        <div className="border-border dark:border-[#3F3F3F] border" />

        <div className="space-y-4">
          <div className="flex justify-between font-bold text-[#111827] dark:text-white">
            <span>{tc.subtotal}</span>
            <span>{subtotal === 0 ? tc.free : formatCurrency(subtotal)}</span>
          </div>

          {discountDetails.map((voucher) => (
            <div key={voucher.id} className="flex justify-between text-emerald-700 dark:text-emerald-300">
              <div className="flex flex-col">
                <span>
                  {tc.discount} ({voucher.code})
                </span>
                {voucher.maxDiscountAmount &&
                  voucher.discountType?.toLowerCase() === "percentage" && (
                    <span className="text-xs">
                      {tc.maxDiscount} {formatCurrency(voucher.maxDiscountAmount)}
                    </span>
                  )}
              </div>
              <span>-{formatCurrency(voucher.discountAmount)}</span>
            </div>
          ))}

          <div className="flex justify-between text-gray-600 dark:text-neutral-300">
            <span>{tc.tuition}</span>
            <span>
              {totalPayment === 0 ? tc.free : formatCurrency(totalPayment)}
            </span>
          </div>
        </div>

        {unitPrice !== 0 && (
          <>
            <div className="border-border dark:border-[#3F3F3F] border" />

            <VoucherSection
              vouchers={vouchers}
              suggestedTags={suggestedTags}
              selectedVouchers={selectedVouchers}
              onToggleVoucher={onToggleVoucher}
              onRemoveVoucher={setVoucherToRemove}
              onApplyCode={onApplyCode}
              isApplyingCode={isApplyingCode}
              onOpenModal={onOpenModal}
              isLoading={isVoucherLoading}
              t={t}
            />
          </>
        )}

        <div className="border-border dark:border-[#3F3F3F] border" />

        <div>
          <div className="flex justify-between items-end mb-1">
            <span className="font-bold text-[#111827] dark:text-white">{tc.totalPayment}</span>
            <span className="text-2xl font-bold text-[#B20000] dark:text-red-400">
              {totalPayment === 0 ? tc.free : formatCurrency(totalPayment)}
            </span>
          </div>
          {totalDiscount > 0 && (
            <p className="text-right text-sm text-emerald-700 dark:text-emerald-300">
              {tc.youSaved.replace("{{amount}}", formatCurrency(totalDiscount))}
            </p>
          )}
        </div>

        <button
          type="button"
          data-testid="checkout-accordion-next-1"
          onClick={() => setActiveStep(totalPayment > 0 ? 2 : 3)}
          className="flex w-full min-h-[44px] items-center justify-center rounded-xl bg-[#B20000] px-4 py-2.5 text-sm font-bold text-white transition-colors hover:bg-[#990011] lg:hidden"
        >
          {acc.nextStep || "Continue"}
        </button>
      </div>

      {/* Step 2: Funding & Split-Tender Wallet */}
      {totalPayment > 0 && (
        <>
          {renderAccordionHeader(
            2,
            acc.step2Title || "Funding & Split-Tender Wallet",
            step2Summary,
          )}
          <div
            id="checkout-accordion-panel-2"
            data-testid="checkout-accordion-panel-2"
            className={activeStep === 2 ? "block space-y-2" : "hidden lg:block space-y-2"}
          >
            <p className="text-xs font-bold uppercase tracking-wider text-gray-500 dark:text-gray-400">
              {tw.splitTenderTitle}
            </p>
            <label
              className={`flex min-h-[44px] items-start gap-3 rounded-xl border border-border p-3 dark:border-[#3F3F3F] ${
                walletDisabled ? "opacity-70" : "cursor-pointer"
              }`}
            >
              <input
                type="checkbox"
                data-testid="wallet-toggle"
                checked={applyWallet}
                disabled={walletDisabled}
                onChange={(event) => onToggleWallet?.(event.target.checked)}
                className="mt-0.5 h-4 w-4 shrink-0"
              />
              <span className="min-w-0 text-sm text-gray-700 dark:text-neutral-200">
                <span className="flex items-center gap-1.5 font-semibold">
                  <Wallet aria-hidden="true" className="h-4 w-4 shrink-0" />
                  {tw.useWallet}
                </span>
                <span className="mt-0.5 block text-xs text-gray-600 dark:text-neutral-400">
                  {wallet?.isFrozen ? tw.frozenTitle : walletDisabled
                    ? tw.walletEmpty
                    : tw.availableBalance.replace(
                        "{{amount}}",
                        formatCurrency(walletBalance),
                      )}
                </span>
              </span>
            </label>

            {applyWallet && (
              <dl className="space-y-1 rounded-xl bg-[#F8F9FA] p-3 text-sm dark:bg-[#222222]">
                <div className="flex justify-between gap-3">
                  <dt className="text-gray-600 dark:text-gray-300">
                    {tw.walletPays}
                  </dt>
                  <dd className="font-semibold text-emerald-700 dark:text-emerald-300">
                    -{formatCurrency(walletApplied)}
                  </dd>
                </div>
                {splitTender.promoUsedVnd > 0 && (
                  <div className="flex justify-between gap-3 text-xs">
                    <dt className="text-gray-500 dark:text-neutral-400">
                      {payosT.promoWallet || "Promo credit"}
                    </dt>
                    <dd className="font-medium text-emerald-700 dark:text-emerald-300">
                      -{formatCurrency(splitTender.promoUsedVnd)}
                    </dd>
                  </div>
                )}
                {splitTender.paidUsedVnd > 0 && (
                  <div className="flex justify-between gap-3 text-xs">
                    <dt className="text-gray-500 dark:text-neutral-400">
                      {payosT.paidWallet || "Paid credit"}
                    </dt>
                    <dd className="font-medium text-emerald-700 dark:text-emerald-300">
                      -{formatCurrency(splitTender.paidUsedVnd)}
                    </dd>
                  </div>
                )}
                <div className="flex justify-between gap-3">
                  <dt className="text-gray-600 dark:text-gray-300">
                    {tw.gatewayDue}
                  </dt>
                  <dd className="font-semibold text-[#111827] dark:text-white">
                    {gatewayDue === 0 ? tc.free : formatCurrency(gatewayDue)}
                  </dd>
                </div>
              </dl>
            )}

            <button
              type="button"
              data-testid="checkout-accordion-next-2"
              onClick={() => setActiveStep(3)}
              className="flex w-full min-h-[44px] items-center justify-center rounded-xl bg-[#B20000] px-4 py-2.5 text-sm font-bold text-white transition-colors hover:bg-[#990011] lg:hidden"
            >
              {acc.nextStep || "Continue"}
            </button>
          </div>
        </>
      )}

      {/* Step 3: Gateway & Pay */}
      {renderAccordionHeader(
        3,
        acc.step3Title || "Gateway & Pay",
        step3Summary,
      )}
      <div
        id="checkout-accordion-panel-3"
        data-testid="checkout-accordion-panel-3"
        className={activeStep === 3 ? "block space-y-4" : "hidden lg:block space-y-4"}
      >
        {/* Ticket #25: gateway choice applies only to the part the wallet does
            not cover; a fully covered order never reaches a gateway. */}
        {gatewayDue > 0 && (
          <PaymentMethodSelector
            t={t}
            selectedMethod={selectedProvider}
            onMethodChange={(providerId) =>
              onProviderChange?.(
                PROVIDER_NAME_BY_ID[providerId] || providerId,
              )
            }
            allowedProviders={["PayOS", "MoMo", "PayPal"]}
            selectedCurrency={selectedCurrency}
            onCurrencyChange={onCurrencyChange}
            fxRates={fxRates}
            amountVnd={gatewayDue}
            language={language}
            compact
          />
        )}

        <PillButton
          fullWidth
          roundedClass="rounded-xl"
          className="flex-1 w-full min-h-[44px]"
          bgColor={"#B20000"}
          onClick={() => onCheckout(false)}
          disabled={isCheckoutBlocked}
          loading={isProcessing}
          loadingText={tc.processing}
        >
          {tc.confirmPayment}
        </PillButton>
      </div>

      <ConfirmationModal
        open={!!voucherToRemove}
        onClose={() => setVoucherToRemove(null)}
        onConfirm={() => {
          if (voucherToRemove) {
            onRemoveVoucher(voucherToRemove.id);
          }
          setVoucherToRemove(null);
        }}
        title={
          <div className="flex items-center gap-2.5">
            <div className="bg-red-50 dark:bg-rose-950/40 text-[#B20000] dark:text-red-400 rounded-full p-2 flex items-center justify-center">
              <AlertTriangle size={20} />
            </div>
            <span className="text-lg font-black text-gray-950 dark:text-white">
              {tc.removeVoucherTitle}
            </span>
          </div>
        }
        cancelText={tc.cancel}
        confirmText={tc.removeVoucherConfirm}
        confirmVariant="destructive"
      >
        <div className="flex flex-col gap-4 mt-2 text-sm text-gray-600 dark:text-neutral-300 leading-relaxed">
          {voucherToRemove && (
            <p>
              {(() => {
                // M2: vouchers apply sequentially, so removing one changes the
                // discount by its marginal contribution — not by the standalone
                // amount computed against the full subtotal.
                const remaining = (selectedVouchers || []).filter(
                  (voucher) => voucher.id !== voucherToRemove.id,
                );
                const discountWithout =
                  calculateVoucherDiscountsSequential(
                    remaining,
                    subtotal,
                  ).totalDiscount;
                const discountAmount = Math.max(
                  0,
                  totalDiscount - discountWithout,
                );
                const template = tc.removeVoucherDesc || "Remove voucher {{code}}?";
                const parts = template.split(/({{code}}|{{totalAmount}}|{{discountAmount}})/g);
                return parts.map((part, idx) => {
                  if (part === "{{code}}") {
                    return (
                      <strong key={idx} className="text-gray-900 dark:text-white font-bold">
                        {voucherToRemove.code}
                      </strong>
                    );
                  }
                  if (part === "{{totalAmount}}") {
                    return (
                      <strong key={idx} className="text-gray-900 dark:text-white font-bold">
                        {formatCurrency(totalPayment + discountAmount)}
                      </strong>
                    );
                  }
                  if (part === "{{discountAmount}}") {
                    return (
                      <strong key={idx} className="text-gray-900 dark:text-white font-bold">
                        {formatCurrency(discountAmount)}
                      </strong>
                    );
                  }
                  return <React.Fragment key={idx}>{part}</React.Fragment>;
                });
              })()}
            </p>
          )}
        </div>
      </ConfirmationModal>
    </div>
  );
};

export default OrderSummary;

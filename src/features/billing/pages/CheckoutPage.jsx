import React, { useMemo, useState, useEffect } from "react"
import { useLocation, useNavigate } from "react-router-dom"
import { useLanguage } from "@/shared/context/LanguageContext"
import { useAuth } from "@/features/auth"
import { useGetUserProfileQuery } from "@/store/api/userApi"
import {
  useCreateBillingCheckoutMutation,
  useGetBillingFxRatesQuery,
  useGetLearnerWalletQuery,
} from "@/store/api/paymentsApi"
import { useSubmitLock } from "@/shared/hooks/useSubmitLock"
import { toast } from "react-hot-toast"
import { Loader2, Wallet } from "lucide-react"

import CheckoutBreadcrumbs from "../checkout/components/CheckoutBreadcrumbs"
import BuyerInfoBox from "../checkout/components/BuyerInfoBox"
import PaymentMethodSelector from "../checkout/components/PaymentMethodSelector"
import PaymentSummaryBox from "../checkout/components/PaymentSummaryBox"
import PayOSQrCheckoutPanel from "../components/PayOSQrCheckoutPanel"
import WalletFrozenBanner from "../components/WalletFrozenBanner"
import {
  getBillingErrorText,
  isWalletFrozenError,
} from "../utils/billingErrorCodes"
import { getSafeProviderCheckoutUrl } from "../utils/safeBillingUrl"
import {
  getDefaultCurrencyForProvider,
  isPresentmentCurrencyStale,
} from "../utils/fxFormatting"
import { computeSplitTender, resolveWalletPromoLots } from "../utils/billingMath"

const CheckoutPage = () => {
  const location = useLocation()
  const navigate = useNavigate()
  const { t, language } = useLanguage()
  const statePlan = location.state?.plan
  const subscriptionUpgrade = location.state?.subscriptionUpgrade
  const effectivePlan = useMemo(
    () =>
      statePlan ||
      (subscriptionUpgrade
        ? {
            id: subscriptionUpgrade.targetPlanId,
            name: subscriptionUpgrade.targetPlanCode || "Subscription",
            price: subscriptionUpgrade.preview?.netDueVnd ?? 0,
          }
        : null),
    [statePlan, subscriptionUpgrade],
  )

  const { user: authUser } = useAuth()
  const { data: profileResponse, isLoading: isProfileLoading } =
    useGetUserProfileQuery()
  const [createBillingCheckout, { isLoading: isBillingCheckoutLoading }] =
    useCreateBillingCheckoutMutation()
  const { data: walletResponse } = useGetLearnerWalletQuery()
  const wallet = walletResponse?.data || walletResponse || {}
  const walletFrozen = wallet?.isFrozen === true
  const { runLocked } = useSubmitLock()

  const amountLocale =
    language === "en"
      ? "en-US"
      : language === "ja"
        ? "ja-JP"
        : language === "zh"
          ? "zh-CN"
          : "vi-VN"

  const currentUser = profileResponse?.data || authUser

  const initialUserFullName =
    currentUser?.fullName ||
    currentUser?.fullname ||
    currentUser?.username ||
    currentUser?.nickname ||
    currentUser?.name ||
    ""

  // State values for buyer information - default to current user's values
  const [fullName, setFullName] = useState(initialUserFullName)
  const [email, setEmail] = useState(currentUser?.email || "")
  const [phone, setPhone] = useState(
    currentUser?.phoneNumber || currentUser?.phone || "",
  )
  const [selectedMethod, setSelectedMethod] = useState("payos")
  const [selectedCurrency, setSelectedCurrency] = useState(() =>
    getDefaultCurrencyForProvider("PayPal", language),
  )
  const [useWallet, setUseWallet] = useState(false)
  const [checkoutOrder, setCheckoutOrder] = useState(null)
  const [checkoutWalletFrozen, setCheckoutWalletFrozen] = useState(false)

  // Ticket #25: advisory FX snapshot for the PayPal presentment estimate.
  const { data: fxRatesResponse } = useGetBillingFxRatesQuery()
  const fxRates = Array.isArray(fxRatesResponse?.data)
    ? fxRatesResponse.data
    : Array.isArray(fxRatesResponse)
      ? fxRatesResponse
      : []

  // Redirect if no plan selected
  useEffect(() => {
    if (!effectivePlan) {
      navigate("/pricing")
    }
  }, [effectivePlan, navigate])

  // Prefill user details when loaded
  useEffect(() => {
    const user = profileResponse?.data || authUser
    if (user) {
      const userFullName =
        user.fullName ||
        user.fullname ||
        user.username ||
        user.nickname ||
        user.name ||
        ""
      const userEmail = user.email || ""
      const userPhone = user.phoneNumber || user.phone || ""

      /* eslint-disable react-hooks/set-state-in-effect */
      setFullName(userFullName)
      setEmail(userEmail)
      setPhone(userPhone)
      /* eslint-enable react-hooks/set-state-in-effect */
    }
  }, [profileResponse, authUser])

  if (!effectivePlan) return null

  const buildResultUrl = (orderCode) =>
    `/billing/result?orderCode=${encodeURIComponent(orderCode || "")}&source=v2`

  const selectedProvider =
    selectedMethod === "paypal"
      ? "PayPal"
      : selectedMethod === "momo"
        ? "MoMo"
        : selectedMethod === "stripe"
          ? "Stripe"
          : "PayOS"

  const orderPriceVnd = Math.max(0, Number(effectivePlan?.price || 0))
  const splitTenderPreview = computeSplitTender(
    orderPriceVnd,
    resolveWalletPromoLots(wallet),
    Math.max(0, Number(wallet?.paidBalanceVnd || 0)),
    useWallet && !walletFrozen,
    false,
  )

  const handleCheckoutSubmit = async () => {
    if (!effectivePlan) return
    if (
      splitTenderPreview.gatewayDueVnd > 0 &&
      selectedProvider === "PayPal" &&
      isPresentmentCurrencyStale(fxRates, selectedCurrency)
    ) {
      toast.error(
        t.billing?.gatewaySelector?.fxStaleNotice ||
          "Tỷ giá tham khảo đã cũ nên PayPal tạm thời không khả dụng. PayOS và MoMo (VND) vẫn hoạt động bình thường.",
      )
      return
    }
    setCheckoutWalletFrozen(false)
    await runLocked(async () => {
      try {
        const origin = window.location.origin
        const walletTotal =
          Number(wallet.paidBalanceVnd || 0) +
          Number(wallet.promoBalanceVnd || 0)
        const applyWallet = useWallet && !walletFrozen
        let resolvedProvider =
          selectedMethod === "paypal"
            ? "PayPal"
            : selectedMethod === "momo"
              ? "MoMo"
              : "PayOS"
        if (applyWallet && walletTotal >= Number(effectivePlan.price || 0)) {
          resolvedProvider = "WalletOnly"
        }

        let response
        if (subscriptionUpgrade) {
          // Ticket #26: subscription upgrades settle through the unified
          // v1/billing/checkout endpoint (cash-basis proration + wallet).
          response = await createBillingCheckout({
            productType: "Subscription",
            targetReferenceId: subscriptionUpgrade.targetPlanId,
            upgradeFromSubscriptionId:
              subscriptionUpgrade.upgradeFromSubscriptionId,
            provider: resolvedProvider,
            preferredCurrency:
              resolvedProvider === "PayPal" ? selectedCurrency : "VND",
            useWallet: applyWallet,
          }).unwrap()
        } else {
          // Ticket #38: plain plan checkout also settles through the unified
          // v1/billing/checkout endpoint; the legacy POST v1/Payments/checkout
          // endpoint is retired.
          const idempotencyKey =
            typeof crypto !== "undefined" && crypto.randomUUID
              ? crypto.randomUUID()
              : `${Date.now()}-${Math.random().toString(36).slice(2)}`
          response = await createBillingCheckout({
            idempotencyKey,
            productType: "Subscription",
            targetReferenceId: effectivePlan.id,
            provider: resolvedProvider || "PayOS",
            preferredCurrency:
              resolvedProvider === "PayPal" ? selectedCurrency : "VND",
            useWallet: applyWallet,
            returnUrl: `${origin}/billing/result`,
            cancelUrl: `${origin}/billing/result?cancel=true`,
          }).unwrap()
        }

        if (
          response?.orderCode &&
          (response.qrPayload || response.isWalletOnly || response.gatewayDueVnd === 0)
        ) {
          if (response.isWalletOnly) {
            toast.success(
              t.billing?.payos?.walletOnlySuccess ||
                "Thanh toán bằng số dư ví thành công!",
            )
            navigate(buildResultUrl(response.orderCode))
            return
          }
          // Only a PayOS order renders an in-page QR; any other provider with a
          // `checkoutUrl` falls through to the hosted redirect below.
          if (
            response.qrPayload &&
            (response.provider || resolvedProvider) === "PayOS"
          ) {
            setCheckoutOrder(response)
            return
          }
        }

        if (response?.checkoutUrl) {
          const checkoutUrl = getSafeProviderCheckoutUrl(
            response.checkoutUrl,
            response.provider || resolvedProvider,
            { allowSandbox: import.meta.env.DEV },
          )
          if (!checkoutUrl) {
            toast.error(
              t.billing?.checkout?.invalidPaymentUrl ||
                "Invalid payment link. Please try again.",
            )
            return
          }
          window.location.assign(checkoutUrl)
          return
        }

        // Legacy response without a gateway leg: the order is already settled.
        navigate(buildResultUrl(response?.orderCode))
      } catch (error) {
        if (isWalletFrozenError(error)) {
          setCheckoutWalletFrozen(true)
        }
        const message = getBillingErrorText(
          error,
          t,
          t.billing?.checkout?.invalidPaymentUrl ||
            "Không thể tạo đơn thanh toán. Vui lòng thử lại.",
        )
        toast.error(message)
      }
    })
  }

  const handlePaid = (order) => {
    navigate(buildResultUrl(order?.orderCode))
  }

  if (isProfileLoading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] animate-in fade-in duration-500">
        <Loader2 className="w-12 h-12 text-cath-red-700 dark:text-red-400 animate-spin mb-4" />
        <p className="text-gray-400 text-sm font-medium">
          {t.billing?.pricing?.processing || "Đang tải..."}
        </p>
      </div>
    )
  }

  return (
    <div className="mx-auto px-4 sm:px-8 lg:px-12 pt-6 pb-16 w-full animate-in fade-in slide-in-from-bottom-4 duration-500">
      {/* Breadcrumbs */}
      <CheckoutBreadcrumbs t={t} language={language} />

      {/* Main Title */}
      <h1 className="text-2xl sm:text-3xl md:text-4xl font-extrabold mb-6 sm:mb-8 tracking-tight text-gray-900 dark:text-white">
        {t.billing?.checkout?.title || "Thanh toán dịch vụ"}
      </h1>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 items-start">
        {/* Left Columns (Form details) */}
        <div className="lg:col-span-2 space-y-8">
          {checkoutOrder ? (
            <PayOSQrCheckoutPanel
              order={checkoutOrder}
              onPaid={handlePaid}
              onExpired={() => setCheckoutOrder(null)}
            />
          ) : null}

          <div className="bg-white dark:bg-[#1A1A1A] border border-border dark:border-[#3F3F3F] rounded-2xl sm:rounded-3xl p-4 sm:p-6 shadow-sm space-y-6">
            <h2 className="text-xl font-bold text-gray-900 dark:text-white">
              {t.billing?.checkout?.buyerInfo || "Thông tin người mua"}
            </h2>

            {/* Buyer details */}
            <BuyerInfoBox
              t={t}
              fullName={fullName}
              email={email}
              phone={phone}
              onFullNameChange={setFullName}
              onEmailChange={setEmail}
              onPhoneChange={setPhone}
            />

            <hr className="border-border dark:border-[#3F3F3F]" />

            {/* Ticket 23D: split-tender wallet toggle */}
            <div className="space-y-2">
              <h3 className="text-xs font-bold uppercase tracking-wider text-gray-400">
                {t.billing?.wallet?.splitTenderTitle || "Thanh toán kết hợp"}
              </h3>
              <label className="flex min-h-[44px] items-start gap-3 rounded-xl border border-border p-3 dark:border-[#3F3F3F]">
                <input
                  type="checkbox"
                  checked={useWallet && !walletFrozen}
                  disabled={walletFrozen}
                  onChange={(event) => setUseWallet(event.target.checked)}
                  className="mt-0.5 h-4 w-4 shrink-0"
                />
                <span className="min-w-0 text-sm text-gray-700 dark:text-neutral-200">
                  <span className="flex items-center gap-1.5 font-semibold">
                    <Wallet aria-hidden="true" className="h-4 w-4" />
                    {t.billing?.wallet?.useWallet || "Dùng số dư ví cho đơn này"}
                  </span>
                  <span className="mt-0.5 block text-xs text-gray-500 dark:text-neutral-400">
                    {(t.billing?.wallet?.availableBalance ||
                      "Số dư khả dụng: {{amount}}").replace(
                      "{{amount}}",
                      `${(
                        Number(wallet.paidBalanceVnd || 0) +
                        Number(wallet.promoBalanceVnd || 0)
                      ).toLocaleString(amountLocale)}₫`,
                    )}
                  </span>
                  {walletFrozen && (
                    <span className="mt-1 block text-xs font-medium text-rose-600 dark:text-rose-400">
                      {t.billing?.wallet?.frozenDesc}
                    </span>
                  )}
                </span>
              </label>
            </div>
          </div>

          {/* Payment Method Selector */}
          <PaymentMethodSelector
            t={t}
            selectedMethod={selectedMethod}
            onMethodChange={setSelectedMethod}
            allowedProviders={["PayOS", "MoMo", "PayPal", "Stripe"]}
            selectedCurrency={selectedCurrency}
            onCurrencyChange={setSelectedCurrency}
            fxRates={fxRates}
            amountVnd={splitTenderPreview.gatewayDueVnd}
            language={language}
          />
        </div>

        {/* Right Column (Summary detail) */}
        <div className="lg:col-span-1">
          <PaymentSummaryBox
            t={t}
            language={language}
            plan={effectivePlan}
            wallet={wallet}
            useWallet={useWallet}
            selectedProvider={selectedProvider}
            selectedCurrency={selectedCurrency}
            fxRates={fxRates}
            isProcessing={isBillingCheckoutLoading}
            onSubmit={handleCheckoutSubmit}
          >
            {(walletFrozen || checkoutWalletFrozen) && <WalletFrozenBanner />}
          </PaymentSummaryBox>
        </div>
      </div>
    </div>
  )
}

export default CheckoutPage

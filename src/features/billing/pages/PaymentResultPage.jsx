import React, { useEffect } from "react"
import { useLocation, useNavigate } from "react-router-dom"
import {
  AlertTriangle,
  CheckCircle2,
  Clock3,
  Loader2,
  RotateCcw,
  XCircle,
} from "lucide-react"
import PillButton from "@/shared/components/ui/buttons/PillButton"
import { useDispatch } from "react-redux"
import { plansApi } from "@/store/api/plansApi"
import {
  useGetPaymentHistoryQuery,
  useGetPaymentResultQuery,
  useCancelPaymentMutation,
  useGetBillingOrderQuery,
} from "@/store/api/paymentsApi"
import { useLanguage } from "@/shared/context/LanguageContext"

const PaymentResultPage = () => {
  const { t, language } = useLanguage()
  const resultT = t.billing?.result || {}
  const location = useLocation()
  const navigate = useNavigate()
  const searchParams = new URLSearchParams(location.search)
  const isCancelled = searchParams.get("cancel") === "true"
  // `?source=v2` marks a unified `v1/billing/orders` order; every other hit is
  // a legacy `v1/Payments` subscription result.
  const isBillingSource = searchParams.get("source") === "v2"
  const rawOrderCode = (searchParams.get("orderCode") || "").trim()
  // Unified billing orders use opaque `CS...` codes, legacy payments use the
  // numeric PayOS order code.
  const hasBillingOrderCode = /^[A-Za-z0-9_-]{4,64}$/.test(rawOrderCode)
  const parsedOrderCode = /^\d+$/.test(rawOrderCode)
    ? Number(rawOrderCode)
    : null
  const orderCode =
    parsedOrderCode !== null &&
    Number.isSafeInteger(parsedOrderCode) &&
    parsedOrderCode > 0
      ? parsedOrderCode
      : null
  const hasOrderCode = isBillingSource
    ? hasBillingOrderCode
    : orderCode !== null
  const amountLocale =
    language === "en"
      ? "en-US"
      : language === "ja"
        ? "ja-JP"
        : language === "zh"
          ? "zh-CN"
          : "vi-VN"

  const dispatch = useDispatch()
  const { data: invoices = [], isLoading: isHistoryLoading } =
    useGetPaymentHistoryQuery(undefined, {
      skip: !isCancelled || !hasOrderCode || isBillingSource,
    })
  const [cancelPayment, { isLoading: isCancelling }] =
    useCancelPaymentMutation()
  const {
    data: resultResponse,
    isLoading: isResultLoading,
    isError: isResultError,
  } = useGetPaymentResultQuery(orderCode, {
    skip: !hasOrderCode || isCancelled || isBillingSource,
  })
  const {
    data: billingOrderResponse,
    isLoading: isBillingOrderLoading,
    isError: isBillingOrderError,
  } = useGetBillingOrderQuery(rawOrderCode, {
    skip: !isBillingSource || !hasOrderCode || isCancelled,
  })
  const result = resultResponse?.data ?? resultResponse
  const billingOrder = billingOrderResponse?.data ?? billingOrderResponse
  const serverStatus =
    typeof result?.status === "string" ? result.status.toLowerCase() : ""
  const billingStatus =
    typeof billingOrder?.status === "string"
      ? billingOrder.status.toLowerCase()
      : ""

  let view = "invalid"
  if (isCancelled) {
    view = "cancelled"
  } else if (!hasOrderCode) {
    view = "invalid"
  } else if (isBillingSource) {
    if (isBillingOrderLoading) {
      view = "loading"
    } else if (isBillingOrderError) {
      view = "invalid"
    } else if (billingStatus === "paid") {
      view = "paid"
    } else if (billingStatus === "pending") {
      view = "pending"
    } else if (billingStatus === "cancelled" || billingStatus === "canceled") {
      view = "cancelled"
    } else if (billingStatus === "refunded") {
      view = "refunded"
    } else if (billingStatus === "failed" || billingStatus === "expired") {
      view = "failed"
    }
  } else if (isResultLoading) {
    view = "loading"
  } else if (isResultError) {
    view = "invalid"
  } else if (serverStatus === "paid") {
    view = "paid"
  } else if (serverStatus === "pending") {
    view = "pending"
  } else if (serverStatus === "cancelled" || serverStatus === "canceled") {
    view = "cancelled"
  } else if (serverStatus === "refunded") {
    view = "refunded"
  } else if (serverStatus === "failed") {
    view = "failed"
  }

  useEffect(() => {
    if (view === "paid" || view === "pending") {
      dispatch(plansApi.util.invalidateTags(["PlanUsage", "Plans"]))
    }
  }, [view, dispatch])

  useEffect(() => {
    if (!isCancelled || isBillingSource || isHistoryLoading || !hasOrderCode) return
    const payment = invoices.find(
      (inv) => String(inv.orderCode) === String(orderCode),
    )
    if (payment && payment.status === 3) {
      cancelPayment(payment.paymentId)
        .unwrap()
        .catch((error) => console.error("Failed to cancel payment", error))
    }
  }, [
    isCancelled,
    isBillingSource,
    isHistoryLoading,
    hasOrderCode,
    orderCode,
    invoices,
    cancelPayment,
  ])

  const handleReturn = () => {
    navigate("/billing")
  }

  if (view === "loading") {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] animate-in fade-in duration-500">
        <Loader2 className="w-12 h-12 text-cath-red-700 dark:text-red-400 animate-spin mb-4" />
        <p className="text-gray-600 dark:text-neutral-400">
          {resultT.processing || "Đang xác minh trạng thái thanh toán..."}
        </p>
      </div>
    )
  }

  const orderCodeLine = hasOrderCode ? (
    <span className="block mt-2 font-mono text-xs">
      {t.billing?.history?.columns?.orderCode || "Order Code"}: #{rawOrderCode}
    </span>
  ) : null

  // Ticket #25: PayPal settles in a presentment currency (USD/JPY) while the
  // order itself stays priced in VND. Show both plus the FX provenance.
  const presentmentCurrency = isBillingSource
    ? String(billingOrder?.presentmentCurrency || "").trim().toUpperCase()
    : ""
  const presentmentAmountMinor = billingOrder?.presentmentAmountMinor
  const hasPresentmentSnapshot =
    (presentmentCurrency === "USD" || presentmentCurrency === "JPY") &&
    presentmentAmountMinor !== null &&
    presentmentAmountMinor !== undefined &&
    Number.isFinite(Number(presentmentAmountMinor))

  let presentmentSummary = null
  if (hasPresentmentSnapshot) {
    const decimals = presentmentCurrency === "JPY" ? 0 : 2
    const minor = Number(presentmentAmountMinor)
    const value = decimals === 0 ? minor : minor / 100
    const symbol = presentmentCurrency === "JPY" ? "¥" : "$"
    const presentmentText = `${symbol}${new Intl.NumberFormat(amountLocale, {
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals,
    }).format(value)}`
    const totalDueVnd = Number(billingOrder?.totalDueVnd)
    const vndText = Number.isFinite(totalDueVnd)
      ? `${new Intl.NumberFormat(amountLocale, {
          maximumFractionDigits: 0,
        }).format(totalDueVnd)}₫`
      : null
    const fxSource =
      typeof billingOrder?.fxSource === "string" && billingOrder.fxSource.trim()
        ? billingOrder.fxSource.trim()
        : null

    presentmentSummary = (
      <div
        data-testid="billing-presentment-summary"
        className="mb-8 flex max-w-md flex-wrap items-center justify-center gap-2 text-center text-xs"
      >
        <span className="rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 font-semibold text-emerald-700 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-300">
          {(resultT.presentmentCharged || "Charged: {{amount}}").replace(
            "{{amount}}",
            presentmentText,
          )}
        </span>
        {vndText ? (
          <span className="rounded-full border border-border bg-white px-3 py-1 font-semibold text-gray-700 dark:border-[#3F3F3F] dark:bg-[#242424] dark:text-neutral-200">
            {(resultT.presentmentVndEquivalent || "≈ {{amount}} (VND)").replace(
              "{{amount}}",
              vndText,
            )}
          </span>
        ) : null}
        {fxSource ? (
          <span className="rounded-full border border-border bg-white px-3 py-1 font-mono text-[11px] text-gray-500 dark:border-[#3F3F3F] dark:bg-[#242424] dark:text-neutral-400">
            {(resultT.fxSource || "FX: {{source}}").replace(
              "{{source}}",
              fxSource,
            )}
          </span>
        ) : null}
      </div>
    )
  }

  let icon = <CheckCircle2 size={40} />
  let iconClass =
    "w-20 h-20 bg-[#E5F7ED] dark:bg-emerald-950/40 text-green-700 dark:text-emerald-300 rounded-full flex items-center justify-center mb-6"
  let title = resultT.successTitle
  let subtitle = resultT.successSubtitle

  if (view === "pending") {
    icon = <Clock3 size={40} />
    iconClass =
      "w-20 h-20 bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 rounded-full flex items-center justify-center mb-6"
    title = resultT.pendingTitle || "Thanh toán đang chờ xử lý"
    subtitle = resultT.pendingSubtitle || "Giao dịch đang được xử lý."
  } else if (view === "cancelled") {
    icon = <XCircle size={40} />
    iconClass =
      "w-20 h-20 bg-neutral-100 dark:bg-neutral-800 text-neutral-600 dark:text-neutral-300 rounded-full flex items-center justify-center mb-6"
    title = resultT.cancelledTitle || "Thanh toán đã bị hủy"
    subtitle = isCancelling
      ? resultT.cancelling
      : resultT.cancelledSubtitle || "Giao dịch đã bị hủy."
  } else if (view === "refunded") {
    icon = <RotateCcw size={40} />
    iconClass =
      "w-20 h-20 bg-sky-50 dark:bg-sky-950/40 text-sky-700 dark:text-sky-300 rounded-full flex items-center justify-center mb-6"
    title = resultT.refundedTitle || "Thanh toán đã được hoàn tiền"
    subtitle =
      resultT.refundedSubtitle ||
      "Giao dịch đã được hoàn tiền. Số tiền sẽ trở lại phương thức thanh toán của bạn trong vài ngày làm việc."
  } else if (view === "failed") {
    icon = <XCircle size={40} />
    iconClass =
      "w-20 h-20 bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-400 rounded-full flex items-center justify-center mb-6"
    title = resultT.failedStatusTitle || "Thanh toán thất bại"
    subtitle =
      resultT.failedStatusSubtitle ||
      "Giao dịch không được xử lý thành công. Bạn có thể thử thanh toán lại từ trang khóa học hoặc liên hệ bộ phận hỗ trợ."
  } else if (view === "invalid") {
    icon = <AlertTriangle size={40} />
    iconClass =
      "w-20 h-20 bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-400 rounded-full flex items-center justify-center mb-6"
    title = resultT.failedTitle || "Không thể xác minh thanh toán"
    subtitle = !hasOrderCode
      ? resultT.missingOrderCode ||
        "Thiếu mã đơn hàng nên không thể xác minh thanh toán."
      : resultT.failedSubtitle ||
        "Không tìm thấy giao dịch hoặc giao dịch không hợp lệ."
  }

  return (
    <div className="flex flex-col items-center justify-center min-h-[60vh] animate-in fade-in zoom-in duration-500">
      <div className={iconClass}>{icon}</div>
      <h1 className="text-3xl font-bold mb-4 dark:text-white text-center">
        {title}
      </h1>
      <p
        className={`text-gray-600 dark:text-neutral-400 text-center max-w-md ${
          presentmentSummary ? "mb-4" : "mb-8"
        }`}
      >
        {subtitle}
        {(view === "paid" || view === "pending" || view === "refunded") && orderCodeLine}
      </p>
      {presentmentSummary &&
      (view === "paid" || view === "pending" || view === "refunded")
        ? presentmentSummary
        : null}
      <PillButton onClick={handleReturn} className="w-64">
        {resultT.returnToBilling || "Quay lại lịch sử thanh toán"}
      </PillButton>
    </div>
  )
}

export default PaymentResultPage

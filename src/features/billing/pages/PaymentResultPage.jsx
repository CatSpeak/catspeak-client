import React, { useEffect, useRef } from "react"
import { useLocation, useNavigate } from "react-router-dom"
import {
  AlertTriangle,
  CheckCircle2,
  Clock3,
  ExternalLink,
  Loader2,
  RotateCcw,
  XCircle,
} from "lucide-react"
import PillButton from "@/shared/components/ui/buttons/PillButton"
import { useDispatch, useSelector } from "react-redux"
import { selectIsAuthenticated } from "@/store/slices/authSlice"
import { plansApi } from "@/store/api/plansApi"
import { useGetDesktopLatestReleaseQuery } from "@/store/api/authApi"
import {
  useGetPaymentHistoryQuery,
  useGetPaymentResultQuery,
  useCancelPaymentMutation,
} from "@/store/api/paymentsApi"
import { useLanguage } from "@/shared/context/LanguageContext"
import { normalizeDesktopNextPath } from "@/features/video-call/utils/desktopBridge"
import { buildDesktopPaymentDeepLink } from "../utils/desktopPayment"

const PaymentResultPage = () => {
  const { t } = useLanguage()
  const resultT = t.billing?.result || {}
  const location = useLocation()
  const navigate = useNavigate()
  const searchParams = new URLSearchParams(location.search)
  const isCancelled = searchParams.get("cancel") === "true"
  const orderCodeStr = searchParams.get("orderCode") || ""
  const parsedOrderCode = /^\d+$/.test(orderCodeStr)
    ? Number(orderCodeStr)
    : null
  const orderCode =
    parsedOrderCode !== null &&
    Number.isSafeInteger(parsedOrderCode) &&
    parsedOrderCode > 0
      ? parsedOrderCode
      : null
  const hasOrderCode = orderCode !== null
  const isFree = searchParams.get("free") === "1"
  const isAppClient = searchParams.get("client") === "app"
  const isDesktopClient = searchParams.get("client") === "desktop"
  const normalizedReturnTo = normalizeDesktopNextPath(
    searchParams.get("returnTo"),
  )
  const safeReturnTo = normalizedReturnTo.valid ? normalizedReturnTo.value : null
  const dispatch = useDispatch()
  const isAuthenticated = useSelector(selectIsAuthenticated)
  const canQueryServer = isAuthenticated !== false
  const desktopRedirectedRef = useRef(false)
  const { data: desktopRelease, isLoading: isDesktopReleaseLoading } =
    useGetDesktopLatestReleaseQuery(undefined, {
      skip: !isDesktopClient,
    })
  const { data: invoices = [], isLoading: isHistoryLoading } =
    useGetPaymentHistoryQuery(undefined, {
      skip: !canQueryServer || !isCancelled || !hasOrderCode,
    })
  const [cancelPayment, { isLoading: isCancelling }] =
    useCancelPaymentMutation()
  const {
    data: resultResponse,
    isLoading: isResultLoading,
    isError: isResultError,
  } = useGetPaymentResultQuery(orderCode, {
    skip: !canQueryServer || !hasOrderCode || isCancelled,
  })
  const result = resultResponse?.data ?? resultResponse
  const serverStatus =
    typeof result?.status === "string" ? result.status.toLowerCase() : ""

  let view = "invalid"
  if (isCancelled) {
    view = "cancelled"
  } else if (isFree) {
    view = "paid"
  } else if (!hasOrderCode) {
    view = "invalid"
  } else if (!canQueryServer && (isDesktopClient || isAppClient)) {
    // External browser is not signed into CatSpeak Web. Never trust PayOS
    // query parameters as authoritative "paid" confirmation; pass `pending`
    // back via deep link so the authenticated Desktop/Mobile app verifies
    // directly with GET /api/v1/Payments/result.
    view = "pending"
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
    if (canQueryServer && (view === "paid" || view === "pending")) {
      dispatch(plansApi.util.invalidateTags(["PlanUsage", "Plans"]))
    }
  }, [canQueryServer, view, dispatch])

  useEffect(() => {
    if (!canQueryServer || !isCancelled || isHistoryLoading || !hasOrderCode) return
    const payment = invoices.find(
      (inv) => String(inv.orderCode) === String(orderCode),
    )
    if (payment && payment.status === 3) {
      cancelPayment(payment.paymentId)
        .unwrap()
        .catch((error) => console.error("Failed to cancel payment", error))
    }
  }, [
    canQueryServer,
    isCancelled,
    isHistoryLoading,
    hasOrderCode,
    orderCode,
    invoices,
    cancelPayment,
  ])

  const resultSettled =
    isCancelled ||
    isFree ||
    !hasOrderCode ||
    (!canQueryServer && (isDesktopClient || isAppClient)) ||
    Boolean(resultResponse) ||
    isResultError

  useEffect(() => {
    if (!isAppClient || !resultSettled || view === "loading") return
    const qs = new URLSearchParams({ status: view })
    if (hasOrderCode) qs.set("orderCode", String(orderCode))
    if (isFree) qs.set("free", "1")
    window.location.href = `catspeak://payment-result?${qs.toString()}`
  }, [view, isAppClient, resultSettled, hasOrderCode, orderCode, isFree])

  const desktopDeepLink =
    isDesktopClient && resultSettled && view !== "loading"
      ? buildDesktopPaymentDeepLink({
          release: desktopRelease,
          status: view,
          orderCode: hasOrderCode ? orderCode : null,
          isFree,
          returnTo: safeReturnTo,
        })
      : null

  useEffect(() => {
    if (
      !isDesktopClient ||
      !resultSettled ||
      view === "loading" ||
      !desktopDeepLink ||
      desktopRedirectedRef.current
    ) {
      return
    }
    if (isDesktopReleaseLoading && !desktopRelease) return
    desktopRedirectedRef.current = true
    window.location.href = desktopDeepLink
  }, [
    isDesktopClient,
    resultSettled,
    view,
    desktopDeepLink,
    isDesktopReleaseLoading,
    desktopRelease,
  ])

  const handleReturnToDesktop = () => {
    if (desktopDeepLink && typeof window !== "undefined") {
      window.location.href = desktopDeepLink
    }
  }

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
      {t.billing?.history?.columns?.orderCode || "Order Code"}: #{orderCode}
    </span>
  ) : null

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
      <p className="text-gray-600 dark:text-neutral-400 mb-8 text-center max-w-md">
        {subtitle}
        {(view === "paid" || view === "pending" || view === "refunded") && orderCodeLine}
      </p>
      <div className="flex flex-col items-center gap-3">
        {isDesktopClient && desktopDeepLink && (
          <PillButton
            variant="primary"
            startIcon={<ExternalLink size={16} />}
            onClick={handleReturnToDesktop}
            className="w-64"
          >
            {resultT.reopenDesktop || "Mở lại CatSpeak Desktop"}
          </PillButton>
        )}
        <PillButton
          variant={isDesktopClient && desktopDeepLink ? "outline" : "primary"}
          onClick={handleReturn}
          className="w-64"
        >
          {resultT.returnToBilling || "Quay lại lịch sử thanh toán"}
        </PillButton>
      </div>
    </div>
  )
}

export default PaymentResultPage

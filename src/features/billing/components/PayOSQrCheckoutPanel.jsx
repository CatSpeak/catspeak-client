import React, { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { QRCodeSVG } from "qrcode.react"
import {
  Check,
  ChevronDown,
  Copy,
  ExternalLink,
  Loader2,
  QrCode,
  ShieldCheck,
  Timer,
} from "lucide-react"
import { toast } from "react-hot-toast"
import { useLanguage } from "@/shared/context/LanguageContext"
import { useGetBillingOrderQuery } from "@/store/api/paymentsApi"
import { getSafeGatewayCheckoutUrl } from "../utils/safeBillingUrl"
import {
  buildTransferMemo,
  formatCountdown,
  isSettledBillingOrder,
  isTerminalUnpaidBillingOrder,
  normalizeBillingStatus,
} from "../utils/payosCheckout"

const DEFAULT_EXPIRY_MS = 15 * 60 * 1000

const formatVnd = (value) => {
  const amount = Number(value)
  if (!Number.isFinite(amount)) return "0₫"
  return `${amount.toLocaleString("vi-VN")}₫`
}

const Step = ({ id, index, title, subtitle, open, onToggle, children }) => {
  const contentId = `payos-step-${id}-content`
  const headerId = `payos-step-${id}-header`

  return (
    <section className="rounded-xl border border-[#DEE0E5] dark:border-[#3F3F3F]">
      <button
        type="button"
        id={headerId}
        aria-expanded={open}
        aria-controls={contentId}
        onClick={() => onToggle(id)}
        className="flex min-h-[44px] w-full items-center justify-between gap-3 px-4 py-3 text-left"
      >
        <span className="flex min-w-0 items-center gap-3">
          <span
            aria-hidden="true"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#990011]/10 text-sm font-bold text-[#990011] dark:bg-[#FF6B6B]/15 dark:text-[#FF6B6B]"
          >
            {index}
          </span>
          <span className="min-w-0">
            <span className="block truncate text-sm font-bold text-[#14171F] dark:text-white">
              {title}
            </span>
            {subtitle ? (
              <span className="block truncate text-xs text-[#6E788C] dark:text-neutral-400">
                {subtitle}
              </span>
            ) : null}
          </span>
        </span>
        <ChevronDown
          aria-hidden="true"
          className={`h-5 w-5 shrink-0 text-[#6E788C] transition-transform dark:text-neutral-400 ${
            open ? "rotate-180" : ""
          }`}
        />
      </button>
      <div
        id={contentId}
        role="region"
        aria-labelledby={headerId}
        className={`${open ? "block" : "hidden"} border-t border-[#DEE0E5] px-4 pb-4 pt-4 dark:border-[#3F3F3F] lg:block`}
      >
        {children}
      </div>
    </section>
  )
}

/**
 * Ticket 23D: reusable PayOS QR checkout panel.
 *
 * Renders the PayOS EMVCo payload only through `<QRCodeSVG />` (never as
 * visible text), provides copyable transfer details and polls the order until
 * it settles. Safe external gateway links are strictly allowlisted.
 */
const PayOSQrCheckoutPanel = ({
  order,
  onPaid,
  onExpired,
  pollingInterval = 5000,
  className = "",
}) => {
  const { t } = useLanguage()
  const pt = t.billing?.payos || {}

  const [now, setNow] = useState(() => Date.now())
  const [openStep, setOpenStep] = useState("qr")
  const [copiedField, setCopiedField] = useState(null)
  const notifiedRef = useRef("")

  const orderCode = order?.orderCode ? String(order.orderCode) : ""
  const baseSettled = isSettledBillingOrder(order)
  const baseTerminal = isTerminalUnpaidBillingOrder(order)
  const shouldPoll = Boolean(orderCode) && !baseSettled && !baseTerminal

  const { data: orderDetail, isError: isOrderError } = useGetBillingOrderQuery(
    orderCode,
    {
      skip: !orderCode || !shouldPoll,
      pollingInterval: shouldPoll && pollingInterval > 0 ? pollingInterval : 0,
    },
  )

  const effectiveOrder = useMemo(
    () => (orderDetail && typeof orderDetail === "object"
      ? { ...order, ...orderDetail }
      : order),
    [order, orderDetail],
  )

  const settled = isSettledBillingOrder(effectiveOrder)
  const terminalUnpaid = isTerminalUnpaidBillingOrder(effectiveOrder)
  const status = normalizeBillingStatus(effectiveOrder?.status)
  const isPending = !settled && !terminalUnpaid && status !== "failed"
  const isWalletOnly = Boolean(effectiveOrder?.isWalletOnly)

  const expiresAtMs = useMemo(() => {
    const parsed = Date.parse(effectiveOrder?.expiresAtUtc || "")
    return Number.isFinite(parsed) ? parsed : now + DEFAULT_EXPIRY_MS
    // `now` is only the fallback anchor; recomputing on every tick would reset it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [effectiveOrder?.expiresAtUtc])

  const remainingMs = Math.max(0, expiresAtMs - now)
  const expired = remainingMs <= 0 && isPending
  const ticking = isPending && remainingMs > 0

  useEffect(() => {
    if (!ticking) return undefined
    const timer = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(timer)
  }, [ticking])

  useEffect(() => {
    if (!settled) return
    if (notifiedRef.current === "paid") return
    notifiedRef.current = "paid"
    onPaid?.(effectiveOrder)
  }, [settled, effectiveOrder, onPaid])

  useEffect(() => {
    const shouldNotify = terminalUnpaid || expired
    if (!shouldNotify) return
    if (notifiedRef.current === "expired") return
    notifiedRef.current = "expired"
    onExpired?.(effectiveOrder)
  }, [terminalUnpaid, expired, effectiveOrder, onExpired])

  const qrPayload =
    typeof effectiveOrder?.qrPayload === "string"
      ? effectiveOrder.qrPayload.trim()
      : ""

  const gatewayDueVnd = Number(effectiveOrder?.gatewayDueVnd ?? 0)
  // A wallet-only (or fully promo-covered) order never needs a gateway leg, so
  // the QR/transfer steps must not render at all.
  const noGatewayTransfer = isWalletOnly || gatewayDueVnd === 0
  const totalDueVnd = Number(effectiveOrder?.totalDueVnd ?? gatewayDueVnd)
  const promoWalletVnd = Number(effectiveOrder?.promoWalletVnd ?? 0)
  const paidWalletVnd = Number(effectiveOrder?.paidWalletVnd ?? 0)
  const memo = buildTransferMemo(orderCode)

  const safeCheckoutUrl = useMemo(
    () =>
      getSafeGatewayCheckoutUrl(effectiveOrder?.checkoutUrl, {
        allowSandbox: import.meta.env.DEV,
      }),
    [effectiveOrder?.checkoutUrl],
  )

  const handleCopy = useCallback(
    async (value, field) => {
      if (!value) return
      try {
        await navigator.clipboard?.writeText(String(value))
        setCopiedField(field)
        toast.success(
          (pt.copied || "Đã sao chép {{field}}").replace(
            "{{field}}",
            field === "memo" ? (pt.memo || "Nội dung") : (pt.amount || "Số tiền"),
          ),
        )
        setTimeout(() => setCopiedField(null), 2000)
      } catch {
        toast.error(pt.copyError || "Không thể sao chép. Vui lòng thử lại.")
      }
    },
    [pt.amount, pt.copied, pt.copyError, pt.memo],
  )

  const toggleStep = (id) =>
    setOpenStep((current) => (current === id ? "" : id))

  if (!order) return null

  const statusLabel =
    (settled && (pt.status?.paid || "Đã thanh toán")) ||
    (noGatewayTransfer && (pt.status?.paid || "Đã thanh toán")) ||
    (terminalUnpaid && (pt.status?.expired || "Đã hết hạn")) ||
    (status === "failed" && (pt.status?.failed || "Thất bại")) ||
    (pt.status?.pending || "Đang chờ thanh toán")

  return (
    <section
      className={`space-y-4 rounded-2xl border border-[#DEE0E5] bg-white p-4 shadow-sm dark:border-[#3F3F3F] dark:bg-[#1A1A1A] sm:p-6 ${className}`}
      aria-live="polite"
      data-testid="payos-checkout-panel"
    >
      <header className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <h2 className="flex items-center gap-2 text-lg font-bold text-[#14171F] dark:text-white">
            <QrCode
              aria-hidden="true"
              className="h-5 w-5 shrink-0 text-[#990011] dark:text-[#FF6B6B]"
            />
            {pt.title || "Thanh toán PayOS"}
          </h2>
          <p className="mt-1 text-xs break-all text-[#6E788C] dark:text-neutral-400">
            {pt.orderCode || "Mã đơn hàng"}: #{orderCode || "—"}
          </p>
        </div>
        <span
          className={`inline-flex min-h-[32px] shrink-0 items-center rounded-full border px-3 py-1 text-xs font-semibold ${
            settled
              ? "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-300"
              : terminalUnpaid || status === "failed"
                ? "border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300"
                : "border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-300"
          }`}
        >
          {statusLabel}
        </span>
      </header>

      {isPending && !noGatewayTransfer && (
        <div
          className="flex items-center justify-between gap-3 rounded-xl bg-[#F5F5F7] px-4 py-3 dark:bg-[#242424]"
          role="timer"
          aria-live="off"
        >
          <span className="flex items-center gap-2 text-sm font-medium text-[#14171F] dark:text-neutral-200">
            <Timer
              aria-hidden="true"
              className="h-4 w-4 text-[#990011] dark:text-[#FF6B6B]"
            />
            {pt.expiresIn || "Mã QR hết hạn sau"}
          </span>
          <span
            data-testid="payos-countdown"
            className={`font-mono text-lg font-bold tabular-nums ${
              remainingMs <= 60000
                ? "text-[#B20000] dark:text-[#FF6B6B]"
                : "text-[#14171F] dark:text-white"
            }`}
          >
            {formatCountdown(remainingMs)}
          </span>
        </div>
      )}

      {settled ? (
        <div
          role="status"
          className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-700 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-300"
        >
          <Check aria-hidden="true" className="h-5 w-5" />
          {pt.paidNotice || "Thanh toán đã được xác nhận. Quyền lợi của bạn đã được cập nhật."}
        </div>
      ) : noGatewayTransfer ? (
        <div
          role="status"
          className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-700 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-300"
        >
          <Check aria-hidden="true" className="h-5 w-5" />
          {pt.walletSettled ||
            "Đã thanh toán bằng số dư ví. Không cần chuyển khoản qua cổng thanh toán."}
        </div>
      ) : null}
      {(terminalUnpaid || (expired && !settled && !noGatewayTransfer)) && (
        <div
          role="alert"
          className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300"
        >
          {pt.expiredNotice ||
            "Mã QR đã hết hạn. Vui lòng tạo lại đơn thanh toán để tiếp tục."}
        </div>
      )}

      {isOrderError && !settled && (
        <p className="text-xs text-[#6E788C] dark:text-neutral-400">
          {pt.pollError || "Không thể kiểm tra trạng thái thanh toán. Hệ thống sẽ tự thử lại."}
        </p>
      )}

      {!settled && !terminalUnpaid && !noGatewayTransfer && (
        <div className="space-y-3">
          <Step
            id="qr"
            index={1}
            title={pt.steps?.scanTitle || "Quét mã QR"}
            subtitle={pt.steps?.scanSubtitle || "Mở ứng dụng ngân hàng bất kỳ"}
            open={openStep === "qr"}
            onToggle={toggleStep}
          >
            <div className="flex flex-col items-center gap-3">
              <div className="w-full max-w-[260px] rounded-2xl bg-white p-3 shadow-sm">
                {qrPayload ? (
                  <QRCodeSVG
                    data-testid="payos-qr-svg"
                    value={qrPayload}
                    level="M"
                    marginSize={1}
                    bgColor="#FFFFFF"
                    fgColor="#000000"
                    aria-label={pt.qrAlt || "Mã QR thanh toán PayOS"}
                    className="h-auto w-full rounded-xl"
                  />
                ) : (
                  <div
                    data-testid="payos-qr-placeholder"
                    className="flex aspect-square w-full flex-col items-center justify-center gap-2 rounded-xl bg-[#F5F5F7] p-4 text-center text-xs font-medium text-[#6E788C] dark:bg-[#242424] dark:text-neutral-400"
                  >
                    <QrCode aria-hidden="true" className="h-12 w-12" />
                    {pt.qrUnavailable || "Không có mã QR cho đơn này"}
                  </div>
                )}
              </div>
              <p className="max-w-sm text-center text-xs text-[#6E788C] dark:text-neutral-400">
                {pt.qrHint ||
                  "Số tiền và nội dung chuyển khoản được điền tự động khi quét mã."}
              </p>
            </div>
          </Step>

          <Step
            id="details"
            index={2}
            title={pt.steps?.detailsTitle || "Chuyển khoản thủ công"}
            subtitle={pt.steps?.detailsSubtitle || "Sao chép số tiền và nội dung"}
            open={openStep === "details"}
            onToggle={toggleStep}
          >
            <div className="space-y-3">
              <div className="flex flex-col gap-2 rounded-xl border border-[#DEE0E5] p-3 dark:border-[#3F3F3F] sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <p className="text-xs font-medium text-[#6E788C] dark:text-neutral-400">
                    {pt.amount || "Số tiền chuyển khoản"}
                  </p>
                  <p className="text-lg font-bold tabular-nums text-[#14171F] dark:text-white">
                    {formatVnd(gatewayDueVnd)}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => handleCopy(gatewayDueVnd, "amount")}
                  disabled={!gatewayDueVnd}
                  className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-full border border-[#DEE0E5] px-4 text-xs font-bold text-[#14171F] transition-colors hover:bg-[#F7F7F8] disabled:cursor-not-allowed disabled:opacity-50 dark:border-[#3F3F3F] dark:text-white dark:hover:bg-[#2A2A2A]"
                  aria-label={pt.copyAmount || "Sao chép số tiền"}
                >
                  {copiedField === "amount" ? (
                    <Check aria-hidden="true" className="h-4 w-4" />
                  ) : (
                    <Copy aria-hidden="true" className="h-4 w-4" />
                  )}
                  {pt.copy || "Sao chép"}
                </button>
              </div>

              <div className="flex flex-col gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 dark:border-amber-900/60 dark:bg-amber-950/30 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <p className="text-xs font-medium text-amber-700 dark:text-amber-300">
                    {pt.memo || "Nội dung chuyển khoản"}
                  </p>
                  <p
                    data-testid="payos-memo"
                    className="font-mono text-sm font-bold break-all text-amber-900 dark:text-amber-200"
                  >
                    {memo || "—"}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => handleCopy(memo, "memo")}
                  disabled={!memo}
                  className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-full border border-amber-300 bg-white px-4 text-xs font-bold text-amber-800 transition-colors hover:bg-amber-100 disabled:cursor-not-allowed disabled:opacity-50 dark:border-amber-800 dark:bg-transparent dark:text-amber-200 dark:hover:bg-amber-950/40"
                  aria-label={pt.copyMemo || "Sao chép nội dung chuyển khoản"}
                >
                  {copiedField === "memo" ? (
                    <Check aria-hidden="true" className="h-4 w-4" />
                  ) : (
                    <Copy aria-hidden="true" className="h-4 w-4" />
                  )}
                  {pt.copy || "Sao chép"}
                </button>
              </div>

              {(promoWalletVnd > 0 || paidWalletVnd > 0) && (
                <dl className="space-y-1 rounded-xl bg-[#F5F5F7] p-3 text-xs dark:bg-[#242424]">
                  <div className="flex justify-between gap-3">
                    <dt className="text-[#6E788C] dark:text-neutral-400">
                      {pt.totalDue || "Tổng cần thanh toán"}
                    </dt>
                    <dd className="font-semibold tabular-nums text-[#14171F] dark:text-white">
                      {formatVnd(totalDueVnd)}
                    </dd>
                  </div>
                  {paidWalletVnd > 0 && (
                    <div className="flex justify-between gap-3">
                      <dt className="text-[#6E788C] dark:text-neutral-400">
                        {pt.paidWallet || "Trừ ví trả trước"}
                      </dt>
                      <dd className="font-semibold tabular-nums text-emerald-700 dark:text-emerald-400">
                        -{formatVnd(paidWalletVnd)}
                      </dd>
                    </div>
                  )}
                  {promoWalletVnd > 0 && (
                    <div className="flex justify-between gap-3">
                      <dt className="text-[#6E788C] dark:text-neutral-400">
                        {pt.promoWallet || "Trừ ví khuyến mãi"}
                      </dt>
                      <dd className="font-semibold tabular-nums text-emerald-700 dark:text-emerald-400">
                        -{formatVnd(promoWalletVnd)}
                      </dd>
                    </div>
                  )}
                </dl>
              )}
            </div>
          </Step>

          <Step
            id="waiting"
            index={3}
            title={pt.steps?.waitingTitle || "Chờ xác nhận"}
            subtitle={pt.steps?.waitingSubtitle || "Hệ thống tự động kiểm tra"}
            open={openStep === "waiting"}
            onToggle={toggleStep}
          >
            <div className="space-y-3">
              <p className="flex items-center gap-2 text-sm text-[#14171F] dark:text-neutral-200">
                <Loader2 aria-hidden="true" className="h-4 w-4 animate-spin text-[#990011] dark:text-[#FF6B6B]" />
                {pt.polling || "Đang chờ PayOS xác nhận giao dịch..."}
              </p>
              <p className="text-xs text-[#6E788C] dark:text-neutral-400">
                {pt.pollingHint ||
                  "Bạn có thể giữ trang này mở. Sau khi thanh toán thành công, hệ thống sẽ tự cập nhật."}
              </p>
              {safeCheckoutUrl ? (
                <a
                  href={safeCheckoutUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-full border border-[#DEE0E5] px-4 text-sm font-bold text-[#14171F] transition-colors hover:bg-[#F7F7F8] dark:border-[#3F3F3F] dark:text-white dark:hover:bg-[#2A2A2A] sm:w-auto"
                >
                  <ExternalLink aria-hidden="true" className="h-4 w-4" />
                  {pt.openGateway || "Mở trang thanh toán PayOS"}
                </a>
              ) : null}
              <p className="flex items-center gap-1.5 text-[11px] text-[#6E788C] dark:text-neutral-400">
                <ShieldCheck aria-hidden="true" className="h-3.5 w-3.5" />
                {pt.secure || "Giao dịch được mã hóa và xác thực bởi PayOS."}
              </p>
            </div>
          </Step>
        </div>
      )}

      {settled && safeCheckoutUrl ? (
        <a
          href={safeCheckoutUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-full border border-[#DEE0E5] px-4 text-sm font-bold text-[#14171F] transition-colors hover:bg-[#F7F7F8] dark:border-[#3F3F3F] dark:text-white dark:hover:bg-[#2A2A2A] sm:w-auto"
        >
          <ExternalLink aria-hidden="true" className="h-4 w-4" />
          {pt.openGateway || "Mở trang thanh toán PayOS"}
        </a>
      ) : null}
    </section>
  )
}

export default PayOSQrCheckoutPanel

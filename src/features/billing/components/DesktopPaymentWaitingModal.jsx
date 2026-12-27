import React, { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { useDispatch } from "react-redux"
import {
  CheckCircle2,
  Clock3,
  ExternalLink,
  Loader2,
  RefreshCw,
  XCircle,
} from "lucide-react"
import Modal from "@/shared/components/ui/Modal"
import PillButton from "@/shared/components/ui/buttons/PillButton"
import { useLanguage } from "@/shared/context/LanguageContext"
import { useGetPaymentResultQuery } from "@/store/api/paymentsApi"
import { baseApi } from "@/store/api/baseApi"
import { plansApi } from "@/store/api/plansApi"
import { openExternalPaymentUrl } from "../utils/desktopPayment"

const POLLING_INTERVAL_MS = 3000
const MAX_WAIT_MS = 15 * 60 * 1000

/**
 * Dual-return waiting modal for PayOS checkout in Catspeak Desktop:
 * 1. Listens to Main's `window.catspeakDesktop.payment.onResult` IPC event
 *    fired by `{scheme}://payment-result` deep links.
 * 2. Polls `GET /api/v1/Payments/result?orderCode=...` every 3s + refetches
 *    immediately on window `focus`/`visibilitychange` as a backup when the OS
 *    blocks the protocol prompt.
 */
const DesktopPaymentWaitingModal = ({
  open,
  checkoutUrl,
  orderCode,
  onClose,
  onPaid,
  onCancelled,
  onManualVerify,
}) => {
  const { t } = useLanguage()
  const dp = t.billing?.desktopPayment || {}
  const dispatch = useDispatch()

  const [settledStatus, setSettledStatus] = useState(null)
  const [timedOut, setTimedOut] = useState(false)
  const [prevOpen, setPrevOpen] = useState(open)
  const [prevOrderCode, setPrevOrderCode] = useState(orderCode)

  const paidHandledRef = useRef(false)
  const cancelledHandledRef = useRef(false)
  const onPaidRef = useRef(onPaid)
  const onCancelledRef = useRef(onCancelled)

  useEffect(() => {
    onPaidRef.current = onPaid
  }, [onPaid])

  useEffect(() => {
    onCancelledRef.current = onCancelled
  }, [onCancelled])

  // Render-time reset when opening a new payment session.
  if (open !== prevOpen || orderCode !== prevOrderCode) {
    setPrevOpen(open)
    setPrevOrderCode(orderCode)
    if (open) {
      setSettledStatus(null)
      setTimedOut(false)
    }
  }

  useEffect(() => {
    if (open) {
      paidHandledRef.current = false
      cancelledHandledRef.current = false
    }
  }, [open, orderCode])

  const numericOrderCode = useMemo(() => {
    if (orderCode === null || orderCode === undefined || orderCode === "") {
      return null
    }
    const asStr = String(orderCode).trim()
    if (!/^[0-9]{1,20}$/.test(asStr)) return null
    const parsed = Number(asStr)
    return Number.isSafeInteger(parsed) && parsed > 0 ? parsed : null
  }, [orderCode])

  const shouldPoll = Boolean(
    open && numericOrderCode && !timedOut && settledStatus === null,
  )

  const {
    data: resultResponse,
    isFetching,
    refetch,
  } = useGetPaymentResultQuery(numericOrderCode, {
    skip: !shouldPoll,
    pollingInterval: shouldPoll ? POLLING_INTERVAL_MS : 0,
  })

  const result = resultResponse?.data ?? resultResponse
  const serverStatus =
    typeof result?.status === "string" ? result.status.toLowerCase() : ""

  const handlePaidOnce = useCallback(
    (meta = {}) => {
      if (paidHandledRef.current) return
      paidHandledRef.current = true
      setSettledStatus("paid")
      dispatch(baseApi.util.invalidateTags(["PaymentHistory"]))
      dispatch(plansApi.util.invalidateTags(["PlanUsage", "Plans"]))
      onPaidRef.current?.({
        orderCode: meta.orderCode ?? orderCode ?? null,
        status: "paid",
        returnTo: meta.returnTo ?? null,
      })
    },
    [dispatch, orderCode],
  )

  const handleCancelledOnce = useCallback(
    (meta = {}) => {
      if (cancelledHandledRef.current) return
      cancelledHandledRef.current = true
      setSettledStatus("cancelled")
      onCancelledRef.current?.({
        orderCode: meta.orderCode ?? orderCode ?? null,
        status: meta.status || "cancelled",
      })
    },
    [orderCode],
  )

  // React to polling results from GET /api/v1/Payments/result.
  useEffect(() => {
    if (!open || !serverStatus) return
    if (serverStatus === "paid") {
      void Promise.resolve().then(() => handlePaidOnce({ orderCode }))
    } else if (
      serverStatus === "cancelled" ||
      serverStatus === "canceled" ||
      serverStatus === "failed"
    ) {
      void Promise.resolve().then(() =>
        handleCancelledOnce({ orderCode, status: serverStatus }),
      )
    }
  }, [open, serverStatus, orderCode, handlePaidOnce, handleCancelledOnce])

  // Listen for `{scheme}://payment-result` deep link events from Electron Main.
  useEffect(() => {
    if (!open) return undefined
    const paymentBridge =
      typeof window !== "undefined" ? window.catspeakDesktop?.payment : undefined
    if (!paymentBridge || typeof paymentBridge.onResult !== "function") {
      return undefined
    }

    const handlePaymentEvent = (event) => {
      if (!event || typeof event !== "object") return
      if (
        orderCode !== null &&
        orderCode !== undefined &&
        event.orderCode !== null &&
        event.orderCode !== undefined &&
        String(event.orderCode) !== String(orderCode)
      ) {
        return
      }

      const eventStatus = String(event.status || "").toLowerCase()
      if (eventStatus === "paid" || event.isFree === true) {
        handlePaidOnce({
          orderCode: event.orderCode ?? orderCode,
          returnTo: event.returnTo ?? null,
        })
        return
      }
      if (eventStatus === "cancelled" || eventStatus === "failed") {
        handleCancelledOnce({
          orderCode: event.orderCode ?? orderCode,
          status: eventStatus,
        })
        return
      }
      if (eventStatus === "pending" && numericOrderCode) {
        refetch()
      }
    }

    const unsubscribe = paymentBridge.onResult(handlePaymentEvent)
    return () => {
      if (typeof unsubscribe === "function") {
        unsubscribe()
      } else if (typeof paymentBridge.offResult === "function") {
        paymentBridge.offResult(handlePaymentEvent)
      }
    }
  }, [
    open,
    orderCode,
    numericOrderCode,
    handlePaidOnce,
    handleCancelledOnce,
    refetch,
  ])

  // Immediate refetch on window focus / visibility return.
  useEffect(() => {
    if (!shouldPoll) return undefined
    const triggerRefetch = () => {
      if (typeof document !== "undefined" && document.hidden) return
      refetch()
    }
    window.addEventListener("focus", triggerRefetch)
    document.addEventListener("visibilitychange", triggerRefetch)
    return () => {
      window.removeEventListener("focus", triggerRefetch)
      document.removeEventListener("visibilitychange", triggerRefetch)
    }
  }, [shouldPoll, refetch])

  // Auto-stop polling after 15 minutes so an abandoned browser tab does not
  // poll indefinitely.
  useEffect(() => {
    if (!shouldPoll) return undefined
    const timerId = setTimeout(() => {
      setTimedOut(true)
    }, MAX_WAIT_MS)
    return () => clearTimeout(timerId)
  }, [shouldPoll])

  const handleCheckNow = () => {
    if (numericOrderCode) {
      setTimedOut(false)
      if (!timedOut) {
        refetch()
      }
      return
    }
    onManualVerify?.()
  }

  const handleReopenPayment = () => {
    if (checkoutUrl) {
      void openExternalPaymentUrl(checkoutUrl)
    }
  }

  const formattedOrderCode =
    orderCode !== null && orderCode !== undefined && orderCode !== ""
      ? (dp.orderCodeLabel || "Order code: #{{orderCode}}").replaceAll(
          "{{orderCode}}",
          () => String(orderCode),
        )
      : null

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={dp.title || "Complete payment in your browser"}
      description={
        dp.subtitle ||
        "We opened PayOS in your default browser. This window will update automatically once payment completes."
      }
      className="w-full md:max-w-[480px]"
    >
      <div className="flex flex-col items-center gap-4 py-2 text-center">
        {settledStatus === "paid" ? (
          <div className="flex h-14 w-14 items-center justify-center rounded-full bg-[#E5F7ED] text-green-700 dark:bg-emerald-950/40 dark:text-emerald-300">
            <CheckCircle2 size={30} />
          </div>
        ) : settledStatus === "cancelled" ? (
          <div className="flex h-14 w-14 items-center justify-center rounded-full bg-neutral-100 text-neutral-600 dark:bg-neutral-800 dark:text-neutral-300">
            <XCircle size={30} />
          </div>
        ) : timedOut ? (
          <div className="flex h-14 w-14 items-center justify-center rounded-full bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300">
            <Clock3 size={30} />
          </div>
        ) : (
          <div className="flex h-14 w-14 items-center justify-center rounded-full bg-cath-red-700/10 text-cath-red-700 dark:bg-red-950/40 dark:text-red-400">
            <Loader2 size={28} className="animate-spin" />
          </div>
        )}

        <div className="flex flex-col gap-1.5">
          <p className="text-base font-bold text-foreground dark:text-white">
            {settledStatus === "paid"
              ? dp.completedTitle || "Payment confirmed!"
              : settledStatus === "cancelled"
                ? dp.cancelledTitle || "Payment was cancelled"
                : dp.waitingStatus || "Waiting for payment confirmation…"}
          </p>

          {formattedOrderCode && (
            <p className="font-mono text-xs text-secondary dark:text-[#AAAAAA]">
              {formattedOrderCode}
            </p>
          )}

          {timedOut && settledStatus === null && (
            <p className="text-xs leading-relaxed text-amber-700 dark:text-amber-300">
              {dp.timeoutHint ||
                "Automatic status check paused. Click Check status now if you have completed payment."}
            </p>
          )}
        </div>

        <div className="mt-2 flex w-full flex-col gap-2.5">
          {settledStatus !== "paid" && (
            <PillButton
              variant="primary"
              className="w-full"
              startIcon={<RefreshCw size={16} />}
              loading={Boolean(numericOrderCode && isFetching)}
              onClick={handleCheckNow}
            >
              {dp.checkStatusNow || "Check status now"}
            </PillButton>
          )}

          {checkoutUrl && settledStatus !== "paid" && (
            <PillButton
              variant="secondary"
              className="w-full"
              startIcon={<ExternalLink size={16} />}
              onClick={handleReopenPayment}
            >
              {dp.reopenPaymentPage || "Reopen payment page"}
            </PillButton>
          )}

          <PillButton
            variant="outline"
            className="w-full"
            onClick={onClose}
          >
            {dp.close || "Close"}
          </PillButton>
        </div>
      </div>
    </Modal>
  )
}

export default DesktopPaymentWaitingModal

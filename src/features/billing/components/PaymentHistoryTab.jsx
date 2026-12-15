import React, { useState, useMemo } from "react"
import {
  useGetBillingOrdersQuery,
  useGetPaymentHistoryQuery,
  useRepayMutation,
} from "@/store/api/paymentsApi"
import { useLanguage } from "@/shared/context/LanguageContext"
import { Pagination } from "@/shared/components/ui/navigation"
import BillingFilters from "./BillingFilters"
import BillingTable from "./BillingTable"
import ReportIssueModal from "../invoices/components/ReportIssueModal"
import RequestRefundModal from "@/features/refunds/components/RequestRefundModal"
import RequestRefundModalV2 from "./RequestRefundModalV2"

import { useTimezone } from "@/shared/hooks/useTimezone"
import PaymentHistorySkeleton from "./PaymentHistorySkeleton"
import { useSubmitLock } from "@/shared/hooks/useSubmitLock"
import { toast } from "react-hot-toast"
import { getSafeGatewayCheckoutUrl } from "../utils/safeBillingUrl"

const ITEMS_PER_PAGE = 5

const V2_STATUS_TO_LEGACY = {
  Paid: 1,
  PartiallyRefunded: 4,
  Refunded: 4,
  Pending: 3,
  PendingPayment: 3,
  Failed: 2,
  Disputed: 2,
  Underpaid: 2,
  Overpaid: 2,
  LatePaymentReceived: 2,
  Cancelled: 0,
  Expired: 0,
}

const hasOrderCode = (orderCode) =>
  typeof orderCode === "string" && orderCode.trim() !== ""

const normalizeV2OrderRow = (order) => ({
  paymentOrderId: order.paymentOrderId ?? order.id,
  orderCode: order.orderCode,
  productType: order.productType,
  provider: order.provider,
  gatewayDueVnd: Number(order.gatewayDueVnd ?? 0),
  paidWalletVnd: Number(order.paidWalletVnd ?? 0),
  promoWalletVnd: Number(order.promoWalletVnd ?? 0),
  totalDueVnd: Number(order.totalDueVnd ?? 0),
  amount: Number(order.totalDueVnd ?? 0),
  method:
    order.provider || (Number(order.gatewayDueVnd ?? 0) === 0 ? "Wallet" : "—"),
  status: V2_STATUS_TO_LEGACY[order.status] ?? 3,
  v2Status: order.status,
  createDate: order.paidAtUtc || order.createdAtUtc,
  canRefund: order.status === "Paid" || order.status === "PartiallyRefunded",
  isV2Order: true,
})

export default function PaymentHistoryTab() {
  const { t } = useLanguage()
  const { parseIsoToZoneDate } = useTimezone()
  const hist = t.billing?.history || {}

  const STATUS_MAP = {
    1: {
      label: hist.statuses?.success || "Success",
      styles: "bg-[#E5F7ED] dark:bg-emerald-950/40 text-green-700 dark:text-emerald-400 border border-green-200/60 dark:border-emerald-900/40",
    },
    2: {
      label: hist.statuses?.failed || "Failed",
      styles: "bg-[#FDE8E8] dark:bg-rose-950/40 text-red-700 dark:text-red-400 border border-red-200/60 dark:border-rose-900/40",
    },
    3: {
      label: hist.statuses?.pending || "Pending",
      styles: "bg-[#FFFBEA] dark:bg-amber-950/40 text-yellow-700 dark:text-amber-400 border border-yellow-200/60 dark:border-amber-900/40",
    },
    4: {
      label: hist.statuses?.refunded || "Refunded",
      styles: "bg-[#EBF5FF] dark:bg-blue-950/40 text-blue-700 dark:text-blue-400 border border-blue-200/60 dark:border-blue-900/40",
    },
    0: {
      label: hist.statuses?.cancelled || "Cancelled",
      styles: "bg-[#F3F3F3] dark:bg-neutral-800 text-[#7A7574] dark:text-neutral-300 border border-gray-200 dark:border-neutral-700",
    },
  }

  const { data: invoices = [], isLoading: isLoadingLegacy } =
    useGetPaymentHistoryQuery()
  // Ticket #27D: v2 orders live on `v1/billing/orders`; merge them with legacy
  // `PaymentNotifications` rows (v2 wins on `orderCode`) so runtime users can
  // trigger RequestRefundModalV2 directly for v2 Class/Subscription orders.
  const { data: billingOrders = [], isLoading: isLoadingV2 } =
    useGetBillingOrdersQuery({
      page: 1,
      pageSize: 50,
    })
  const [repay] = useRepayMutation()

  // State for modals & actions
  const [reportTargetPaymentId, setReportTargetPaymentId] = useState(null)
  const [refundTargetInvoice, setRefundTargetInvoice] = useState(null)
  const [repayingId, setRepayingId] = useState(null)

  // Filters
  const [searchQuery, setSearchQuery] = useState("")
  const [dateFilter, setDateFilter] = useState("all")
  const [statusFilter, setStatusFilter] = useState("all")
  const [currentPage, setCurrentPage] = useState(1)

  // Filter logic
  const v2OrdersList = useMemo(
    () =>
      Array.isArray(billingOrders)
        ? billingOrders
        : billingOrders?.items || billingOrders?.data || [],
    [billingOrders],
  )

  const v2OrdersByCode = useMemo(() => {
    const map = new Map()
    v2OrdersList.forEach((order) => {
      if (hasOrderCode(order?.orderCode)) {
        map.set(String(order.orderCode), order)
      }
    })
    return map
  }, [v2OrdersList])

  const mergedInvoices = useMemo(() => {
    const byKey = new Map()
    v2OrdersList.forEach((order) => {
      if (!order) return
      const key = hasOrderCode(order.orderCode)
        ? `code:${String(order.orderCode)}`
        : `v2:${String(order.paymentOrderId ?? order.id)}`
      byKey.set(key, normalizeV2OrderRow(order))
    })
    invoices.forEach((inv) => {
      if (!inv) return
      const key = hasOrderCode(inv.orderCode)
        ? `code:${String(inv.orderCode)}`
        : `legacy:${String(inv.paymentId)}`
      const existing = byKey.get(key)
      if (!existing) {
        byKey.set(key, inv)
      } else if (!existing.paymentId && inv.paymentId) {
        byKey.set(key, { ...inv, ...existing, paymentId: inv.paymentId })
      }
    })
    return Array.from(byKey.values()).sort(
      (a, b) =>
        new Date(b.createDate || 0).getTime() -
        new Date(a.createDate || 0).getTime(),
    )
  }, [v2OrdersList, invoices])

  const refundV2Order = useMemo(() => {
    if (!refundTargetInvoice) return null
    if (refundTargetInvoice.paymentOrderId) {
      return {
        paymentOrderId: refundTargetInvoice.paymentOrderId,
        orderCode: refundTargetInvoice.orderCode,
        provider: refundTargetInvoice.provider,
        gatewayDueVnd:
          refundTargetInvoice.gatewayDueVnd ?? refundTargetInvoice.totalDueVnd,
      }
    }
    if (!hasOrderCode(refundTargetInvoice.orderCode)) return null
    return v2OrdersByCode.get(String(refundTargetInvoice.orderCode)) || null
  }, [refundTargetInvoice, v2OrdersByCode])

  const filteredInvoices = useMemo(() => {
    return mergedInvoices.filter((inv) => {
      const searchStr = searchQuery.toLowerCase()
      const matchesSearch =
        !searchQuery ||
        inv.orderCode?.toString().toLowerCase().includes(searchStr)

      const matchesStatus =
        statusFilter === "all" || inv.status.toString() === statusFilter

      let matchesDate = true
      if (dateFilter !== "all") {
        const invDate =
          parseIsoToZoneDate(inv.createDate) || new Date(inv.createDate)
        const now = new Date()
        if (dateFilter === "week") {
          matchesDate =
            invDate >= new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000)
        } else if (dateFilter === "month") {
          matchesDate =
            invDate >= new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000)
        }
      }
      return matchesSearch && matchesStatus && matchesDate
    })
  }, [
    mergedInvoices,
    searchQuery,
    statusFilter,
    dateFilter,
    parseIsoToZoneDate,
  ])

  const totalPages = Math.max(
    1,
    Math.ceil(filteredInvoices.length / ITEMS_PER_PAGE),
  )
  const paginatedInvoices = filteredInvoices.slice(
    (currentPage - 1) * ITEMS_PER_PAGE,
    currentPage * ITEMS_PER_PAGE,
  )

  const handleSearchChange = (val) => {
    setSearchQuery(val)
    setCurrentPage(1)
  }
  const handleDateFilterChange = (val) => {
    setDateFilter(val)
    setCurrentPage(1)
  }
  const handleStatusFilterChange = (val) => {
    setStatusFilter(val)
    setCurrentPage(1)
  }

  const handleReport = (invoice) => {
    setReportTargetPaymentId(invoice.paymentId || invoice.orderCode)
  }

  const handleRefund = (invoice) => {
    setRefundTargetInvoice(invoice)
  }

  const { runLocked } = useSubmitLock()

  const handleRepay = async (invoice) => {
    await runLocked(async () => {
      try {
        setRepayingId(invoice.paymentId)
        const res = await repay({
          paymentId: invoice.paymentId,
          returnUrl: `${window.location.origin}/billing/result`,
          cancelUrl: `${window.location.origin}/billing/result`,
        }).unwrap()

        const checkoutUrl = res?.checkoutUrl || res?.data?.checkoutUrl
        if (checkoutUrl) {
          const safeCheckoutUrl = getSafeGatewayCheckoutUrl(checkoutUrl, {
            allowSandbox: import.meta.env.DEV,
          })
          if (!safeCheckoutUrl) {
            toast.error(
              t?.billing?.checkout?.invalidPaymentUrl ||
                "Invalid payment link. Please try again.",
            )
          } else {
            window.location.href = safeCheckoutUrl
          }
        }
      } catch (err) {
        console.error("Failed to repay order:", err)
      } finally {
        setRepayingId(null)
      }
    })
  }

  if (
    (isLoadingLegacy && isLoadingV2) ||
    ((isLoadingLegacy || isLoadingV2) && mergedInvoices.length === 0)
  ) {
    return <PaymentHistorySkeleton />
  }

  return (
    <div className="!justify-start min-h-[500px]">
      {/* Filters */}
      <BillingFilters
        searchQuery={searchQuery}
        onSearchChange={handleSearchChange}
        dateFilter={dateFilter}
        onDateFilterChange={handleDateFilterChange}
        statusFilter={statusFilter}
        onStatusFilterChange={handleStatusFilterChange}
        t={t}
      />

      {/* Table */}
      <BillingTable
        invoices={paginatedInvoices}
        statusMap={STATUS_MAP}
        onReport={handleReport}
        onRepay={handleRepay}
        onRefund={handleRefund}
        repayingId={repayingId}
        t={t}
      />

      {/* Pagination */}
      {filteredInvoices.length > ITEMS_PER_PAGE && (
        <Pagination
          page={currentPage}
          totalPages={totalPages}
          onChangePage={setCurrentPage}
        />
      )}

      {/* Report Issue Modal */}
      {Boolean(reportTargetPaymentId) && (
        <ReportIssueModal
          isOpen={Boolean(reportTargetPaymentId)}
          paymentId={reportTargetPaymentId}
          onClose={() => setReportTargetPaymentId(null)}
        />
      )}

      {/* Request Refund Modal: v2 (paymentOrderId) or legacy numeric paymentId */}
      {Boolean(refundTargetInvoice) &&
        (refundV2Order ? (
          <RequestRefundModalV2
            isOpen
            order={refundV2Order}
            onClose={() => setRefundTargetInvoice(null)}
            onSubmitted={() => setRefundTargetInvoice(null)}
          />
        ) : (
          <RequestRefundModal
            isOpen
            paymentId={refundTargetInvoice?.paymentId}
            orderCode={refundTargetInvoice?.orderCode}
            onClose={() => setRefundTargetInvoice(null)}
          />
        ))}
    </div>
  )
}

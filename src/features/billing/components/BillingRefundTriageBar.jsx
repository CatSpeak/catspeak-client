import React, { useMemo, useState } from "react"
import { useNavigate } from "react-router-dom"
import { toast } from "react-hot-toast"
import { useLanguage } from "@/shared/context/LanguageContext"
import PriorityActionTriageStrip from "./PriorityActionTriageStrip"
import {
  REFUND_DESTINATION,
  REFUND_STATUS,
  useConvertBillingRefundToWalletMutation,
  useGetBillingRefundsQuery,
  useSelectBillingRefundDestinationMutation,
} from "../api/billingRefundsApi"

const ALERT_STATUSES = [
  REFUND_STATUS.AwaitingDestinationChoice,
  REFUND_STATUS.NeedsBankCorrection,
]

/**
 * Ticket #27D part 2: surfaces refunds that block on the learner — destination
 * choice or a bank correction — directly under the /billing header.
 */
export default function BillingRefundTriageBar() {
  const navigate = useNavigate()
  const { t } = useLanguage()
  const { data } = useGetBillingRefundsQuery({ page: 1, pageSize: 20 })
  const [selectDestination] =
    useSelectBillingRefundDestinationMutation()
  const [convertToWallet] = useConvertBillingRefundToWalletMutation()
  const [busyRefundId, setBusyRefundId] = useState(null)

  const refundAlerts = useMemo(() => {
    const rows = Array.isArray(data) ? data : data?.items || data?.data || []
    return rows
      .filter((row) => ALERT_STATUSES.includes(row?.status))
      .slice(0, 5)
  }, [data])

  if (refundAlerts.length === 0) return null

  const handleOpenDetail = (refundId) =>
    navigate(
      `/billing?tab=refunds&refundId=${encodeURIComponent(String(refundId))}`,
    )

  const handleInstantPaidCredit = async (refundId) => {
    setBusyRefundId(refundId)
    try {
      const alert = refundAlerts.find(
        (row) => String(row.refundId ?? row.id) === String(refundId),
      )
      if (alert?.status === REFUND_STATUS.NeedsBankCorrection) {
        await convertToWallet({ refundId }).unwrap()
      } else {
        await selectDestination({
          refundId,
          destinationType: REFUND_DESTINATION.WalletPaidCredit,
        }).unwrap()
      }
    } catch (err) {
      const code = err?.data?.errorCode || err?.data?.code
      const msg =
        (code && t?.billing?.errorCodes?.[code]) ||
        err?.data?.message ||
        t?.billing?.errorCodes?.COMMON_INTERNAL_SERVER_ERROR
      if (msg) toast.error(msg)
      handleOpenDetail(refundId)
    } finally {
      setBusyRefundId(null)
    }
  }

  return (
    <div data-testid="billing-refund-triage-bar">
      <PriorityActionTriageStrip
        refundAlerts={refundAlerts}
        onSelectInstantPaidCredit={handleInstantPaidCredit}
        onOpenRefundDetail={handleOpenDetail}
        busyRefundId={busyRefundId}
      />
    </div>
  )
}

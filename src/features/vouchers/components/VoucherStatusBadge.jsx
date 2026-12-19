import React from "react"
import { VOUCHER_STATUS_CONFIG, VOUCHER_STATUS_VALUES } from "../constants/voucherConstants"
import { useLanguage } from "@/shared/context/LanguageContext"

const NUMERIC_STATUS_KEY_MAP = Object.entries(VOUCHER_STATUS_VALUES).reduce(
  (acc, [key, num]) => {
    acc[num] = key
    return acc
  },
  {},
)

const VoucherStatusBadge = ({ status, className = "" }) => {
  const { t } = useLanguage()
  const vt = t.vouchers || {}

  const numericCode =
    typeof status === "number" || (typeof status === "string" && /^\d+$/.test(status.trim()))
      ? Number(status)
      : null
  const resolvedKey =
    (numericCode !== null ? NUMERIC_STATUS_KEY_MAP[numericCode] : null) || status

  const config = VOUCHER_STATUS_CONFIG[resolvedKey] || {
    badgeClass:
      "bg-gray-100 dark:bg-[#272727] text-gray-700 dark:text-neutral-300 border-gray-200 dark:border-[#3F3F3F]",
    dotClass: "bg-gray-400",
    defaultLabel: resolvedKey || "Unknown",
  }

  const label = (vt.status && vt.status[resolvedKey]) || config.defaultLabel

  return (
    <span
      className={`inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 px-2.5 py-0.5 rounded-full text-xs font-semibold border ${config.badgeClass} ${className}`}
    >
      <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${config.dotClass}`} />
      <span>{label}</span>
    </span>
  )
}

export default VoucherStatusBadge

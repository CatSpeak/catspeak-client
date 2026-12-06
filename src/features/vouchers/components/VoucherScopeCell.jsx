import React from "react"
import { Eye, Link2Off } from "lucide-react"
import { useLanguage } from "@/shared/context/LanguageContext"
import { getVoucherTargetDisplay } from "../utils/voucherTargets"

const chipClass =
  "inline-flex max-w-full items-center rounded-full border border-border bg-slate-50 px-2 py-0.5 text-[11px] font-medium text-gray-700 dark:border-[#3F3F3F] dark:bg-[#272727] dark:text-neutral-200"

/**
 * VoucherScopeCell - shared "Phạm vi / Khóa học" chips used by the voucher
 * table, card, and detail page. Shows up to two linked targets plus a "+N"
 * overflow pill, and a read-only badge for CatSpeak vouchers.
 */
const VoucherScopeCell = ({ voucher, className = "" }) => {
  const { t } = useLanguage()
  const vt = t?.vouchers || {}
  const display = getVoucherTargetDisplay(voucher, t)
  const visibleItems = display.items.slice(0, 2)

  return (
    <div
      className={`flex min-w-0 flex-wrap items-center gap-1 ${className}`}
      data-testid="voucher-scope-cell"
    >
      {display.readOnly && (
        <span className="inline-flex items-center gap-1 whitespace-nowrap rounded-full border border-amber-300 bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-800 dark:border-amber-700 dark:bg-amber-950/40 dark:text-amber-300">
          <Eye size={11} aria-hidden="true" />
          {vt.catSpeakReadOnly || "CatSpeak (Chỉ xem)"}
        </span>
      )}

      {display.type === "all" ? (
        <span className={`${chipClass} whitespace-nowrap`}>{display.label}</span>
      ) : display.items.length === 0 ? (
        <span className="inline-flex items-center gap-1 whitespace-nowrap rounded-full border border-dashed border-border px-2 py-0.5 text-[11px] font-medium text-secondary dark:border-[#3F3F3F] dark:text-neutral-400">
          <Link2Off size={11} aria-hidden="true" />
          {vt.noLinkedTargets || "Chưa liên kết"}
        </span>
      ) : (
        <>
          {visibleItems.map((name, index) => (
            <span
              key={`${name}-${index}`}
              className={`${chipClass} truncate`}
              title={name}
            >
              {name}
            </span>
          ))}
          {display.overflow > 0 && (
            <span
              className="inline-flex shrink-0 items-center rounded-full bg-cath-red-700/10 px-2 py-0.5 text-[11px] font-bold text-cath-red-700 dark:bg-red-950/50 dark:text-red-300"
              title={display.items.slice(2).join(", ")}
            >
              +{display.overflow}
            </span>
          )}
        </>
      )}
    </div>
  )
}

export default VoucherScopeCell

import React, { useState } from "react"
import { Copy, Check } from "lucide-react"
import { toast } from "react-hot-toast"
import VoucherStatusBadge from "./VoucherStatusBadge"
import VoucherScopeCell from "./VoucherScopeCell"
import { PillButton, IconButton } from "@/shared/components/ui/buttons"
import { formatDiscountBadgeText } from "../utils/voucherTransforms"
import {
  canDeleteVoucher,
  canEditVoucher,
  canLinkVoucherTargets,
  canManageVoucher,
} from "../utils/voucherTargets"
import { useLanguage } from "@/shared/context/LanguageContext"
import { useTimezone } from "@/shared/hooks/useTimezone"

const VoucherCard = ({
  voucher = {},
  onViewDetails,
  onEditDraft,
  onLinkTargets,
  onDelete,
  onOpenTransfer,
  onOpenRejection,
  onOpenStop,
}) => {
  const { t } = useLanguage()
  const vt = t.vouchers || {}
  const { formatDate } = useTimezone()
  const [copied, setCopied] = useState(false)

  const handleCopy = (e) => {
    e.stopPropagation()
    if (!voucher.code) return
    navigator.clipboard.writeText(voucher.code)
    setCopied(true)
    toast.success(vt.actions?.copied || "Đã sao chép mã voucher!")
    setTimeout(() => setCopied(false), 2000)
  }

  const used = voucher.usedCount || 0
  const limit = voucher.totalUsageLimit || 0

  const status = voucher.status
  const isActive = status === "Active" || status === 2 || status === "HOẠT ĐỘNG"
  const isPendingDeposit =
    status === "PendingDeposit" ||
    status === "PendingApproval" ||
    status === 6 ||
    status === 7
  const isRejected = status === "Rejected" || status === 8

  const canManage = canManageVoucher(voucher)
  const canEdit = canEditVoucher(voucher)
  const canLink = canLinkVoucherTargets(voucher)
  const canDelete = canDeleteVoucher(voucher)

  // Format validity matching VoucherTable
  const renderValidity = () => {
    if (voucher.isNeverExpired) {
      return vt.table?.neverExpired || "Không giới hạn"
    }
    const from = voucher.validFrom ? formatDate(voucher.validFrom) : null
    const to = voucher.validTo ? formatDate(voucher.validTo) : null

    if (from && to) {
      return `${from} - ${to}`
    }
    if (from) {
      return `${vt.table?.from || "Từ"} ${from}`
    }
    if (to) {
      return `${vt.table?.to || "Đến"} ${to}`
    }
    return "-"
  }

  const hasActions =
    (canManage && isActive && onOpenStop) ||
    (isPendingDeposit && onOpenTransfer) ||
    (isRejected && onOpenRejection) ||
    (canEdit && onEditDraft) ||
    (canLink && onLinkTargets) ||
    (canDelete && onDelete)

  return (
    <div
      onClick={() => onViewDetails?.(voucher)}
      className="rounded-xl bg-white dark:bg-[#1A1A1A] border border-border dark:border-[#3F3F3F] cursor-pointer"
    >
      {/* Header: Code & Status Badge */}
      <div className="h-[56px] px-4 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <span className="font-bold text-gray-900 dark:text-white truncate">
            {voucher.code || "-"}
          </span>
          <IconButton
            size="sm"
            variant="ghost"
            onClick={handleCopy}
            title={vt.actions?.copy || "Sao chép"}
          >
            {copied ? (
              <Check className="text-emerald-600 dark:text-emerald-400" />
            ) : (
              <Copy className="dark:text-neutral-300" />
            )}
          </IconButton>
        </div>

        <VoucherStatusBadge status={voucher.status} />
      </div>

      {/* Stacked Key-Value List matching Table columns */}
      <div className="px-4 flex flex-col gap-1">
        {/* Tên voucher */}
        <div className="flex items-center justify-between gap-4">
          <span className="text-secondary dark:text-neutral-400 shrink-0">
            {vt.table?.title || "Tên voucher"}
          </span>
          <span className="text-right truncate text-gray-800 dark:text-neutral-200">
            {voucher.title}
          </span>
        </div>

        {/* Mức giảm */}
        <div className="flex items-center justify-between gap-4">
          <span className="text-secondary dark:text-neutral-400 shrink-0">
            {vt.table?.discount || "Mức giảm"}
          </span>
          <span className="text-cath-red-700 dark:text-red-400 font-medium text-right truncate">
            {formatDiscountBadgeText(voucher)}
          </span>
        </div>

        {/* Hiệu lực */}
        <div className="flex items-center justify-between gap-4">
          <span className="text-secondary dark:text-neutral-400 shrink-0">
            {vt.table?.validity || "Hiệu lực"}
          </span>
          <span className="text-right truncate text-gray-800 dark:text-neutral-200">
            {renderValidity()}
          </span>
        </div>

        {/* Đã dùng */}
        <div className="flex items-center justify-between gap-4">
          <span className="text-secondary dark:text-neutral-400 shrink-0">
            {vt.table?.usage || "Đã dùng"}
          </span>
          <span className="text-right truncate text-gray-800 dark:text-neutral-200">
            {used} / {limit > 0 ? limit : "∞"}
          </span>
        </div>
      </div>

      {/* Phạm vi / Khóa học */}
      <div className="px-4 pt-2 flex flex-col gap-1.5">
        <span className="text-secondary dark:text-neutral-400">
          {vt.table?.scopeTargets || "Phạm vi / Khóa học"}
        </span>
        <VoucherScopeCell voucher={voucher} />
      </div>

      {/* Footer Actions */}
      {hasActions && (
        <div
          className="p-4 flex flex-wrap items-center justify-end gap-2"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Active: Dừng sớm */}
          {canManage && isActive && onOpenStop && (
            <PillButton
              type="button"
              variant="secondary"
              innerClassName="text-red-600 dark:text-red-400"
              onClick={(e) => {
                e.stopPropagation()
                onOpenStop(voucher)
              }}
            >
              {vt.actions?.stopEarly || "Dừng sớm"}
            </PillButton>
          )}

          {/* Chờ nạp cọc: Xem thông tin chuyển khoản */}
          {isPendingDeposit && onOpenTransfer && (
            <PillButton
              type="button"
              variant="secondary"
              onClick={(e) => {
                e.stopPropagation()
                onOpenTransfer(voucher)
              }}
            >
              {vt.actions?.viewTransferInfo || "Thông tin CK"}
            </PillButton>
          )}

          {/* Bị từ chối: Xem lý do từ chối */}
          {isRejected && onOpenRejection && (
            <PillButton
              type="button"
              variant="secondary"
              onClick={(e) => {
                e.stopPropagation()
                onOpenRejection(voucher)
              }}
            >
              {vt.actions?.viewRejectionReason || "Lý do từ chối"}
            </PillButton>
          )}

          {/* Draft / Rejected: Chỉnh sửa */}
          {canEdit && onEditDraft && (
            <PillButton
              type="button"
              variant="secondary"
              onClick={(e) => {
                e.stopPropagation()
                onEditDraft(voucher)
              }}
            >
              {vt.actions?.edit || "Chỉnh sửa"}
            </PillButton>
          )}

          {/* Draft / Rejected: Liên kết khóa học */}
          {canLink && onLinkTargets && (
            <PillButton
              type="button"
              variant="secondary"
              onClick={(e) => {
                e.stopPropagation()
                onLinkTargets(voucher)
              }}
            >
              {vt.actions?.linkTargets || "Liên kết"}
            </PillButton>
          )}

          {/* Chưa dùng: Xóa */}
          {canDelete && onDelete && (
            <PillButton
              type="button"
              variant="secondary"
              innerClassName="text-red-600 dark:text-red-400"
              onClick={(e) => {
                e.stopPropagation()
                onDelete(voucher)
              }}
            >
              {vt.actions?.delete || "Xóa"}
            </PillButton>
          )}
        </div>
      )}
    </div>
  )
}

export default VoucherCard

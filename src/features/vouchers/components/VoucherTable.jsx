import React, { useState } from "react"
import { useNavigate } from "react-router-dom"
import {
  MoreVertical,
  Eye,
  Edit3,
  Ticket,
  Ban,
  QrCode,
  AlertCircle,
  Link2,
  Trash2,
} from "lucide-react"
import { toast } from "react-hot-toast"
import DataTable from "@/shared/components/ui/DataTable"
import Popover from "@/shared/components/ui/Popover"
import MenuItem, { MenuList } from "@/shared/components/ui/MenuItem"
import { IconButton } from "@/shared/components/ui/buttons"
import VoucherStatusBadge from "./VoucherStatusBadge"
import VoucherCard from "./VoucherCard"
import VoucherScopeCell from "./VoucherScopeCell"
import StopVoucherModal from "./detail/StopVoucherModal"
import TransferInfoModal from "./detail/TransferInfoModal"
import RejectionReasonModal from "./detail/RejectionReasonModal"
import LinkVoucherTargetsModal from "./LinkVoucherTargetsModal"
import DeleteVoucherModal from "./DeleteVoucherModal"
import { useStopVoucherMutation } from "../api/vouchersApi"
import { formatCurrency } from "../utils/voucherTransforms"
import { DISCOUNT_TYPES } from "../constants/voucherConstants"
import {
  canDeleteVoucher,
  canEditVoucher,
  canLinkVoucherTargets,
  canManageVoucher,
} from "../utils/voucherTargets"
import { useLanguage } from "@/shared/context/LanguageContext"
import { useTimezone } from "@/shared/hooks/useTimezone"

const VoucherTable = ({
  vouchers = [],
  onViewDetails,
  onEditDraft,
  onRefresh,
  className = "",
}) => {
  const navigate = useNavigate()
  const { t } = useLanguage()
  const vt = t.vouchers || {}
  const { formatDate } = useTimezone()

  // Modal States
  const [selectedVoucherForStop, setSelectedVoucherForStop] = useState(null)
  const [selectedVoucherForTransfer, setSelectedVoucherForTransfer] =
    useState(null)
  const [selectedVoucherForRejection, setSelectedVoucherForRejection] =
    useState(null)
  const [selectedVoucherForLink, setSelectedVoucherForLink] = useState(null)
  const [selectedVoucherForDelete, setSelectedVoucherForDelete] =
    useState(null)

  // API Mutations
  const [stopVoucherMutation, { isLoading: isStopping }] =
    useStopVoucherMutation()

  const handleViewDetails = (voucher) => {
    if (onViewDetails) {
      onViewDetails(voucher)
    } else {
      navigate(`/workspace/vouchers/${voucher.id}`)
    }
  }

  const handleEdit = (voucher) => {
    if (onEditDraft) {
      onEditDraft(voucher)
    } else {
      navigate(`/workspace/vouchers/edit/${voucher.id}`)
    }
  }

  // Handle Stop Early confirm (POST /api/vouchers/{id}/stop)
  const handleConfirmStop = async () => {
    if (!selectedVoucherForStop) return
    try {
      await stopVoucherMutation(selectedVoucherForStop.id).unwrap()
      toast.success(
        vt.modals?.stopSuccess || "Đã dừng hoạt động voucher thành công!",
      )
    } catch (err) {
      console.error("Stop voucher error:", err)
      const msg =
        err?.data?.message ||
        err?.data?.data?.message ||
        vt.modals?.stopError ||
        "Có lỗi xảy ra khi dừng voucher. Vui lòng thử lại."
      toast.error(msg)
    } finally {
      setSelectedVoucherForStop(null)
    }
  }

  const columns = [
    {
      key: "code",
      label: vt.table?.code || "Mã voucher",
      headerClassName: "!px-3 !py-3 whitespace-nowrap",
      className: "!px-3 !py-3 font-bold whitespace-nowrap",
    },
    {
      key: "title",
      label: vt.table?.title || "Tên voucher",
      headerClassName: "!px-3 !py-3 max-w-[170px]",
      className: "!px-3 !py-3 max-w-[170px]",
      render: (voucher) => (
        <span className="line-clamp-1" title={voucher.title || "-"}>
          {voucher.title || "-"}
        </span>
      ),
    },
    {
      key: "discountType",
      label: vt.table?.discountType || "Loại giảm",
      headerClassName: "!px-3 !py-3 whitespace-nowrap",
      className: "!px-3 !py-3 whitespace-nowrap",
      render: (voucher) => {
        const isPercent =
          voucher.discountType === DISCOUNT_TYPES.PERCENTAGE ||
          voucher.discountType === 1 ||
          voucher.discountType === "Percentage"

        return isPercent
          ? vt.table?.percent || "Phần trăm"
          : vt.table?.fixed || "Cố định"
      },
    },
    {
      key: "discount",
      label: vt.table?.discount || "Mức giảm",
      headerClassName: "!px-3 !py-3 whitespace-nowrap",
      className:
        "!px-3 !py-3 font-bold text-cath-red-700 dark:text-red-400 whitespace-nowrap",
      render: (voucher) => {
        const isPercent =
          voucher.discountType === DISCOUNT_TYPES.PERCENTAGE ||
          voucher.discountType === 1 ||
          voucher.discountType === "Percentage"

        return isPercent
          ? `${voucher.discountValue}%`
          : formatCurrency(voucher.discountValue)
      },
    },
    {
      key: "scope",
      label: vt.table?.scopeTargets || "Phạm vi / Khóa học",
      headerClassName: "!px-3 !py-3 max-w-[180px]",
      className: "!px-3 !py-3 max-w-[180px]",
      render: (voucher) => <VoucherScopeCell voucher={voucher} />,
    },
    {
      key: "validity",
      label: vt.table?.validity || "Hiệu lực",
      headerClassName: "!px-3 !py-3 whitespace-nowrap",
      className: "!px-3 !py-3 whitespace-nowrap",
      render: (voucher) => {
        if (voucher.isNeverExpired) {
          return <span>{vt.table?.neverExpired || "Không giới hạn"}</span>
        }
        const from = voucher.validFrom ? formatDate(voucher.validFrom) : null
        const to = voucher.validTo ? formatDate(voucher.validTo) : null

        if (from && to) {
          return (
            <div className="text-xs leading-tight whitespace-nowrap">
              <div>{from}</div>
              <div className="text-secondary dark:text-neutral-400">– {to}</div>
            </div>
          )
        }
        if (from) {
          return `${vt.table?.from || "Từ"} ${from}`
        }
        if (to) {
          return `${vt.table?.to || "Đến"} ${to}`
        }
        return "-"
      },
    },
    {
      key: "usage",
      label: vt.table?.usage || "Đã dùng",
      headerClassName: "!px-3 !py-3 whitespace-nowrap",
      className: "!px-3 !py-3 whitespace-nowrap",
      render: (voucher) => {
        const used = voucher.usedCount || 0
        const limit = voucher.totalUsageLimit || 0
        return `${used} / ${limit > 0 ? limit : "∞"}`
      },
    },
    {
      key: "status",
      label: vt.table?.status || "Trạng thái",
      headerClassName: "!px-3 !py-3 min-w-[140px] whitespace-nowrap",
      className: "!px-3 !py-3 min-w-[140px] whitespace-nowrap",
      render: (voucher) => <VoucherStatusBadge status={voucher.status} />,
    },
    {
      key: "actions",
      label: <span className="sr-only">{vt.table?.actions || "Thao tác"}</span>,
      headerClassName:
        "!px-2.5 !py-3 text-right sticky right-0 bg-slate-50 dark:bg-[#202020]",
      className:
        "!px-2.5 !py-3 whitespace-nowrap text-right sticky right-0 bg-white dark:bg-[#1A1A1A] shadow-[-4px_0_8px_-4px_rgba(0,0,0,0.08)]",
      render: (voucher) => {
        const status = voucher.status
        const isActive =
          status === "Active" || status === 2 || status === "HOẠT ĐỘNG"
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

        return (
          <div
            className="flex items-center justify-end"
            onClick={(e) => e.stopPropagation()}
          >
            <Popover
              placement="bottom-right"
              trigger={
                <IconButton
                  size="sm"
                  variant="ghost"
                  title={vt.table?.actions || "Thao tác"}
                >
                  <MoreVertical />
                </IconButton>
              }
              content={(close) => (
                <MenuList>
                  {/* Xem chi tiết (always safe) */}
                  <MenuItem
                    label={vt.actions?.viewDetails || "Xem chi tiết"}
                    icon={<Eye />}
                    onClick={() => {
                      close()
                      handleViewDetails(voucher)
                    }}
                  />

                  {/* Trạng thái Hoạt động: Dừng sớm */}
                  {canManage && isActive && (
                    <MenuItem
                      label={vt.actions?.stopEarly || "Dừng sớm"}
                      icon={<Ban />}
                      className="text-rose-600 dark:text-rose-400"
                      onClick={() => {
                        close()
                        setSelectedVoucherForStop(voucher)
                      }}
                    />
                  )}

                  {/* Chờ nạp cọc / Chờ duyệt: Xem thông tin chuyển khoản */}
                  {isPendingDeposit && (
                    <MenuItem
                      label={
                        vt.actions?.viewTransferInfo ||
                        "Xem thông tin chuyển khoản"
                      }
                      icon={<QrCode />}
                      onClick={() => {
                        close()
                        setSelectedVoucherForTransfer(voucher)
                      }}
                    />
                  )}

                  {/* Bị từ chối: Xem lý do từ chối */}
                  {isRejected && (
                    <MenuItem
                      label={
                        vt.actions?.viewRejectionReason || "Xem lý do từ chối"
                      }
                      icon={<AlertCircle />}
                      onClick={() => {
                        close()
                        setSelectedVoucherForRejection(voucher)
                      }}
                    />
                  )}

                  {/* Draft / Rejected (chưa dùng): Chỉnh sửa */}
                  {canEdit && (
                    <MenuItem
                      label={vt.actions?.edit || "Chỉnh sửa"}
                      icon={<Edit3 />}
                      onClick={() => {
                        close()
                        handleEdit(voucher)
                      }}
                    />
                  )}

                  {/* Draft / Rejected (chưa dùng): Liên kết khóa học */}
                  {canLink && (
                    <MenuItem
                      label={vt.actions?.linkTargets || "Liên kết khóa học"}
                      icon={<Link2 />}
                      onClick={() => {
                        close()
                        setSelectedVoucherForLink(voucher)
                      }}
                    />
                  )}

                  {/* Voucher chưa dùng: Xóa */}
                  {canDelete && (
                    <MenuItem
                      label={vt.actions?.delete || "Xóa"}
                      icon={<Trash2 />}
                      className="text-rose-600 dark:text-rose-400"
                      onClick={() => {
                        close()
                        setSelectedVoucherForDelete(voucher)
                      }}
                    />
                  )}
                </MenuList>
              )}
            />
          </div>
        )
      },
    },
  ]

  return (
    <>
      <DataTable
        columns={columns}
        data={vouchers}
        rowKey={(voucher) => voucher.id}
        headerRowClassName="bg-slate-50/80 dark:bg-[#202020] text-secondary dark:text-neutral-300 border-b border-border dark:border-[#3F3F3F] text-sm font-semibold"
        onRowClick={(voucher) => handleViewDetails(voucher)}
        emptyTitle={vt.emptyTitle || "Chưa có voucher nào"}
        emptyDescription={
          vt.emptySubtitle ||
          "Bạn chưa tạo mã voucher nào phù hợp với bộ lọc hiện tại."
        }
        emptyIcon={
          <Ticket className="w-8 h-8 text-cath-red-600 dark:text-red-400" />
        }
        className={className}
        renderMobileCard={(voucher) => (
          <VoucherCard
            voucher={voucher}
            onViewDetails={handleViewDetails}
            onEditDraft={handleEdit}
            onLinkTargets={() => setSelectedVoucherForLink(voucher)}
            onDelete={() => setSelectedVoucherForDelete(voucher)}
            onOpenTransfer={() => setSelectedVoucherForTransfer(voucher)}
            onOpenRejection={() => setSelectedVoucherForRejection(voucher)}
            onOpenStop={() => setSelectedVoucherForStop(voucher)}
          />
        )}
      />

      {/* ─── Modals triggered from Popover Actions ─── */}
      {/* 1. Modal Dừng sớm (Hoạt động) */}
      <StopVoucherModal
        open={Boolean(selectedVoucherForStop)}
        onClose={() => setSelectedVoucherForStop(null)}
        onConfirm={handleConfirmStop}
        voucherCode={selectedVoucherForStop?.code}
        isSubmitting={isStopping}
      />

      {/* 2. Modal Thông tin chuyển khoản (Chờ nạp cọc) */}
      <TransferInfoModal
        open={Boolean(selectedVoucherForTransfer)}
        onClose={() => setSelectedVoucherForTransfer(null)}
        voucher={selectedVoucherForTransfer || {}}
      />

      {/* 3. Modal Xem lý do từ chối (Bị từ chối) */}
      <RejectionReasonModal
        open={Boolean(selectedVoucherForRejection)}
        onClose={() => setSelectedVoucherForRejection(null)}
        voucher={selectedVoucherForRejection || {}}
      />

      {/* 4. Modal Liên kết khóa học / lớp học */}
      {selectedVoucherForLink && (
        <LinkVoucherTargetsModal
          open
          onClose={() => setSelectedVoucherForLink(null)}
          voucher={selectedVoucherForLink}
        />
      )}

      {/* 5. Modal Xóa voucher */}
      <DeleteVoucherModal
        open={Boolean(selectedVoucherForDelete)}
        onClose={() => setSelectedVoucherForDelete(null)}
        voucher={selectedVoucherForDelete || {}}
        onStale={onRefresh}
      />
    </>
  )
}

export default VoucherTable

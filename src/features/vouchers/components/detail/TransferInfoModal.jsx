import React, { useState } from "react"
import { Copy, Check, QrCode } from "lucide-react"
import { toast } from "react-hot-toast"
import Modal from "@/shared/components/ui/Modal"
import Divider from "@/shared/components/ui/Divider"
import { Skeleton } from "@/shared/components/ui/indicators"
import { IconButton } from "@/shared/components/ui/buttons"
import { useLanguage } from "@/shared/context/LanguageContext"
import { getSafeRasterImageUrl } from "@/shared/utils/imageUtils"
import { useGetVoucherDepositInfoQuery } from "../../api/vouchersApi"
import { formatCurrency } from "../../utils/voucherTransforms"

/**
 * TransferInfoModal - Modal hiển thị thông tin chuyển khoản cọc (BR-VC-GV-21)
 * Styled identically to Step2TeacherDeposit for UI consistency.
 */
const TransferInfoModal = ({ open = false, onClose, voucher = {} }) => {
  const { t } = useLanguage()
  const [copiedField, setCopiedField] = useState(null)
  const [failedQrUrl, setFailedQrUrl] = useState(null)

  // 1. Fetch deposit info from GET /api/vouchers/{id}/deposit-info
  const { data: depositInfoData, isLoading: isLoadingDepositInfo } =
    useGetVoucherDepositInfoQuery(voucher?.id, {
      skip: !open || !voucher?.id,
    })

  const depositInfo = depositInfoData?.data || depositInfoData || {}

  const depositAmount = Number(
    depositInfo.amount ?? voucher.depositRequired ?? voucher.depositAmount ?? 0,
  )

  const transactionContent =
    depositInfo.transactionContent || voucher.code || ""

  const bankName = depositInfo.bankName || "ACB"
  const bankAccountName =
    depositInfo.bankAccountName || "NGUYEN PHAM DANG QUANG"
  const bankAccountNumber = depositInfo.bankAccountNumber || "30218037"

  const fallbackVietQrUrl = `https://img.vietqr.io/image/${encodeURIComponent(bankName)}-${encodeURIComponent(bankAccountNumber)}-compact2.jpg?amount=${depositAmount}&addInfo=${encodeURIComponent(
    transactionContent,
  )}&accountName=${encodeURIComponent(bankAccountName)}`
  const vietQrUrl =
    getSafeRasterImageUrl(depositInfo.vietQrUrl) || fallbackVietQrUrl
  const qrLoadError = Boolean(vietQrUrl) && failedQrUrl === vietQrUrl

  const handleCopy = (text, fieldName) => {
    if (!text) return
    navigator.clipboard.writeText(String(text))
    setCopiedField(fieldName)
    const successMsg = t?.vouchers?.deposit?.copySuccess
      ? t.vouchers.deposit.copySuccess.replace("{{field}}", fieldName)
      : `Đã sao chép ${fieldName}!`
    toast.success(successMsg)
    setTimeout(() => setCopiedField(null), 2000)
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={
        t?.vouchers?.modals?.transferInfoTitle ||
        "Thông tin chuyển khoản đặt cọc"
      }
      className="md:max-w-2xl lg:max-w-4xl"
      bodyClassName="px-4 sm:px-6 overflow-y-auto min-h-0 flex-1"
    >
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-center">
        {/* Left Column: QR Code Section */}
        <div className="flex flex-col items-center justify-center space-y-4">
          <div className="max-w-[200px] sm:max-w-[220px] md:max-w-[240px] w-full relative aspect-square flex items-center justify-center bg-white rounded-2xl p-2 border border-border dark:border-[#3F3F3F]">
            {isLoadingDepositInfo ? (
              <Skeleton className="w-full aspect-square rounded-xl" />
            ) : qrLoadError ? (
              <div
                className="w-full aspect-square rounded-xl bg-slate-100 flex flex-col items-center justify-center gap-2 text-slate-600 p-4 text-center"
                role="img"
                aria-label="VietQR fallback"
              >
                <QrCode className="w-16 h-16 text-slate-700" aria-hidden="true" />
                <span className="text-xs font-medium">{bankAccountNumber}</span>
              </div>
            ) : (
              <img
                src={vietQrUrl}
                alt="VietQR CatSpeak"
                className="w-full aspect-square object-contain rounded-xl"
                onError={() => setFailedQrUrl(vietQrUrl)}
              />
            )}
          </div>
          <span className="text-sm text-secondary dark:text-neutral-400 text-center">
            {t?.vouchers?.deposit?.qrInstruction ||
              "Quét mã QR bằng ứng dụng ngân hàng để tự động điền số tiền và nội dung"}
          </span>
        </div>

        {/* Right Column: Bank Transfer Details (Always Stacked UI) */}
        <div>
          {/* Ngân hàng */}
          <div className="h-[72px] flex items-center justify-between">
            <div className="flex flex-col">
              <span className="text-sm text-secondary dark:text-neutral-400">
                {t?.vouchers?.deposit?.bankName || "Ngân hàng"}
              </span>
              <span className="font-semibold text-gray-900 dark:text-white">{bankName}</span>
            </div>
          </div>

          {/* Chủ tài khoản */}
          <div className="h-[72px] flex items-center justify-between">
            <div className="flex flex-col">
              <span className="text-sm text-secondary dark:text-neutral-400">
                {t?.vouchers?.deposit?.accountName || "Chủ tài khoản"}
              </span>
              <span className="font-semibold text-gray-900 dark:text-white">{bankAccountName}</span>
            </div>
          </div>

          {/* Số tài khoản */}
          <div className="h-[72px] flex items-center justify-between">
            <div className="flex flex-col">
              <span className="text-sm text-secondary dark:text-neutral-400">
                {t?.vouchers?.deposit?.accountNumber || "Số tài khoản"}
              </span>
              <span className="font-semibold text-gray-900 dark:text-white">{bankAccountNumber}</span>
            </div>

            <IconButton
              size="sm"
              variant="ghost"
              onClick={() =>
                handleCopy(
                  bankAccountNumber,
                  t?.vouchers?.deposit?.accountNumber || "Số tài khoản",
                )
              }
              title="Sao chép"
            >
              {copiedField ===
              (t?.vouchers?.deposit?.accountNumber || "Số tài khoản") ? (
                <Check className="text-emerald-600 dark:text-emerald-400" />
              ) : (
                <Copy className="text-secondary dark:text-neutral-400" />
              )}
            </IconButton>
          </div>

          {/* Số tiền cọc */}
          <div className="h-[72px] flex items-center justify-between">
            <div className="flex flex-col">
              <span className="text-sm text-secondary dark:text-neutral-400">
                {t?.vouchers?.deposit?.depositAmount || "Số tiền cọc"}
              </span>
              <span className="font-semibold text-gray-900 dark:text-white">{formatCurrency(depositAmount)}</span>
            </div>

            <IconButton
              size="sm"
              variant="ghost"
              onClick={() =>
                handleCopy(
                  depositAmount,
                  t?.vouchers?.deposit?.depositAmount || "Số tiền cọc",
                )
              }
              title="Sao chép"
            >
              {copiedField ===
              (t?.vouchers?.deposit?.depositAmount || "Số tiền cọc") ? (
                <Check className="text-emerald-600 dark:text-emerald-400" />
              ) : (
                <Copy className="text-secondary dark:text-neutral-400" />
              )}
            </IconButton>
          </div>

          {/* Highlighted Transaction Content */}
          <div className="px-4 h-[72px] rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-cath-red-700 dark:text-red-400 flex items-center justify-between gap-2 mt-4">
            <div className="min-w-0 flex-1">
              <span className="text-sm text-cath-red-700/80 dark:text-red-400/80 block">
                {t?.vouchers?.deposit?.transactionContent ||
                  "Nội dung chuyển khoản"}
              </span>
              <span className="font-bold break-all">{transactionContent}</span>
            </div>

            <IconButton
              size="sm"
              variant="ghost"
              onClick={() =>
                handleCopy(
                  transactionContent,
                  t?.vouchers?.deposit?.transactionContent ||
                    "Nội dung chuyển khoản",
                )
              }
              title="Sao chép"
            >
              {copiedField ===
              (t?.vouchers?.deposit?.transactionContent ||
                "Nội dung chuyển khoản") ? (
                <Check className="text-emerald-600 dark:text-emerald-400" />
              ) : (
                <Copy className="text-cath-red-700 dark:text-red-400" />
              )}
            </IconButton>
          </div>
        </div>
      </div>
    </Modal>
  )
}

export default TransferInfoModal

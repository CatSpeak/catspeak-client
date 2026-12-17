import React, { useState } from "react"
import { useDispatch } from "react-redux"
import { toast } from "react-hot-toast"
import Modal from "@/shared/components/ui/Modal"
import { PillButton } from "@/shared/components/ui/buttons"
import { useLanguage } from "@/shared/context/LanguageContext"
import { useCreateBillingCheckoutMutation } from "@/store/api/paymentsApi"
import { baseApi } from "@/store/api/baseApi"
import PayOSQrCheckoutPanel from "@/features/billing/components/PayOSQrCheckoutPanel"
import { VOUCHER_DEPOSIT_INVALIDATION_TAGS } from "../../constants/voucherConstants"
import { formatCurrency } from "../../utils/voucherTransforms"

/**
 * TransferInfoModal - Unified PayOS v2 deposit checkout for a pending voucher.
 *
 * The manual ACB bank-transfer details and `GET /vouchers/{id}/deposit-info`
 * endpoint are retired (Ticket #38). Deposit payment now creates a
 * `VoucherDeposit` PaymentOrder through `v1/billing/checkout` and renders the
 * shared PayOS QR panel.
 */
const TransferInfoModal = ({ open = false, onClose, voucher = {} }) => {
  const { t } = useLanguage()
  const dispatch = useDispatch()
  const [checkoutOrder, setCheckoutOrder] = useState(null)
  const [isStarting, setIsStarting] = useState(false)
  const [createBillingCheckout] = useCreateBillingCheckoutMutation()

  const depositAmount = Number(
    voucher.depositRequired ?? voucher.depositAmount ?? 0,
  )

  const invalidateDepositCaches = () =>
    dispatch(baseApi.util.invalidateTags(VOUCHER_DEPOSIT_INVALIDATION_TAGS))

  const handlePaid = () => {
    invalidateDepositCaches()
    toast.success(
      t?.vouchers?.deposit?.submitSuccess ||
        "Thanh toán tiền cọc thành công! Admin sẽ duyệt kích hoạt voucher trong 24h.",
    )
    setCheckoutOrder(null)
    onClose?.()
  }

  const handleStartCheckout = async () => {
    if (!voucher?.id) {
      toast.error(
        t?.vouchers?.deposit?.submitError ||
          "Không tìm thấy thông tin voucher để thanh toán tiền cọc.",
      )
      return
    }
    setIsStarting(true)
    try {
      const idempotencyKey =
        typeof crypto !== "undefined" && crypto.randomUUID
          ? crypto.randomUUID()
          : `${Date.now()}-${Math.random().toString(36).slice(2)}`
      const order = await createBillingCheckout({
        idempotencyKey,
        productType: "VoucherDeposit",
        voucherId: Number(voucher.id),
        useWallet: false,
      }).unwrap()

      const isPaid = String(order?.status || "").toLowerCase() === "paid"
      if (order && (order.isWalletOnly || isPaid)) {
        handlePaid()
        return
      }
      setCheckoutOrder(order)
    } catch (err) {
      console.error("[TransferInfoModal] Deposit checkout failed:", err)
      const rawMsg =
        err?.data?.message ||
        err?.data?.data?.message ||
        err?.message
      toast.error(
        rawMsg ||
          t?.vouchers?.deposit?.submitError ||
          "Có lỗi xảy ra khi tạo đơn đặt cọc. Vui lòng thử lại.",
      )
    } finally {
      setIsStarting(false)
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={
        t?.vouchers?.modals?.transferInfoTitle ||
        "Thông tin thanh toán đặt cọc"
      }
      className="md:max-w-2xl lg:max-w-4xl"
      bodyClassName="px-4 sm:px-6 overflow-y-auto min-h-0 flex-1"
    >
      {checkoutOrder ? (
        <PayOSQrCheckoutPanel
          order={checkoutOrder}
          onPaid={handlePaid}
          onExpired={() => setCheckoutOrder(null)}
        />
      ) : (
        <div className="space-y-4 py-2">
          <div className="flex flex-col gap-2 rounded-xl border border-border p-4 dark:border-[#3F3F3F] sm:flex-row sm:items-center sm:justify-between">
            <span className="text-sm text-secondary dark:text-neutral-400">
              {t?.vouchers?.deposit?.depositAmount || "Số tiền cọc"}
            </span>
            <span className="text-xl font-bold text-cath-red-700 dark:text-red-400">
              {formatCurrency(depositAmount)}
            </span>
          </div>

          {voucher?.code ? (
            <div className="flex items-center justify-between gap-3 text-sm">
              <span className="text-secondary dark:text-neutral-400">
                {t?.vouchers?.deposit?.code || "Mã voucher:"}
              </span>
              <span className="font-mono font-bold text-gray-900 dark:text-white">
                {voucher.code}
              </span>
            </div>
          ) : null}

          <p className="text-sm text-secondary dark:text-neutral-400">
            {t?.billing?.payos?.depositDesc ||
              "Quét mã QR PayOS để hoàn tất tiền cọc. Hệ thống tự động ghi nhận, không cần chuyển khoản thủ công."}
          </p>

          <PillButton
            type="button"
            variant="primary"
            loading={isStarting}
            loadingText={t?.vouchers?.deposit?.submitting || "Đang xử lý"}
            onClick={handleStartCheckout}
            className="w-full"
          >
            {t?.billing?.payos?.depositCta ||
              t?.vouchers?.deposit?.depositCta ||
              "Thanh toán tiền cọc"}
          </PillButton>
        </div>
      )}
    </Modal>
  )
}

export default TransferInfoModal

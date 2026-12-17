import React, { useState } from "react"
import { useDispatch } from "react-redux"
import { QrCode, ShieldCheck, Wallet } from "lucide-react"
import { toast } from "react-hot-toast"
import FluentCard from "@/shared/components/ui/FluentCard"
import Divider from "@/shared/components/ui/Divider"
import Banner from "@/shared/components/ui/Banner"
import { Checkbox } from "@/shared/components/ui/inputs"
import { PillButton } from "@/shared/components/ui/buttons"
import { useLanguage } from "@/shared/context/LanguageContext"
import PolicyModal from "@/features/auth/components/popups/PolicyModal"
import { useCreateBillingCheckoutMutation } from "@/store/api/paymentsApi"
import { baseApi } from "@/store/api/baseApi"
import { useGetVoucherByIdQuery } from "../../api/vouchersApi"
import { formatCurrency } from "../../utils/voucherTransforms"
import { DISCOUNT_TYPES, VOUCHER_DEPOSIT_INVALIDATION_TAGS } from "../../constants/voucherConstants"
import PayOSQrCheckoutPanel from "@/features/billing/components/PayOSQrCheckoutPanel"

const Step2TeacherDeposit = ({
  voucherId,
  voucherStatus,
  voucher = null,
  formValues = null,
  form = {},
  estimatedDeposit = 0,
  onConfirmSuccess,
  onConfirmAndCreate,
  saveVoucher,
  isSubmitting = false,
  isSavingDraft = false,
}) => {
  const { t } = useLanguage()
  const dispatch = useDispatch()
  const [agreedTerms, setAgreedTerms] = useState(false)
  const [isTermsModalOpen, setIsTermsModalOpen] = useState(false)
  const [isStarting, setIsStarting] = useState(false)
  const [checkoutOrder, setCheckoutOrder] = useState(null)
  const [useWallet, setUseWallet] = useState(false)
  const pt = t.billing?.payos || {}

  const invalidateDepositCaches = () =>
    dispatch(baseApi.util.invalidateTags(VOUCHER_DEPOSIT_INVALIDATION_TAGS))

  // The voucher record is the source of truth for the deposit amount; no
  // `/vouchers/{id}/deposit-info` call is made (Ticket #38).
  const { data: voucherResponse } = useGetVoucherByIdQuery(voucherId, {
    skip: !voucherId,
  })

  const [createBillingCheckout] = useCreateBillingCheckoutMutation()

  const voucherSource =
    voucher || formValues || voucherResponse?.data || voucherResponse || {}
  const depositRequiredRaw =
    voucherSource.depositRequired ??
    voucherSource.depositAmount ??
    voucherSource.depositInfo?.amount
  const depositAmount =
    depositRequiredRaw !== undefined &&
    depositRequiredRaw !== null &&
    Number.isFinite(Number(depositRequiredRaw))
      ? Number(depositRequiredRaw)
      : estimatedDeposit

  const transactionContent =
    voucherSource.transactionContent || voucherSource.code || form.code || ""

  // A voucher that already exists in PendingDeposit must NOT be PUT-ed again
  // (only Draft/Rejected are updatable); it only needs the deposit checkout.
  const isAlreadyPendingDeposit =
    voucherStatus === "PendingDeposit" || voucherStatus === 6

  const handleConfirmDeposit = async () => {
    let targetVoucherId = voucherId
    setIsStarting(true)

    try {
      if (targetVoucherId && !isAlreadyPendingDeposit && saveVoucher) {
        // Save the in-progress draft/rejected form before depositing.
        const savedId = await saveVoucher(false)
        if (!savedId) return
        targetVoucherId = savedId
      } else if (!targetVoucherId && saveVoucher) {
        // POST /vouchers with isDraft:false creates a PendingDeposit voucher.
        const savedId = await saveVoucher(false)
        if (!savedId) return
        targetVoucherId = savedId
      } else if (!targetVoucherId && onConfirmAndCreate) {
        await onConfirmAndCreate()
        return
      }

      if (!targetVoucherId) return

      // Ticket 23D: unified PayOS/wallet VoucherDeposit checkout. The manual
      // submit-deposit confirmation (and vietqr.io) is retired.
      const order = await createBillingCheckout({
        productType: "VoucherDeposit",
        voucherId: Number(targetVoucherId),
        useWallet,
      }).unwrap()

      const isPaid = String(order?.status || "").toLowerCase() === "paid"
      if (order && (order.isWalletOnly || isPaid)) {
        invalidateDepositCaches()
        toast.success(
          order.isWalletOnly
            ? pt.walletOnlySuccess ||
                t?.vouchers?.deposit?.submitSuccess ||
                "Thanh toán tiền cọc thành công bằng số dư ví!"
            : t?.vouchers?.deposit?.submitSuccess ||
                "Thanh toán tiền cọc thành công! Admin sẽ duyệt kích hoạt voucher trong 24h.",
        )
        onConfirmSuccess?.({
          code: form.code || transactionContent,
          depositAmount,
          orderCode: order.orderCode,
        })
        return
      }

      setCheckoutOrder(order)
    } catch (err) {
      console.error("[Step2TeacherDeposit] Deposit checkout failed:", err)
      const rawMsg =
        err?.data?.message ||
        err?.data?.data?.message
      const msg =
        rawMsg ||
        t?.vouchers?.deposit?.submitError ||
        "Có lỗi xảy ra khi tạo đơn đặt cọc. Vui lòng thử lại."
      toast.error(msg)
    } finally {
      setIsStarting(false)
    }
  }

  const handlePaid = (order) => {
    invalidateDepositCaches()
    toast.success(
      t?.vouchers?.deposit?.submitSuccess ||
        "Thanh toán tiền cọc thành công! Admin sẽ duyệt kích hoạt voucher trong 24h.",
    )
    onConfirmSuccess?.({
      code: form.code || transactionContent,
      depositAmount,
      orderCode: order?.orderCode,
    })
  }

  const isPercent = form.discountType === DISCOUNT_TYPES.PERCENTAGE
  const maxDiscountPerUsage = isPercent
    ? Number(form.maxDiscountAmount) || 0
    : Number(form.discountValue) || 0

  const isActionLoading = isStarting || isSubmitting

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 animate-in fade-in duration-200">
      {/* LEFT COLUMN (8 cols): Unified PayOS/wallet deposit checkout */}
      <div className="lg:col-span-8 space-y-6">
        {checkoutOrder ? (
          <PayOSQrCheckoutPanel
            order={checkoutOrder}
            onPaid={handlePaid}
            onExpired={() => setCheckoutOrder(null)}
          />
        ) : (
          <FluentCard className="space-y-4">
            <div className="flex flex-col items-center gap-3 text-center">
              <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-rose-50 text-cath-red-700 dark:bg-rose-950/40 dark:text-red-400">
                <QrCode className="h-8 w-8" aria-hidden="true" />
              </div>
              <h3 className="text-lg font-bold text-gray-900 dark:text-white">
                {pt.depositTitle || "Thanh toán tiền cọc bằng PayOS"}
              </h3>
              <p className="max-w-md text-sm text-secondary">
                {pt.depositDesc ||
                  "Quét mã QR PayOS hoặc dùng số dư ví để hoàn tất tiền cọc. Hệ thống tự động ghi nhận, không cần chuyển khoản thủ công."}
              </p>
            </div>

            <Divider />

            <div className="flex flex-col gap-2 rounded-xl border border-border p-4 dark:border-[#3F3F3F] sm:flex-row sm:items-center sm:justify-between">
              <span className="text-sm text-secondary">
                {t?.vouchers?.deposit?.depositAmount || "Số tiền cọc"}
              </span>
              <span className="text-xl font-bold text-cath-red-700 dark:text-red-400">
                {formatCurrency(depositAmount)}
              </span>
            </div>

            {/* Ticket 23D: explicit split-tender opt-in for the deposit. */}
            <label className="flex min-h-[44px] items-start gap-3 rounded-xl border border-border p-3 dark:border-[#3F3F3F]">
              <input
                type="checkbox"
                checked={useWallet}
                onChange={(event) => setUseWallet(event.target.checked)}
                className="mt-0.5 h-4 w-4 shrink-0"
              />
              <span className="min-w-0 text-sm text-gray-700 dark:text-neutral-200">
                <span className="flex items-center gap-1.5 font-semibold">
                  <Wallet aria-hidden="true" className="h-4 w-4" />
                  {t?.billing?.wallet?.useWallet || "Dùng số dư ví cho đơn này"}
                </span>
                <span className="mt-0.5 block text-xs text-gray-500 dark:text-neutral-400">
                  {pt.walletHelper ||
                    "Số dư ví được trừ trước, phần còn lại thanh toán qua PayOS."}
                </span>
              </span>
            </label>

            <p className="flex items-center gap-2 text-xs text-secondary">
              <ShieldCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
              {pt.depositSecure ||
                "Giao dịch được xác thực bởi PayOS và bảo vệ theo tiêu chuẩn SBV."}
            </p>
          </FluentCard>
        )}
      </div>

      {/* RIGHT COLUMN (4 cols): Tóm tắt Voucher & Tính toán cọc */}
      <div className="lg:col-span-4 space-y-6">
        {/* Card 1: Tóm tắt Voucher */}
        <FluentCard className="space-y-4">
          <h4 className="font-bold">
            {t?.vouchers?.deposit?.summaryTitle || "Tóm tắt Voucher"}
          </h4>

          <div className="space-y-1">
            <div className="flex justify-between gap-3">
              <span className="text-secondary">
                {t?.vouchers?.deposit?.code || "Mã voucher:"}
              </span>
              <span className="font-mono font-bold">
                {form.code || transactionContent}
              </span>
            </div>

            <div className="flex justify-between gap-3">
              <span className="text-secondary">
                {t?.vouchers?.deposit?.title || "Tên chương trình:"}
              </span>
              <span className="truncate max-w-[200px] text-right">
                {form.title}
              </span>
            </div>

            <div className="flex justify-between gap-3">
              <span className="text-secondary">
                {t?.vouchers?.deposit?.discountType || "Loại giảm giá:"}
              </span>
              <span>
                {isPercent
                  ? t?.vouchers?.deposit?.percent || "Phần trăm (%)"
                  : t?.vouchers?.deposit?.fixed || "Số tiền cố định (₫)"}
              </span>
            </div>

            <div className="flex justify-between gap-3 text-cath-red-700 dark:text-red-400 font-semibold">
              <span>{t?.vouchers?.deposit?.discountValue || "Mức giảm:"}</span>
              <span>
                {isPercent
                  ? `${form.discountValue}%`
                  : formatCurrency(form.discountValue)}
              </span>
            </div>

            {isPercent && form.maxDiscountAmount && (
              <div className="flex justify-between gap-3">
                <span className="text-secondary">
                  {t?.vouchers?.deposit?.maxDiscount || "Giảm tối đa:"}
                </span>
                <span>{formatCurrency(form.maxDiscountAmount)}</span>
              </div>
            )}

            {Number(form.maxBudget) > 0 && (
              <div className="flex justify-between gap-3">
                <span className="text-secondary">
                  {t?.vouchers?.deposit?.maxBudget || "Ngân sách tối đa:"}
                </span>
                <span>{formatCurrency(form.maxBudget)}</span>
              </div>
            )}

            <div className="flex justify-between gap-3">
              <span className="text-secondary">
                {t?.vouchers?.deposit?.usageLimit || "Số lượt sử dụng:"}
              </span>
              <span>
                {form.totalUsageLimit || 1}{" "}
                {t?.vouchers?.deposit?.usagesUnit || "lượt"}
              </span>
            </div>

            <div className="flex justify-between gap-3">
              <span className="text-secondary">
                {t?.vouchers?.deposit?.validity || "Thời hạn:"}
              </span>
              <span>
                {form.isNeverExpired
                  ? t?.vouchers?.deposit?.neverExpired || "Không giới hạn"
                  : `${form.validFrom || "..."} - ${form.validTo || "..."}`}
              </span>
            </div>
          </div>
        </FluentCard>

        {/* Card 2: Tính toán cọc & Xác nhận */}
        <FluentCard className="space-y-4">
          <h4 className="font-bold">
            {t?.vouchers?.deposit?.calculationTitle || "Tính toán cọc"}
          </h4>

          <div className="space-y-1">
            <div className="flex justify-between gap-3">
              <span className="text-secondary">
                {t?.vouchers?.deposit?.maxDiscountPerUsage ||
                  "Giá trị giảm tối đa/lượt:"}
              </span>
              <span>{formatCurrency(maxDiscountPerUsage)}</span>
            </div>

            <div className="flex justify-between gap-3">
              <span className="text-secondary">
                {t?.vouchers?.deposit?.totalUsages || "Tổng lượt:"}
              </span>
              <span>x {form.totalUsageLimit || 1}</span>
            </div>

            {Number(form.maxBudget) > 0 && (
              <div className="flex justify-between gap-3">
                <span className="text-secondary">
                  {t?.vouchers?.deposit?.budgetLimit || "Giới hạn ngân sách:"}
                </span>
                <span>{formatCurrency(form.maxBudget)}</span>
              </div>
            )}

            <Divider />

            <div className="flex justify-between gap-3 items-baseline">
              <span className="font-bold">
                {t?.vouchers?.deposit?.depositRequired || "Cọc bắt buộc:"}
              </span>
              <span className="font-bold text-xl text-cath-red-700 dark:text-red-400">
                {formatCurrency(depositAmount)}
              </span>
            </div>
          </div>

          {/* Terms checkbox */}
          <div
            onClick={() => setAgreedTerms(!agreedTerms)}
            className="flex items-center gap-2 cursor-pointer select-none"
          >
            <Checkbox
              checked={agreedTerms}
              onChange={() => setAgreedTerms(!agreedTerms)}
            />
            <span className="text-sm">
              {t?.vouchers?.deposit?.termsPrefix || "Tôi đồng ý với"}{" "}
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation()
                  setIsTermsModalOpen(true)
                }}
                className="font-bold text-cath-red-700 dark:text-red-400 hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-cath-red-700/40 rounded"
              >
                {t?.vouchers?.deposit?.termsLink ||
                  "Điều khoản cọc và hoàn tiền"}
              </button>{" "}
              {t?.vouchers?.deposit?.termsSuffix || "của Cat Speak."}
            </span>
          </div>

          <PolicyModal
            open={isTermsModalOpen}
            onClose={() => setIsTermsModalOpen(false)}
            title={
              t?.vouchers?.deposit?.termsLink || "Điều khoản cọc và hoàn tiền"
            }
            policyKey="payment"
          />

          {/* Submit Action Button */}
          <PillButton
            type="button"
            variant="primary"
            disabled={!agreedTerms || isActionLoading || isSavingDraft}
            loading={isActionLoading}
            loadingText={t?.vouchers?.deposit?.submitting || "Đang xử lý"}
            onClick={handleConfirmDeposit}
            className="w-full"
          >
            {pt.depositCta || "Thanh toán tiền cọc"}
          </PillButton>

          {/* Admin 24h approval note */}
          <Banner variant="neutral">
            {pt.depositAdminNotice ||
              t?.vouchers?.deposit?.adminNotice ||
              "Sau khi thanh toán, Admin sẽ duyệt trong 24h. Mã voucher sẽ kích hoạt ngay khi được duyệt."}
          </Banner>
        </FluentCard>
      </div>
    </div>
  )
}

export default Step2TeacherDeposit

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { useNavigate, useParams } from "react-router-dom"
import { useSelector } from "react-redux"
import toast from "react-hot-toast"
import { AlertTriangle, ArrowLeft, Ban, RotateCw, Star, Ticket } from "lucide-react"
import { useLanguage } from "@/shared/context/LanguageContext"
import { useAuthModal } from "@/shared/context/AuthModalContext"
import { useAuth } from "@/features/auth"
import { selectCurrentUser } from "@/store/slices/authSlice"
import { useSubmitLock } from "@/shared/hooks/useSubmitLock"
import {
  useGetVoucherTemplateDetailQuery,
  useGetPointsOverviewQuery,
  useRedeemVoucherMutation,
} from "../api/pointApi"
import { MODAL_STEPS, formatDateTime, formatDateOnly } from "../hooks/usePointsAndOffers"
import {
  savePendingVoucherIntent,
  clearPendingVoucherIntent,
  readPendingVoucherIntent,
} from "../utils/pendingVoucherIntent"
import GuestLoginPromptModal from "../components/modals/GuestLoginPromptModal"
import ExchangeConfirmModal from "../components/modals/ExchangeConfirmModal"
import ExchangeProcessingModal from "../components/modals/ExchangeProcessingModal"
import ExchangeSuccessModal from "../components/modals/ExchangeSuccessModal"
import ExchangeErrorModal from "../components/modals/ExchangeErrorModal"
const normalizeOfferStatus = (status, stock) => {
  const raw = String(status || "").toLowerCase().replace(/[\s_-]/g, "")
  if (raw === "expired") return "Expired"
  if (raw === "paused") return "Paused"
  return raw === "outofstock" || (typeof stock === "number" && stock <= 0) ? "OutOfStock" : "Available"
}
const STATUS_META = {
  Available: { label: "Khả dụng", cls: "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-400 dark:border-emerald-900/40" },
  OutOfStock: { label: "Hết lượt", cls: "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/40 dark:text-amber-400 dark:border-amber-900/40" },
  Expired: { label: "Hết hạn", cls: "bg-gray-100 text-gray-600 border-gray-200 dark:bg-[#272727] dark:text-neutral-300 dark:border-[#3F3F3F]" },
  Paused: { label: "Tạm ngừng", cls: "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/40 dark:text-amber-400 dark:border-amber-900/40" },
}
const BLOCKED_TITLES = {
  Expired: "Ưu đãi đã hết hạn đổi",
  OutOfStock: "Ưu đãi đã hết lượt đổi",
  Paused: "Ưu đãi hiện tạm ngừng áp dụng",
}
const WARNING_BOX =
  "flex items-start gap-3 rounded-xl border border-amber-200 dark:border-amber-900/40 bg-amber-50 dark:bg-amber-950/30 p-4 text-amber-800 dark:text-amber-300"
const CARD_BOX =
  "bg-white dark:bg-[#1A1A1A] border border-gray-200/90 dark:border-[#3F3F3F] rounded-2xl shadow-sm"
const PRIMARY_BTN =
  "inline-flex items-center justify-center gap-2 rounded-full bg-[#990011] hover:bg-[#85000f] active:bg-[#72000d] text-white font-semibold shadow-sm transition cursor-pointer"
const VoucherDetailPage = () => {
  const { templateId } = useParams()
  const navigate = useNavigate()
  const { t } = useLanguage()
  const pt = useMemo(() => t.pointsAndOffers || {}, [t])
  const cd = pt.cards || {}
  const ts = useMemo(() => pt.toasts || {}, [pt])
  const gp = pt.guestPage || {}
  const { isAuthenticated } = useAuth()
  const { openAuthModal } = useAuthModal()
  const currentUser = useSelector(selectCurrentUser)
  const { runLocked: runExchangeLocked } = useSubmitLock()
  const rawId = String(templateId ?? "").trim()
  const isPositiveInt = /^[1-9]\d*$/.test(rawId)
  const numericId = isPositiveInt ? Number(rawId) : null
  const isValidId = isPositiveInt && Number.isSafeInteger(numericId)

  const [modalStep, setModalStep] = useState(MODAL_STEPS.NONE)
  const [selectedVoucher, setSelectedVoucher] = useState(null)
  const [newlyRedeemedVoucher, setNewlyRedeemedVoucher] = useState(null)
  const [isProcessingExchange, setIsProcessingExchange] = useState(false)
  const [technicalErrorCode, setTechnicalErrorCode] = useState(null)
  const [ineligibleInfo, setIneligibleInfo] = useState(null)
  const resumeHandledRef = useRef(false)

  const {
    data: detail,
    isLoading: isLoadingDetail,
    isFetching: isFetchingDetail,
    isError: isErrorDetail,
    error: detailError,
    refetch: refetchDetail,
  } = useGetVoucherTemplateDetailQuery(numericId, { skip: !isValidId, refetchOnMountOrArgChange: true })

  const {
    data: overviewData,
    isLoading: isLoadingOverview,
    isFetching: isFetchingOverview,
    refetch: refetchOverview,
  } = useGetPointsOverviewQuery(undefined, { skip: !isAuthenticated })

  const [redeemVoucherMutation] = useRedeemVoucherMutation()

  const availablePoints = overviewData?.balance ?? 0
  const errorStatus = detailError?.status ?? detailError?.originalStatus
  const isNotFound = !isValidId || (isErrorDetail && errorStatus === 404)

  const voucher = useMemo(() => {
    if (!detail) return null
    const discountType = detail.discountType || ""
    const discountValue = Number(detail.discountValue ?? 0)
    const badge =
      discountType === "Percentage"
        ? `Giảm ${discountValue}%`
        : `Giảm ${discountValue >= 1000 ? `${discountValue / 1000}k` : `${discountValue}đ`}`
    return {
      ...detail,
      id: detail.templateId,
      templateId: detail.templateId,
      title: detail.name || "",
      name: detail.name || "",
      discountType,
      discountValue,
      badge,
      pointsRequired: detail.pointsRequired ?? 0,
      stock: detail.stock ?? 0,
      status: normalizeOfferStatus(detail.status, detail.stock),
      isRedeemable: !!detail.isRedeemable,
      notRedeemableReason: detail.notRedeemableReason || null,
      missingPoints: detail.missingPoints ?? null,
      limitPerUser: detail.limitPerUser ?? 0,
      userRedeemedCount: detail.userRedeemedCount ?? 0,
      usageInstructions: Array.isArray(detail.usageInstructions) ? detail.usageInstructions : [],
      expiryDate: detail.validityDays > 0 ? `Hạn ${detail.validityDays} ngày` : detail.isNeverExpired ? "Không giới hạn" : "30 ngày",
      conditions: detail.conditions || "",
    }
  }, [detail])

  const closeModal = useCallback(() => {
    if (isProcessingExchange) return
    setModalStep(MODAL_STEPS.NONE)
    setSelectedVoucher(null)
    setIneligibleInfo(null)
  }, [isProcessingExchange])

  const buildIneligible = useCallback(
    (target, balance) => {
      const required = target.pointsRequired || 0
      const isShortOnPoints = required > balance
      const missing = target.missingPoints ?? (isShortOnPoints ? required - balance : null)
      const reason =
        target.notRedeemableReason ||
        (isShortOnPoints
          ? (ts.needMorePointsError || "Bạn cần thêm {{points}} điểm để đổi voucher này!").replace("{{points}}", missing)
          : ts.cannotRedeemNow || "Ưu đãi này hiện không còn khả dụng.")
      return { reason, missingPoints: missing }
    },
    [ts],
  )

  const normalizedStatus = normalizeOfferStatus(detail?.status, detail?.stock)
  const handleOpenRedeem = () => {
    if (!voucher || normalizedStatus !== "Available") return
    if (!isAuthenticated) {
      setSelectedVoucher(voucher)
      setIneligibleInfo(null)
      setModalStep(MODAL_STEPS.GUEST_LOGIN)
      return
    }
    if (!voucher.isRedeemable || voucher.notRedeemableReason) {
      setSelectedVoucher(voucher)
      setIneligibleInfo(buildIneligible(voucher, availablePoints))
      setModalStep(MODAL_STEPS.INELIGIBLE)
      return
    }
    setSelectedVoucher(voucher)
    setIneligibleInfo(null)
    setTechnicalErrorCode(null)
    setModalStep(MODAL_STEPS.CONFIRM)
  }

  const handleGuestPromptAction = (mode) => {
    if (!voucher || !isValidId) return
    const sourcePath = `/workspace/points-and-offers/${numericId}`
    savePendingVoucherIntent({ templateId: numericId, sourcePath, voucherTitle: voucher.name || voucher.title || "" })
    setModalStep(MODAL_STEPS.NONE)
    openAuthModal(mode, sourcePath)
  }

  const handleDismissGuestPrompt = () => {
    clearPendingVoucherIntent()
    setModalStep(MODAL_STEPS.NONE)
    setSelectedVoucher(null)
    setIneligibleInfo(null)
  }

  const handleConfirmExchange = useCallback(async () => {
    if (!selectedVoucher || isProcessingExchange) return
    const targetId = selectedVoucher.templateId || selectedVoucher.id
    if (!targetId) return
    await runExchangeLocked(async () => {
      const idempotencyKey =
        typeof crypto !== "undefined" && crypto.randomUUID
          ? crypto.randomUUID()
          : `${Date.now()}-${Math.random().toString(36).slice(2)}`
      setModalStep(MODAL_STEPS.PROCESSING)
      setIsProcessingExchange(true)
      setTechnicalErrorCode(null)
      try {
        const response = await redeemVoucherMutation({ templateId: targetId, idempotencyKey }).unwrap()
        const newVoucher = {
          id: response?.voucherId || `vault-${Date.now()}`,
          voucherId: response?.voucherId,
          code: response?.code,
          title: response?.name || selectedVoucher.title,
          name: response?.name || selectedVoucher.title,
          discountType: response?.discountType || selectedVoucher.discountType,
          discountValue: response?.discountValue || selectedVoucher.discountValue,
          discountTag:
            response?.discountType === "Percentage"
              ? `${response?.discountValue}%`
              : response?.discountValue >= 1000
                ? `${response?.discountValue / 1000}k`
                : `${response?.discountValue}đ`,
          status: (response?.status || "Unused").toLowerCase(),
          expiryDate: formatDateOnly(response?.expiresAt) || selectedVoucher.expiryDate,
          expiresAt: response?.expiresAt,
          badge: pt.vault?.item?.badgeUnused || "Chưa dùng",
          description: selectedVoucher.description || selectedVoucher.conditions,
        }
        setNewlyRedeemedVoucher(newVoucher)
        setModalStep(MODAL_STEPS.SUCCESS)
        toast.success(ts.redeemSuccess || "Đổi voucher thành công!", { duration: 2000 })
        if (isAuthenticated) refetchOverview()
      } catch (err) {
        const status = err?.status || err?.originalStatus
        const errorMessage = err?.data?.message || err?.data?.title || err?.message || ""
        if (
          errorMessage.toLowerCase().includes("out of stock") ||
          errorMessage.toLowerCase().includes("hết lượt") ||
          errorMessage.toLowerCase().includes("hết hàng")
        ) {
          setModalStep(MODAL_STEPS.ERROR_OUT_OF_STOCK)
          return
        }
        if (typeof status === "number" && status >= 400 && status < 500) {
          setModalStep(MODAL_STEPS.NONE)
          setSelectedVoucher(null)
          toast.error(errorMessage || ts.cannotRedeemNow || "Không thể đổi voucher vào lúc này.")
          return
        }
        const userId = currentUser?.id || currentUser?.accountId || "GUEST"
        setTechnicalErrorCode(`ERR-${Math.floor(Date.now() / 1000)}-${userId}`)
        setModalStep(MODAL_STEPS.ERROR_NETWORK)
      } finally {
        setIsProcessingExchange(false)
      }
    })
  }, [selectedVoucher, isProcessingExchange, runExchangeLocked, redeemVoucherMutation, currentUser, ts, pt, isAuthenticated, refetchOverview])

  const handleCopyCode = useCallback(
    (code) => {
      if (!code) return
      const hasClipboard = Boolean(navigator?.clipboard?.writeText)
      if (hasClipboard) navigator.clipboard.writeText(code)
      const msg = hasClipboard
        ? ts.copySuccess
          ? ts.copySuccess.replace("{{code}}", code)
          : `Đã sao chép mã ${code} vào bộ nhớ tạm!`
        : ts.copySuccessSimple
          ? ts.copySuccessSimple.replace("{{code}}", code)
          : `Đã sao chép mã ${code}!`
      toast.success(msg, { duration: 2000 })
    },
    [ts],
  )

  const handleGoToVault = useCallback(() => {
    navigate("/workspace/points-and-offers?tab=vault")
    setModalStep(MODAL_STEPS.NONE)
    setSelectedVoucher(null)
    setIneligibleInfo(null)
  }, [navigate])

  useEffect(() => { if (!isAuthenticated) resumeHandledRef.current = false }, [isAuthenticated])

  // Post-auth resume: reopen confirm/ineligible for this voucher after login
  // (never auto-redeem).
  useEffect(() => {
    if (!isAuthenticated || !isValidId || !voucher) return
    if (isLoadingDetail || isFetchingDetail || isLoadingOverview || isFetchingOverview) return
    if (overviewData === undefined || resumeHandledRef.current) return
    const intent = readPendingVoucherIntent()
    if (!intent) return
    if (Number(intent.templateId) !== Number(numericId)) return
    if (intent.sourcePath && !String(intent.sourcePath).startsWith(`/workspace/points-and-offers/${numericId}`)) return
    resumeHandledRef.current = true
    clearPendingVoucherIntent()
    setSelectedVoucher(voucher)
    if (voucher.isRedeemable && normalizedStatus === "Available") {
      setIneligibleInfo(null)
      setModalStep(MODAL_STEPS.CONFIRM)
    } else {
      setIneligibleInfo(buildIneligible(voucher, overviewData?.balance ?? 0))
      setModalStep(MODAL_STEPS.INELIGIBLE)
    }
  }, [isAuthenticated, isValidId, numericId, voucher, normalizedStatus, isLoadingDetail, isFetchingDetail, isLoadingOverview, isFetchingOverview, overviewData, buildIneligible])

  const goBack = () => navigate("/workspace/points-and-offers")
  const statusMeta = STATUS_META[normalizedStatus]
  const isHardBlocked = normalizedStatus !== "Available"
  const blockedTitle = BLOCKED_TITLES[normalizedStatus] || ""
  const discountSymbol = voucher?.discountType === "Percentage" ? "%" : "đ"
  const showLoading = !isNotFound && !isErrorDetail && (isLoadingDetail || (isFetchingDetail && !voucher) || !voucher)

  const renderBody = () => {
    if (isNotFound) {
      return (
        <div className={`${CARD_BOX} p-8 sm:p-12 text-center`}>
          <div className="w-12 h-12 rounded-full bg-rose-50 dark:bg-rose-950/40 flex items-center justify-center text-rose-600 dark:text-rose-400 mx-auto mb-3">
            <Ticket size={24} />
          </div>
          <h1 className="text-lg font-bold text-gray-900 dark:text-white mb-1">
            {gp.notFoundTitle || "Không tìm thấy ưu đãi"}
          </h1>
          <p className="text-xs sm:text-sm text-gray-500 dark:text-neutral-400 max-w-sm mx-auto mb-5">
            {gp.notFoundDesc || "Ưu đãi này không tồn tại hoặc đã bị gỡ bỏ."}
          </p>
          <button type="button" onClick={goBack} className={`${PRIMARY_BTN} px-5 py-2.5 text-xs sm:text-sm`}>
            <ArrowLeft size={15} />
            <span>{gp.back || "Quay lại"}</span>
          </button>
        </div>
      )
    }

    if (isErrorDetail) {
      return (
        <div className={`${CARD_BOX} border-rose-200 dark:border-rose-900/40 p-8 sm:p-12 text-center`}>
          <div className="w-12 h-12 rounded-full bg-rose-50 dark:bg-rose-950/40 flex items-center justify-center text-rose-600 dark:text-rose-400 mx-auto mb-3">
            <AlertTriangle size={24} />
          </div>
          <h1 className="text-base font-bold text-gray-800 dark:text-white mb-4">
            {gp.loadErrorTitle || "Chưa tải được ưu đãi"}
          </h1>
          <button type="button" onClick={() => refetchDetail()} className={`${PRIMARY_BTN} px-5 py-2.5 text-xs sm:text-sm`}>
            <RotateCw size={15} />
            <span>{pt.modals?.error?.retryBtn || "Thử lại"}</span>
          </button>
        </div>
      )
    }

    if (showLoading) {
      return (
        <div className="space-y-5 animate-pulse">
          <div className={`${CARD_BOX} p-6 flex items-start gap-4`}>
            <div className="w-14 h-14 rounded-full bg-gray-200 dark:bg-[#272727] shrink-0" />
            <div className="flex-1 space-y-2.5">
              <div className="h-4 bg-gray-200 dark:bg-[#272727] rounded w-24" />
              <div className="h-6 bg-gray-200 dark:bg-[#272727] rounded w-2/3" />
              <div className="h-4 bg-gray-100 dark:bg-[#242424] rounded w-1/2" />
            </div>
          </div>
          <div className={`${CARD_BOX} p-6 grid grid-cols-1 sm:grid-cols-2 gap-4`}>
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="space-y-2">
                <div className="h-3 bg-gray-100 dark:bg-[#242424] rounded w-24" />
                <div className="h-4 bg-gray-200 dark:bg-[#272727] rounded w-40" />
              </div>
            ))}
          </div>
          <div className={`${CARD_BOX} p-6 h-32`} />
        </div>
      )
    }

    const redeemDeadlineText = detail.redeemValidTo
      ? formatDateTime(detail.redeemValidTo)
      : detail.usageValidTo
        ? formatDateTime(detail.usageValidTo)
        : "Không giới hạn"
    const usageDeadlineText =
      detail.isNeverExpired || !detail.usageValidTo ? "Không giới hạn" : formatDateTime(detail.usageValidTo)
    const limitText = detail.limitPerUser > 0 ? `Tối đa ${detail.limitPerUser} lượt / tài khoản` : "Không giới hạn"
    const stockText = detail.stock >= 99999 ? "Không giới hạn" : `${detail.stock} lượt`

    const conditionParts = []
    const rawConditions = String(detail.conditions || "").trim()
    if (rawConditions) conditionParts.push(rawConditions)
    if (Number(detail.minOrderAmount) > 0) {
      const minOrderText = Number(detail.minOrderAmount).toLocaleString("vi-VN")
      if (!rawConditions.toLowerCase().includes("đơn tối thiểu") && !rawConditions.includes(minOrderText)) {
        conditionParts.push(`Đơn tối thiểu ${minOrderText} đ`)
      }
    }
    if (Number(detail.minLearners) > 1 && !rawConditions.includes("học viên")) {
      conditionParts.push(`Áp dụng từ ${detail.minLearners} học viên`)
    }
    const conditionsDisplay = conditionParts.join("; ") || "Áp dụng theo quy định của ưu đãi."

    const conditionItems = [
      { label: "Đối tượng áp dụng", value: detail.targetAudienceLabel || "Tất cả học viên CatSpeak" },
      { label: "Hạn đổi", value: redeemDeadlineText },
      { label: "Hạn sử dụng", value: usageDeadlineText },
      { label: "Giới hạn lượt đổi", value: limitText, extra: isAuthenticated && detail.limitPerUser > 0 ? `Đã đổi: ${detail.userRedeemedCount ?? 0}/${detail.limitPerUser}` : null },
      { label: "Lượt còn lại", value: stockText },
      { label: "Điều kiện áp dụng", value: conditionsDisplay },
    ]
    const instructions = voucher.usageInstructions.filter(
      (step) => typeof step === "string" && step.trim().length > 0,
    )

    return (
      <div className="space-y-5">
        {/* Info Card */}
        <div className={`${CARD_BOX} p-5 sm:p-6`}>
          <div className="flex flex-col sm:flex-row sm:items-start gap-4">
            <div className="w-14 h-14 rounded-full bg-rose-50 dark:bg-rose-950/40 text-[#990011] dark:text-red-400 flex items-center justify-center font-bold text-xl shrink-0">
              {discountSymbol}
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex flex-wrap items-center gap-2 mb-2">
                <span className={`text-[11px] font-semibold px-2.5 py-1 rounded-full border ${statusMeta.cls}`}>
                  {statusMeta.label}
                </span>
                {voucher.badge ? (
                  <span className="text-[11px] font-semibold text-[#990011] dark:text-red-400 bg-rose-50 dark:bg-rose-950/40 border border-rose-200/80 dark:border-rose-900/40 px-2.5 py-1 rounded-full">
                    {voucher.badge}
                  </span>
                ) : null}
              </div>
              <h1 className="text-xl sm:text-2xl font-extrabold text-gray-900 dark:text-white tracking-tight break-words">
                {detail.name}
              </h1>
              {detail.benefitSummary ? (
                <p className="text-sm font-semibold text-[#990011] dark:text-red-400 mt-1.5">
                  {detail.benefitSummary}
                </p>
              ) : null}
              {detail.description ? (
                <p className="text-sm text-gray-600 dark:text-neutral-300 mt-2 leading-relaxed">
                  {detail.description}
                </p>
              ) : null}
              <div className="mt-3 flex flex-wrap items-center gap-2.5">
                <span className="bg-rose-50 dark:bg-rose-950/40 text-[#990011] dark:text-red-400 text-xs font-semibold px-3 py-1.5 rounded-full inline-flex items-center whitespace-nowrap">
                  {detail.pointsRequired} điểm
                </span>
                {!isHardBlocked ? (
                  <button
                    type="button"
                    onClick={handleOpenRedeem}
                    className={`inline-flex items-center justify-center gap-2 min-h-[40px] px-5 py-2 text-sm font-bold ${PRIMARY_BTN} ${
                      isAuthenticated && !detail.isRedeemable ? "opacity-90" : ""
                    }`}
                  >
                    <Ticket size={18} />
                    <span>{cd.redeemVoucher || "Đổi voucher"}</span>
                  </button>
                ) : null}
              </div>

              {isHardBlocked ? (
                <div className={`mt-3 ${WARNING_BOX}`}>
                  <Ban size={18} className="shrink-0 mt-0.5" />
                  <div>
                    <p className="text-sm font-semibold">{blockedTitle}</p>
                    {detail.notRedeemableReason && detail.notRedeemableReason !== blockedTitle ? (
                      <p className="mt-1 text-xs sm:text-sm opacity-90">{detail.notRedeemableReason}</p>
                    ) : null}
                  </div>
                </div>
              ) : (
                <>
                  {isAuthenticated && !detail.isRedeemable && detail.notRedeemableReason ? (
                    <div className={`mt-3 ${WARNING_BOX}`}>
                      <AlertTriangle size={18} className="shrink-0 mt-0.5" />
                      <div>
                        <p className="text-sm font-semibold">{detail.notRedeemableReason}</p>
                        {Number(detail.missingPoints) > 0 ? (
                          <p className="mt-1 text-xs sm:text-sm">Bạn còn thiếu {detail.missingPoints} điểm.</p>
                        ) : null}
                      </div>
                    </div>
                  ) : null}

                  {isAuthenticated ? (
                    <p className="mt-2.5 text-xs sm:text-sm text-gray-500 dark:text-neutral-400">
                      Điểm hiện có:{" "}
                      <span className="font-semibold text-gray-800 dark:text-neutral-200">
                        {availablePoints.toLocaleString("vi-VN")}
                      </span>{" "}
                      · Cần {Number(detail.pointsRequired || 0).toLocaleString("vi-VN")} điểm
                    </p>
                  ) : (
                    <p className="mt-2.5 text-xs sm:text-sm text-gray-500 dark:text-neutral-400">
                      Đăng nhập để dùng điểm thưởng đổi ưu đãi này. Mã voucher chỉ hiển thị sau khi đổi thành công.
                    </p>
                  )}
                </>
              )}
            </div>
          </div>
        </div>

        {/* Điều kiện & Thời hạn */}
        <div className={`${CARD_BOX} p-5 sm:p-6`}>
          <h2 className="text-base font-bold text-gray-900 dark:text-white mb-4">Điều kiện &amp; Thời hạn</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {conditionItems.map((item) => (
              <div
                key={item.label}
                className="rounded-xl bg-gray-50/80 dark:bg-[#242424] border border-gray-100 dark:border-[#3F3F3F] p-3.5"
              >
                <p className="text-[11px] font-semibold uppercase tracking-wide text-gray-400 dark:text-neutral-500 mb-1">
                  {item.label}
                </p>
                <p className="text-sm font-medium text-gray-900 dark:text-white break-words">{item.value}</p>
                {item.extra ? (
                  <p className="text-xs text-gray-500 dark:text-neutral-400 mt-1">{item.extra}</p>
                ) : null}
              </div>
            ))}
          </div>
        </div>

        {/* Hướng dẫn sử dụng */}
        {instructions.length > 0 ? (
          <div className={`${CARD_BOX} p-5 sm:p-6`}>
            <h2 className="text-base font-bold text-gray-900 dark:text-white mb-3">Hướng dẫn sử dụng</h2>
            <ol className="list-decimal pl-5 space-y-2 text-xs sm:text-sm text-gray-600 dark:text-neutral-300 leading-relaxed">
              {instructions.map((step, idx) => (
                <li key={idx}>{step}</li>
              ))}
            </ol>
          </div>
        ) : null}

      </div>
    )
  }

  return (
    <div className="w-full max-w-4xl mx-auto px-2 sm:px-4 py-2 sm:py-4 pb-12">
      <div className="flex items-center justify-between gap-3 mb-5">
        <button
          type="button"
          onClick={goBack}
          className="inline-flex items-center gap-1.5 min-h-[38px] rounded-full border border-gray-200 dark:border-[#3F3F3F] bg-white dark:bg-[#1A1A1A] px-4 py-2 text-xs sm:text-sm font-semibold text-gray-700 dark:text-neutral-200 hover:bg-gray-50 dark:hover:bg-[#272727] transition cursor-pointer"
        >
          <ArrowLeft size={16} />
          <span>{gp.back || "Quay lại"}</span>
        </button>
        {isAuthenticated && !isNotFound ? (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-rose-50 dark:bg-rose-950/40 text-[#990011] dark:text-red-400 px-3 py-1.5 text-xs font-semibold whitespace-nowrap">
            <Star size={13} className="fill-amber-500 text-amber-500" />
            <span>
              {availablePoints.toLocaleString("vi-VN")} {pt.overview?.stats?.pointsUnit || "điểm"}
            </span>
          </span>
        ) : null}
      </div>

      {renderBody()}

      {/* Modals Flow */}
      <GuestLoginPromptModal
        isOpen={modalStep === MODAL_STEPS.GUEST_LOGIN}
        voucher={selectedVoucher}
        onClose={handleDismissGuestPrompt}
        onLogin={() => handleGuestPromptAction("login")}
        onRegister={() => handleGuestPromptAction("register")}
      />
      <ExchangeConfirmModal
        isOpen={modalStep === MODAL_STEPS.CONFIRM || modalStep === MODAL_STEPS.INELIGIBLE}
        voucher={selectedVoucher}
        availablePoints={availablePoints}
        onClose={closeModal}
        onConfirm={handleConfirmExchange}
        isProcessing={isProcessingExchange}
        ineligibleReason={modalStep === MODAL_STEPS.INELIGIBLE ? ineligibleInfo?.reason : null}
        missingPoints={modalStep === MODAL_STEPS.INELIGIBLE ? ineligibleInfo?.missingPoints : null}
      />
      <ExchangeProcessingModal isOpen={modalStep === MODAL_STEPS.PROCESSING} />
      <ExchangeSuccessModal
        isOpen={modalStep === MODAL_STEPS.SUCCESS}
        voucher={newlyRedeemedVoucher || selectedVoucher}
        onClose={closeModal}
        onViewVault={handleGoToVault}
        onCopyCode={handleCopyCode}
      />
      <ExchangeErrorModal
        isOpen={modalStep === MODAL_STEPS.ERROR_NETWORK || modalStep === MODAL_STEPS.ERROR_OUT_OF_STOCK}
        errorType={modalStep === MODAL_STEPS.ERROR_NETWORK ? "network" : "out_of_stock"}
        errorCode={technicalErrorCode}
        onClose={closeModal}
        onRetry={() => handleConfirmExchange()}
        onChooseAnother={() => {
          closeModal()
          navigate("/workspace/points-and-offers")
        }}
      />
    </div>
  )
}

export default VoucherDetailPage

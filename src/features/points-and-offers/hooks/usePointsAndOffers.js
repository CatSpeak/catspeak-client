import { useState, useMemo, useCallback, useEffect } from "react"
import { useNavigate, useSearchParams } from "react-router-dom"
import { useSelector } from "react-redux"
import toast from "react-hot-toast"
import { useLanguage } from "@/shared/context/LanguageContext"
import { useAuthModal } from "@/shared/context/AuthModalContext"
import { useAuth } from "@/features/auth"
import { selectCurrentUser } from "@/store/slices/authSlice"
import { useSubmitLock } from "@/shared/hooks/useSubmitLock"
import {
  useGetPointsOverviewQuery,
  useGetPointsHistoryQuery,
  useGetVoucherTemplatesQuery,
  useGetVoucherInventoryQuery,
  useRedeemVoucherMutation,
} from "../api/pointApi"
import { EARNING_METHODS } from "../constants/mockData"
import {
  savePendingVoucherIntent,
  clearPendingVoucherIntent,
  readPendingVoucherIntent,
} from "../utils/pendingVoucherIntent"
import {
  getNumberLocale,
  formatDiscountBadge,
  formatCompactFixedAmount,
  getLocalizedConditions,
  getLocalizedIneligibleReason,
  getLocalizedUsageInstructions,
} from "../utils/offerFormatters"

export const TAB_KEYS = {
  OVERVIEW: "overview",
  EXCHANGE: "exchange",
  VAULT: "vault",
  HISTORY: "history",
}

export const MODAL_STEPS = {
  NONE: null,
  CONFIRM: "confirm",
  PROCESSING: "processing",
  SUCCESS: "success",
  ERROR_NETWORK: "error_network",
  ERROR_OUT_OF_STOCK: "error_out_of_stock",
  GUEST_LOGIN: "guest_login",
  INELIGIBLE: "ineligible",
}

/** Format ISO datetime to "DD/MM/YYYY HH:mm" */
export const formatDateTime = (isoString) => {
  if (!isoString) return ""
  try {
    const d = new Date(isoString)
    if (isNaN(d.getTime())) return isoString
    const day = String(d.getDate()).padStart(2, "0")
    const month = String(d.getMonth() + 1).padStart(2, "0")
    const year = d.getFullYear()
    const hours = String(d.getHours()).padStart(2, "0")
    const minutes = String(d.getMinutes()).padStart(2, "0")
    return `${day}/${month}/${year} ${hours}:${minutes}`
  } catch {
    return isoString
  }
}

/** Format ISO datetime to "DD/MM/YYYY" */
export const formatDateOnly = (isoString) => {
  if (!isoString) return ""
  try {
    const d = new Date(isoString)
    if (isNaN(d.getTime())) return isoString
    const day = String(d.getDate()).padStart(2, "0")
    const month = String(d.getMonth() + 1).padStart(2, "0")
    const year = d.getFullYear()
    return `${day}/${month}/${year}`
  } catch {
    return isoString
  }
}

/** Format ISO datetime to "DD/MM" (safe fallback "") */
export const formatShortDeadline = (isoString) => {
  if (!isoString) return ""
  try {
    const d = new Date(isoString)
    if (isNaN(d.getTime())) return ""
    const day = String(d.getDate()).padStart(2, "0")
    const month = String(d.getMonth() + 1).padStart(2, "0")
    return `${day}/${month}`
  } catch {
    return ""
  }
}

const EMPTY_ARRAY = []

export const usePointsAndOffers = () => {
  const { t, language } = useLanguage()
  const pt = useMemo(() => t.pointsAndOffers || {}, [t])
  const ts = useMemo(() => pt.toasts || {}, [pt])
  const [searchParams, setSearchParams] = useSearchParams()
  const navigate = useNavigate()
  const currentUser = useSelector(selectCurrentUser)
  const { isAuthenticated } = useAuth()
  const { openAuthModal } = useAuthModal()

  // Tab state synced with search param `?tab=...`
  const activeTab = searchParams.get("tab") || TAB_KEYS.OVERVIEW

  const setActiveTab = useCallback(
    (tabKey) => {
      setSearchParams(
        (prev) => {
          const next = new URLSearchParams(prev)
          next.set("tab", tabKey)
          return next
        },
        { replace: true },
      )
    },
    [setSearchParams],
  )

  // Filters and Pagination
  const [vaultSubTab, setVaultSubTab] = useState("unused") // "unused" | "used" | "expired"
  const [vaultCounts, setVaultCounts] = useState({
    unused: undefined,
    used: undefined,
    expired: undefined,
  })
  const [historyFilter, setHistoryFilter] = useState("all") // "all" | "earn" | "spend"
  const [historyPage, setHistoryPage] = useState(1)
  const historyPageSize = 10
  const [exchangeSearchQuery, setExchangeSearchQuery] = useState("")
  const [exchangeCategoryFilter, setExchangeCategoryFilter] = useState("all") // "all" | "redeemable"
  const [exchangeTypeFilter, setExchangeTypeFilter] = useState("all") // "all" | "percentage" | "fixed"

  useEffect(() => {
    if (!isAuthenticated && exchangeCategoryFilter === "redeemable") {
      setExchangeCategoryFilter("all")
    }
  }, [isAuthenticated, exchangeCategoryFilter])

  // Modal & Exchange workflow states
  const [selectedVoucher, setSelectedVoucher] = useState(null)
  const [modalStep, setModalStep] = useState(MODAL_STEPS.NONE)
  const [newlyRedeemedVoucher, setNewlyRedeemedVoucher] = useState(null)
  const [isProcessingExchange, setIsProcessingExchange] = useState(false)
  const [technicalErrorCode, setTechnicalErrorCode] = useState(null)
  const [ineligibleInfo, setIneligibleInfo] = useState(null)

  // ─── RTK Query API Hooks ───────────────────────────────────────────
  const {
    data: overviewData,
    isLoading: isLoadingOverviewQuery,
    isFetching: isFetchingOverview,
    isError: isErrorOverview,
    refetch: refetchOverview,
  } = useGetPointsOverviewQuery(undefined, { skip: !isAuthenticated })

  const {
    data: historyData = EMPTY_ARRAY,
    isLoading: isLoadingHistoryQuery,
    isFetching: isFetchingHistory,
    refetch: refetchHistory,
  } = useGetPointsHistoryQuery(
    {
      page: historyPage,
      pageSize: historyPageSize,
      type: historyFilter !== "all" ? historyFilter : undefined,
    },
    { refetchOnMountOrArgChange: true, skip: !isAuthenticated },
  )

  const {
    data: templatesData = EMPTY_ARRAY,
    isLoading: isLoadingTemplatesQuery,
    isFetching: isFetchingTemplates,
    isError: isErrorTemplates,
    refetch: refetchTemplates,
  } = useGetVoucherTemplatesQuery(
    {
      category:
        isAuthenticated && exchangeCategoryFilter !== "all"
          ? exchangeCategoryFilter
          : undefined,
      search: exchangeSearchQuery?.trim() || undefined,
    },
    { refetchOnMountOrArgChange: true },
  )

  // Format inventory status query param dynamically on filter change
  const inventoryStatusParam = useMemo(() => {
    if (!vaultSubTab || vaultSubTab === "all") return undefined
    return vaultSubTab.charAt(0).toUpperCase() + vaultSubTab.slice(1).toLowerCase()
  }, [vaultSubTab])

  const {
    data: inventoryData = EMPTY_ARRAY,
    isLoading: isLoadingInventoryQuery,
    isFetching: isFetchingInventory,
    isError: isErrorInventory,
    refetch: refetchInventory,
  } = useGetVoucherInventoryQuery(
    { status: inventoryStatusParam },
    { refetchOnMountOrArgChange: true, skip: !isAuthenticated },
  )

  // Update vault count for active sub-tab upon fetch
  useEffect(() => {
    if (Array.isArray(inventoryData)) {
      const key = (vaultSubTab || "unused").toLowerCase()
      const count = inventoryData.length
      setVaultCounts((prev) => {
        if (prev[key] === count) return prev
        return {
          ...prev,
          [key]: count,
        }
      })
    }
  }, [inventoryData, vaultSubTab])

  const [redeemVoucherMutation] = useRedeemVoucherMutation()
  const { runLocked: runExchangeLocked } = useSubmitLock()

  // ─── Computed Domain States ────────────────────────────────────────
  const userPoints = useMemo(() => {
    return {
      availablePoints: overviewData?.balance ?? 0,
      expiringPoints: overviewData?.expiringSoon ?? 0,
      expiringBefore:
        overviewData?.expiringBefore ?? overviewData?.expiringSoonDate ?? null,
      expiryDate: pt.banner?.withinNext30Days || "trong 30 ngày tới",
      totalAccumulated: overviewData?.totalEarned ?? 0,
      totalRedeemed: overviewData?.totalRedeemed ?? 0,
    }
  }, [overviewData, pt])

  // Overview recent activities
  const recentActivities = useMemo(() => {
    const raw = overviewData?.recentActivities
    if (!Array.isArray(raw)) return []
    return raw.map((item, idx) => ({
      id: item.transactionId || `recent-${idx}`,
      transactionId: item.transactionId,
      title: item.sourceDescription || (item.type === "Earn" ? "Tích lũy điểm" : "Sử dụng điểm"),
      subtitle:
        item.type === "Earn"
          ? "Tích lũy hoàn tất"
          : item.type === "Redeem"
            ? "Đổi voucher"
            : "Điểm hết hạn",
      date: formatDateTime(item.createdAt),
      createdAt: item.createdAt,
      points: item.amount ?? (item.type === "Earn" ? 50 : -50),
      type: (item.type || "Earn").toLowerCase(),
      icon: item.type === "Earn" ? "star" : "exchange",
    }))
  }, [overviewData?.recentActivities])

  // Formatted & Filtered Voucher Templates
  const formattedTemplates = useMemo(() => {
    if (!Array.isArray(templatesData)) return []
    const cd = pt.cards || {}
    const dt = pt.detail || {}
    return templatesData.map((tpl) => {
      const badge = formatDiscountBadge(tpl.discountType, tpl.discountValue, cd, language, dt)
      const localizedConditions = getLocalizedConditions(tpl, pt, language)

      const stock = tpl.stock ?? 0
      const apiStatusLower = String(tpl.status || "").toLowerCase()
      let status
      if (apiStatusLower === "expired") {
        status = "expired"
      } else if (apiStatusLower === "paused") {
        status = "paused"
      } else if (
        stock <= 0 ||
        apiStatusLower === "out_of_stock" ||
        apiStatusLower === "outofstock"
      ) {
        status = "out_of_stock"
      } else if (tpl.isRedeemable) {
        status = "available"
      } else {
        status = "unavailable"
      }

      return {
        id: tpl.templateId,
        templateId: tpl.templateId,
        title: tpl.name,
        name: tpl.name,
        badge,
        discountType: tpl.discountType,
        discountValue: tpl.discountValue,
        rawDescription: tpl.description || "",
        localizedConditions,
        description: tpl.description || localizedConditions || cd.defaultCondition || "Áp dụng khi thanh toán khóa học/lớp học",
        conditions: tpl.conditions,
        expiryDate: tpl.validityDays > 0 ? (cd.validDays || "Hạn {{days}} ngày").replace("{{days}}", tpl.validityDays) : tpl.isNeverExpired ? cd.noExpiry || "Không giới hạn" : cd.valid30Days || "Hạn 30 ngày",
        validityDays: tpl.validityDays,
        pointsRequired: tpl.pointsRequired || 0,
        stock,
        isRedeemable: !!tpl.isRedeemable,
        notRedeemableReason: tpl.notRedeemableReason || null,
        notRedeemableReasonCode: tpl.notRedeemableReasonCode || null,
        missingPoints: tpl.missingPoints ?? null,
        maxDiscountAmount: tpl.maxDiscountAmount ?? null,
        minOrderAmount: tpl.minOrderAmount ?? null,
        minLearners: tpl.minLearners ?? null,
        isOnlyNewUser: !!tpl.isOnlyNewUser,
        isNotCombineOther: !!tpl.isNotCombineOther,
        scopeType: tpl.scopeType ?? null,
        sponsorType: tpl.sponsorType ?? null,
        redeemValidFrom: tpl.redeemValidFrom ?? null,
        redeemValidTo: tpl.redeemValidTo ?? null,
        usageValidTo: tpl.usageValidTo ?? null,
        isNeverExpired: !!tpl.isNeverExpired,
        limitPerUser: tpl.limitPerUser ?? null,
        userRedeemedCount: tpl.userRedeemedCount ?? 0,
        apiStatus: tpl.status ?? null,
        targetAudienceLabel: tpl.targetAudienceLabel ?? null,
        benefitSummary: tpl.benefitSummary ?? null,
        usageInstructions: getLocalizedUsageInstructions(tpl, pt),
        deadlineShort: formatShortDeadline(tpl.redeemValidTo || tpl.usageValidTo),
        status,
        category: "course",
      }
    })
  }, [templatesData, pt, language])

  const filteredExchangeVouchers = useMemo(() => {
    return formattedTemplates.filter((v) => {
      const matchSearch =
        v.title.toLowerCase().includes(exchangeSearchQuery.toLowerCase()) ||
        v.description.toLowerCase().includes(exchangeSearchQuery.toLowerCase())
      
      let matchCategory = true
      if (isAuthenticated && exchangeCategoryFilter === "redeemable") {
        matchCategory = v.isRedeemable
      }

      let matchType = true
      if (exchangeTypeFilter === "percentage") {
        matchType = v.discountType === "Percentage"
      } else if (exchangeTypeFilter === "fixed") {
        matchType = v.discountType === "FixedAmount"
      }

      return matchSearch && matchCategory && matchType
    })
  }, [formattedTemplates, exchangeSearchQuery, exchangeCategoryFilter, exchangeTypeFilter, isAuthenticated])

  const redeemablePreviewVouchers = useMemo(() => {
    // Preview is a discovery surface: show redeemable templates even when the
    // learner does not have enough points yet (the card shows "need N points").
    return formattedTemplates
      .filter(
        (v) =>
          v.stock > 0 &&
          !["expired", "paused", "out_of_stock"].includes(v.status),
      )
      .slice(0, 2)
  }, [formattedTemplates])

  // Formatted Vault Inventory
  const transformInventoryItem = useCallback((item) => {
    const viItem = pt.vault?.item || {}
    const numberLocale = getNumberLocale(language)
    const isPercentage = item.discountType === "Percentage"
    const discountTag = isPercentage
      ? `${item.discountValue}%`
      : formatCompactFixedAmount(item.discountValue, language, pt.detail)

    const statusLower = (item.status || "Unused").toLowerCase()
    return {
      id: item.voucherId || `inv-${item.code}`,
      voucherId: item.voucherId,
      code: item.code,
      title: item.name,
      name: item.name,
      discountTag,
      discountType: item.discountType,
      discountValue: item.discountValue,
      status: statusLower,
      expiryDate: formatDateOnly(item.expiresAt),
      expiresAt: item.expiresAt,
      usedDate: item.redeemedAt ? formatDateTime(item.redeemedAt) : null,
      redeemedAt: item.redeemedAt,
      badge:
        statusLower === "unused"
          ? viItem.badgeUnused || "Chưa dùng"
          : statusLower === "used"
            ? viItem.badgeUsed || "Đã dùng"
            : viItem.badgeExpired || "Hết hạn",
      description: isPercentage
        ? (viItem.percentDiscountDesc || "Giảm {{percent}}% học phí khi thanh toán").replace("{{percent}}", item.discountValue)
        : (viItem.fixedDiscountDesc || "Trừ trực tiếp {{amount}} vào hóa đơn").replace(
            "{{amount}}",
            Number(item.discountValue || 0).toLocaleString(numberLocale) + (language === "vi" ? " đ" : " VND"),
          ),
    }
  }, [pt, language])

  const filteredVaultVouchers = useMemo(() => {
    if (!Array.isArray(inventoryData)) return []
    return inventoryData.map(transformInventoryItem)
  }, [inventoryData, transformInventoryItem])

  // Formatted History List
  const formattedHistory = useMemo(() => {
    if (!Array.isArray(historyData)) return []
    return historyData.map((item, idx) => {
      const typeLower = (item.type || "Earn").toLowerCase()
      const isSpend = typeLower === "redeem" || typeLower === "expire" || (item.amount || 0) < 0
      return {
        id: item.transactionId || `tx-${idx}`,
        transactionId: item.transactionId,
        title: item.sourceDescription || (typeLower === "earn" ? "Tích lũy điểm" : "Sử dụng điểm"),
        subtitle:
          typeLower === "earn"
            ? "Tích lũy hoàn tất"
            : typeLower === "redeem"
              ? "Sử dụng điểm đổi voucher"
              : "Điểm thưởng hết hạn",
        date: formatDateTime(item.createdAt),
        createdAt: item.createdAt,
        points: item.amount || 0,
        type: isSpend ? "spend" : "earn",
        rawType: item.type,
        icon: typeLower === "earn" ? "check" : "exchange",
      }
    })
  }, [historyData])

  const filteredHistory = useMemo(() => {
    if (historyFilter === "earn") {
      return formattedHistory.filter((item) => item.type === "earn" || item.points > 0)
    }
    if (historyFilter === "spend") {
      return formattedHistory.filter((item) => item.type === "spend" || item.points < 0)
    }
    return formattedHistory
  }, [formattedHistory, historyFilter])

  // ─── User Actions & Flow ───────────────────────────────────────────
  const handleOpenExchangeModal = useCallback(
    (voucher) => {
      if (!voucher) return
      if (!isAuthenticated) {
        setSelectedVoucher(voucher)
        setIneligibleInfo(null)
        setModalStep(MODAL_STEPS.GUEST_LOGIN)
        return
      }

      const balance = overviewData?.balance ?? 0
      const pointsRequired = voucher.pointsRequired || 0
      const apiStatus = String(voucher.apiStatus || "").toLowerCase()
      const isExpired = apiStatus === "expired"
      const isPaused = apiStatus === "paused"
      const isOutOfStock =
        (voucher.stock ?? 0) <= 0 ||
        voucher.status === "out_of_stock" ||
        apiStatus === "out_of_stock" ||
        apiStatus === "outofstock"
      const isShortOnPoints = pointsRequired > balance
      const isIneligible =
        voucher.isRedeemable === false ||
        isOutOfStock ||
        isExpired ||
        isPaused ||
        isShortOnPoints

      if (isIneligible) {
        const missing =
          voucher.missingPoints ??
          (isShortOnPoints ? pointsRequired - balance : null)
        let reason
        if (voucher.notRedeemableReasonCode) {
          reason = getLocalizedIneligibleReason(voucher, missing, pt, language)
        } else if (isExpired) {
          reason = ts.voucherExpired || "Voucher đã hết hạn sử dụng."
        } else if (isPaused) {
          reason = ts.voucherPaused || "Voucher tạm thời ngừng đổi."
        } else if (isOutOfStock) {
          reason = ts.outOfStockError || "Voucher này đã hết lượt đổi!"
        } else if (isShortOnPoints) {
          const formattedMissing = Number(missing).toLocaleString(
            getNumberLocale(language),
          )
          reason = (
            ts.needMorePointsError ||
            "Bạn cần thêm {{points}} điểm để đổi voucher này!"
          ).replace("{{points}}", formattedMissing)
        } else {
          reason = getLocalizedIneligibleReason(voucher, missing, pt, language)
        }
        setSelectedVoucher(voucher)
        setIneligibleInfo({ reason, missingPoints: missing })
        setModalStep(MODAL_STEPS.INELIGIBLE)
        return
      }

      setSelectedVoucher(voucher)
      setIneligibleInfo(null)
      setTechnicalErrorCode(null)
      setModalStep(MODAL_STEPS.CONFIRM)
    },
    [overviewData?.balance, ts, isAuthenticated, pt, language],
  )

  const handleViewDetail = useCallback(
    (voucher) => {
      const templateId = voucher?.templateId || voucher?.id
      if (!templateId) return
      navigate(`/workspace/points-and-offers/${encodeURIComponent(String(templateId))}`)
    },
    [navigate],
  )

  const handleGuestLoginPromptAction = useCallback(
    (mode) => {
      if (!selectedVoucher) return
      const templateId = selectedVoucher.templateId || selectedVoucher.id
      savePendingVoucherIntent({
        templateId,
        sourcePath: "/workspace/points-and-offers?tab=exchange",
        voucherTitle: selectedVoucher.title || selectedVoucher.name || "",
      })
      setModalStep(MODAL_STEPS.NONE)
      setSelectedVoucher(null)
      openAuthModal(mode, "/workspace/points-and-offers?tab=exchange")
    },
    [selectedVoucher, openAuthModal],
  )

  const handleDismissGuestLoginPrompt = useCallback(() => {
    clearPendingVoucherIntent()
    setModalStep(MODAL_STEPS.NONE)
    setSelectedVoucher(null)
    setIneligibleInfo(null)
  }, [])

  const handleGuestBannerAuth = useCallback(
    (mode) => {
      clearPendingVoucherIntent()
      openAuthModal(mode, "/workspace/points-and-offers")
    },
    [openAuthModal],
  )

  const handleCloseModal = useCallback(() => {
    if (isProcessingExchange) return // Lock modal while in-flight
    setModalStep(MODAL_STEPS.NONE)
    setSelectedVoucher(null)
    setIneligibleInfo(null)
  }, [isProcessingExchange])

  /**
   * Redeem Voucher with auto-retry (up to 3 attempts, 2s interval)
   * and fallback technical error code display `ERR-{Timestamp}-{UserId}`
   */
  const handleConfirmExchange = useCallback(async () => {
    if (!selectedVoucher || isProcessingExchange) return

    await runExchangeLocked(async () => {
      const templateId = selectedVoucher.templateId || selectedVoucher.id
      const idempotencyKey =
        typeof crypto !== "undefined" && crypto.randomUUID
          ? crypto.randomUUID()
          : `${Date.now()}-${Math.random().toString(36).slice(2)}`

      setModalStep(MODAL_STEPS.PROCESSING)
      setIsProcessingExchange(true)
      setTechnicalErrorCode(null)

      try {
        const response = await redeemVoucherMutation({
          templateId,
          idempotencyKey,
        }).unwrap()

        const newVoucher = {
          id: response?.voucherId || `vault-${Date.now()}`,
          voucherId: response?.voucherId,
          code: response?.code,
          title: response?.name || selectedVoucher.title,
          name: response?.name || selectedVoucher.title,
          discountType: response?.discountType || selectedVoucher.discountType,
          discountValue:
            response?.discountValue || selectedVoucher.discountValue,
          discountTag:
            response?.discountType === "Percentage"
              ? `${response?.discountValue}%`
              : response?.discountValue >= 1000
                ? `${response?.discountValue / 1000}k`
                : `${response?.discountValue}đ`,
          status: (response?.status || "Unused").toLowerCase(),
          expiryDate:
            formatDateOnly(response?.expiresAt) || selectedVoucher.expiryDate,
          expiresAt: response?.expiresAt,
          badge: pt.vault?.item?.badgeUnused || "Chưa dùng",
          description:
            selectedVoucher.description || selectedVoucher.conditions,
        }

        setNewlyRedeemedVoucher(newVoucher)
        setModalStep(MODAL_STEPS.SUCCESS)
        toast.success(ts.redeemSuccess || "Đổi voucher thành công!", {
          duration: 2000,
        })
      } catch (err) {
        const status = err?.status || err?.originalStatus
        const errorMessage =
          err?.data?.message || err?.data?.title || err?.message || ""

        // 1. Out of stock
        if (
          errorMessage.toLowerCase().includes("out of stock") ||
          errorMessage.toLowerCase().includes("hết lượt") ||
          errorMessage.toLowerCase().includes("hết hàng")
        ) {
          setModalStep(MODAL_STEPS.ERROR_OUT_OF_STOCK)
          return
        }

        // 2. Business / duplicate conflict error (4xx)
        if (typeof status === "number" && status >= 400 && status < 500) {
          setModalStep(MODAL_STEPS.NONE)
          setSelectedVoucher(null)
          toast.error(
            errorMessage ||
              ts.cannotRedeemNow ||
              "Không thể đổi voucher vào lúc này.",
          )
          return
        }

        // 3. Network or Server error
        const userId = currentUser?.id || currentUser?.accountId || "GUEST"
        const timestamp = Math.floor(Date.now() / 1000)
        const errCode = `ERR-${timestamp}-${userId}`
        setTechnicalErrorCode(errCode)
        setModalStep(MODAL_STEPS.ERROR_NETWORK)
      } finally {
        setIsProcessingExchange(false)
      }
    })
  }, [
    selectedVoucher,
    isProcessingExchange,
    runExchangeLocked,
    redeemVoucherMutation,
    currentUser,
    ts,
    pt,
  ])

  const handleCopyCode = useCallback((code) => {
    if (!code) return
    if (navigator?.clipboard?.writeText) {
      navigator.clipboard.writeText(code)
      const msg = ts.copySuccess
        ? ts.copySuccess.replace("{{code}}", code)
        : `Đã sao chép mã ${code} vào bộ nhớ tạm!`
      toast.success(msg, { duration: 2000 })
    } else {
      const msg = ts.copySuccessSimple
        ? ts.copySuccessSimple.replace("{{code}}", code)
        : `Đã sao chép mã ${code}!`
      toast.success(msg, { duration: 2000 })
    }
  }, [ts])

  const handleGoToVault = useCallback(() => {
    // Navigate first: handleCloseModal() only resets modal state, but keeping
    // the URL write ahead of it makes the tab switch independent of the modal
    // close/processing guard.
    setVaultSubTab("unused")
    setActiveTab(TAB_KEYS.VAULT)
    handleCloseModal()
  }, [handleCloseModal, setActiveTab])

  const handleUseVoucher = useCallback(
    (voucher) => {
      const code = voucher?.code
      if (code && navigator?.clipboard?.writeText) {
        navigator.clipboard.writeText(code)
      }
      const copiedMsg = ts.copySuccess
        ? ts.copySuccess.replace("{{code}}", code)
        : `Đã sao chép mã ${code} vào bộ nhớ tạm!`
      const guidance =
        ts.useVoucherGuide ||
        "Bạn sẽ được chuyển đến danh sách khóa học — chọn khóa học và áp dụng mã khi thanh toán."
      toast.success(`${copiedMsg} ${guidance}`)
      navigate("/workspace/explore-courses")
    },
    [navigate, ts],
  )

  // Post-auth resume: after login/register completes and authenticated data has
  // arrived, reopen the confirm/ineligible modal for the pending voucher (never
  // auto-redeem). Detail pages handle their own resume, so skip those intents.
  useEffect(() => {
    if (!isAuthenticated) return
    if (overviewData === undefined || !Array.isArray(templatesData)) return
    if (
      isLoadingOverviewQuery ||
      isFetchingOverview ||
      isLoadingTemplatesQuery ||
      isFetchingTemplates
    ) {
      return
    }

    const intent = readPendingVoucherIntent()
    if (!intent) return
    if (
      intent.sourcePath &&
      /\/points-and-offers\/\d+/.test(intent.sourcePath)
    ) {
      return
    }

    clearPendingVoucherIntent()
    const match = formattedTemplates.find(
      (v) => String(v.templateId) === String(intent.templateId),
    )
    if (match) {
      setActiveTab(TAB_KEYS.EXCHANGE)
      handleOpenExchangeModal(match)
    } else {
      toast.error(ts.cannotRedeemNow || "Ưu đãi này hiện không còn khả dụng.")
    }
  }, [
    isAuthenticated,
    overviewData,
    templatesData,
    isLoadingOverviewQuery,
    isFetchingOverview,
    isLoadingTemplatesQuery,
    isFetchingTemplates,
    formattedTemplates,
    handleOpenExchangeModal,
    setActiveTab,
    ts,
  ])

  return {
    // Navigation / Tabs
    activeTab,
    setActiveTab,
    TAB_KEYS,
    isAuthenticated,
    openAuthModal,

    // Domain Data
    userPoints,
    earningMethods: EARNING_METHODS,
    recentActivities,
    vouchers: filteredExchangeVouchers,
    redeemablePreviewVouchers,
    vaultVouchers: filteredVaultVouchers,
    vaultCounts,
    pointHistory: filteredHistory,

    // Loading states (combines initial loading and active fetching)
    isLoadingOverview: isLoadingOverviewQuery,
    isFetchingOverview,
    isErrorOverview,
    isLoadingTemplates: isLoadingTemplatesQuery,
    isFetchingTemplates,
    isErrorTemplates,
    isLoadingInventory: isLoadingInventoryQuery,
    isFetchingInventory,
    isErrorInventory,
    isLoadingHistory: isLoadingHistoryQuery,
    isFetchingHistory,

    // Refetch functions
    refetchOverview,
    refetchTemplates,
    refetchInventory,
    refetchHistory,

    // Modal state & actions
    modalStep,
    selectedVoucher,
    newlyRedeemedVoucher,
    isProcessingExchange,
    technicalErrorCode,
    ineligibleInfo,
    handleOpenExchangeModal,
    handleConfirmExchange,
    handleCloseModal,
    handleGoToVault,
    handleCopyCode,
    handleUseVoucher,
    handleViewDetail,
    handleGuestLoginPromptAction,
    handleDismissGuestLoginPrompt,
    handleGuestBannerAuth,

    // Filters & Pagination
    vaultSubTab,
    setVaultSubTab,
    historyFilter,
    setHistoryFilter,
    historyPage,
    setHistoryPage,
    historyPageSize,
    exchangeSearchQuery,
    setExchangeSearchQuery,
    exchangeCategoryFilter,
    setExchangeCategoryFilter,
    exchangeTypeFilter,
    setExchangeTypeFilter,
  }
}

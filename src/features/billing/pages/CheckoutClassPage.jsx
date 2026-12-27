import React, { useMemo, useRef, useState } from "react"
import ClassInfoSection from "../checkout-class/components/ClassInfoSection"
import LearnerSection from "../checkout-class/components/LearnerSection"
import CheckoutVouchers from "../checkout-class/components/CheckoutVouchers"
import OrderSummary from "../checkout-class/components/OrderSummary"
import VoucherModal from "../checkout-class/components/VoucherModal"
import { useLocation, useNavigate, useParams } from "react-router-dom"
import CheckoutClassLayout from "../checkout-class/components/CheckoutClassLayout"
import CheckoutClassSkeleton from "../checkout-class/components/CheckoutClassSkeleton"
import {
  CheckoutClassUnavailable,
  CheckoutScheduleConflict,
  CheckoutVoucherLoadError,
} from "../checkout-class/components/CheckoutClassFeedback"
import {
  useGetVouchersForClassQuery,
  useLookupVoucherForClassMutation,
} from "@/store/api/voucherApi"
import { useGetExploreClassDetailQuery } from "@/store/api/coursesApi"
import {
  useCheckoutMutation,
  useLazyLookupLearnerQuery,
} from "@/store/api/paymentsApi"
import { useTimezone } from "@/shared/hooks/useTimezone"
import { useGetProfileQuery } from "@/store/api/authApi"
import { useGetFriendsQuery } from "@/store/api/social/friendshipApi"
import { useLanguage } from "@/shared/context/LanguageContext"
import { useEffect } from "react"
import { toast } from "react-hot-toast"
import {
  formatClassEnrollment,
  getSafeMediaUrl,
  getClassEnrollmentIssue,
  getClassEnrollmentIssueMessage,
} from "@/features/courses/utils/courseUtils"
import {
  calculateVoucherDiscountsSequential,
  isVoucherCombinableWithSelection,
  translateIneligibleReason,
} from "../utils/checkoutUtils"
import { getLocalizedLanguageName } from "@/features/courses/data/courseFormOptions"
import { goBackToExploreOrigin } from "@/features/courses/utils/exploreBackNavigation"
import {
  BILLING_ERROR_CODE,
  VOUCHER_CODE_PREFIX,
} from "../utils/billingErrorCodes"
import { useSubmitLock } from "@/shared/hooks/useSubmitLock"
import { isCatspeakDesktop } from "@/features/video-call/utils/desktopBridge"
import {
  buildDesktopPaymentReturnUrls,
  extractOrderCode,
  launchPayOsCheckout,
} from "../utils/desktopPayment"
import DesktopPaymentWaitingModal from "../components/DesktopPaymentWaitingModal"

const EMPTY_VOUCHER_DATA = {
  availableVouchers: [],
  suggestedTags: [],
  notApplicableForClass: [],
  notEligible: [],
  expired: [],
  exhausted: [],
}

const CheckoutClassPage = () => {
  const { id: classId } = useParams()
  const { formatWeeklySchedule, formatDate } = useTimezone()
  const { t, language } = useLanguage()
  const tc = t.billing.checkoutClass
  const pc = t.courses?.publicClassDetail
  const navigate = useNavigate()
  const location = useLocation()
  const isWorkspace = location.pathname.startsWith("/workspace")

  const { data: profileResponse } = useGetProfileQuery()
  const currentUser = profileResponse?.data || profileResponse
  const currentAccountId = currentUser?.id || currentUser?.accountId

  const {
    data: friendsData,
    isSuccess: isFriendsSuccess,
    isFetching: isFriendsFetching,
  } = useGetFriendsQuery(currentAccountId, {
    skip: !currentAccountId,
  })
  const friendsList = useMemo(
    () =>
      Array.isArray(friendsData)
        ? friendsData
        : Array.isArray(friendsData?.data)
          ? friendsData.data
          : [],
    [friendsData],
  )

  const showNoFriends =
    isFriendsSuccess &&
    !isFriendsFetching &&
    Array.isArray(friendsData?.data ?? friendsData) &&
    friendsList.length === 0

  const [learners, setLearners] = useState(() => {
    if (currentUser) {
      return [
        {
          id: currentUser.id || currentUser.accountId || "user_1",
          name: currentUser.fullName || currentUser.name || tc.fallbackName,
          avatarImageUrl: currentUser.avatarImageUrl || "",
          email: currentUser.email || "",
          isPayer: true,
        },
      ]
    }
    return []
  })

  useEffect(() => {
    if (currentUser) {
      setLearners((prev) => {
        if (prev.length === 0 || !prev[0]?.email) {
          const newLearners = [...prev]
          newLearners[0] = {
            id: currentUser.id || currentUser.accountId || "user_1",
            name: currentUser.fullName || currentUser.name || tc.fallbackName,
            avatarImageUrl: currentUser.avatarImageUrl || "",
            email: currentUser.email || "",
            isPayer: true,
          }
          return newLearners
        }
        return prev
      })
    }
  }, [currentUser, tc.fallbackName])

  const learnerIdsAppliedRef = useRef(false)

  useEffect(() => {
    if (learnerIdsAppliedRef.current) return
    if (!isFriendsSuccess || isFriendsFetching) return

    learnerIdsAppliedRef.current = true

    const raw = new URLSearchParams(location.search).get("learnerIds")
    if (!raw) return

    const requestedIds = [
      ...new Set(
        raw
          .split(",")
          .map((value) => Number(value.trim()))
          .filter((value) => Number.isSafeInteger(value) && value > 0),
      ),
    ].filter((id) => String(id) !== String(currentAccountId))

    const getFriendAccountId = (friend) => Number(friend?.accountId ?? friend?.id ?? friend?.userId)

    const picked = requestedIds
      .map((id) => friendsList.find((friend) => getFriendAccountId(friend) === id))
      .filter(Boolean)

    if (picked.length === 0) return

    setLearners((prev) => {
      const existing = new Set(prev.map((learner) => String(learner.id)))
      const toAdd = picked
        .filter((friend) => !existing.has(String(getFriendAccountId(friend))))
        .map((friend) => ({
          id: getFriendAccountId(friend),
          name: friend.displayName || friend.fullName || friend.name || friend.username || "",
          avatarImageUrl: friend.avatarImageUrl || "",
          email: friend.maskedEmail || friend.email || "",
          isPayer: false,
        }))
      return [...prev, ...toAdd]
    })
  }, [isFriendsSuccess, isFriendsFetching, friendsList, location.search, currentAccountId])

  const [selectedVouchers, setSelectedVouchers] = useState([])
  const [isVoucherModalOpen, setIsVoucherModalOpen] = useState(false)
  const [conflictClasses, setConflictClasses] = useState(null)
  const [desktopPaymentState, setDesktopPaymentState] = useState(null)

  // Fetch Class Detail
  const {
    data: classDetail,
    isLoading: isLoadingClass,
    error: classError,
  } = useGetExploreClassDetailQuery(classId, { skip: !classId })

  const classData = classDetail
    ? {
        thumbnailUrl: classDetail.thumbnailUrl,
        className: classDetail.name,
        enrollmentLabel: formatClassEnrollment(classDetail, t.courses),
        schedule: formatWeeklySchedule(classDetail, tc.fallbackNoSchedule),
        dateRange: `${classDetail.startDate ? formatDate(classDetail.startDate) : tc.fallbackUpdating} – ${classDetail.endDate ? formatDate(classDetail.endDate) : tc.fallbackUpdating}`,
        totalSessions: classDetail.totalSessions,
        teacher: classDetail.teacher?.name,
        languageLabel:
          getLocalizedLanguageName(classDetail.language, t) ||
          classDetail.language,
        levelLabel: classDetail.levels?.filter(Boolean).join(", "),
        unitPrice: classDetail.price,
      }
    : {}

  useEffect(() => {
    if (classDetail && !isLoadingClass) {
      const enrollmentIssue = getClassEnrollmentIssue({
        classData: classDetail,
      })
      const isUpcoming =
        enrollmentIssue === "upcoming" ||
        String(classDetail.status || "").toUpperCase() === "UPCOMING"

      if (enrollmentIssue || isUpcoming) {
        toast.error(
          getClassEnrollmentIssueMessage(enrollmentIssue || "upcoming", pc),
        )

        const isWorkspace = window.location.pathname.startsWith("/workspace")
        const basePath = isWorkspace ? "/workspace" : ""
        navigate(`${basePath}/explore-courses/class/${classId}`, {
          replace: true,
        })
      }
    }
  }, [classDetail, isLoadingClass, navigate, classId, pc])

  // Fetch vouchers from API
  const discountedOrderAmount = (classData.unitPrice || 0) * learners.length
  const {
    data: voucherData,
    currentData: currentVoucherData,
    isLoading: isLoadingVouchers,
    isFetching: isFetchingVouchers,
    isError: isVouchersError,
    refetch: refetchVouchers,
  } = useGetVouchersForClassQuery(
    {
      classId,
      learnersCount: learners.length,
      orderAmount: discountedOrderAmount,
    },
    { skip: !classId },
  )

  // Use API data if available, otherwise use empty defaults
  const resolvedVoucherData = voucherData || EMPTY_VOUCHER_DATA

  // Subtotal for voucher reason formatting (guarded: classData may be empty while loading)
  const modalOrderAmount = (classData.unitPrice || 0) * learners.length
  const [lookupVoucherForClass, { isLoading: isApplyingVoucher }] =
    useLookupVoucherForClassMutation()

  useEffect(() => {
    if (
      resolvedVoucherData.availableVouchers.length > 0 ||
      selectedVouchers.length > 0
    ) {
      setSelectedVouchers((prev) => {
        const validSelected = prev.filter((selected) =>
          resolvedVoucherData.availableVouchers.some(
            (available) => available.id === selected.id,
          ),
        )

        return validSelected.map(
          (selected) =>
            resolvedVoucherData.availableVouchers.find(
              (available) => available.id === selected.id,
            ) || selected,
        )
      })
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [resolvedVoucherData.availableVouchers])

  const [lookupLearner, { isFetching: isCheckingLearner }] = useLazyLookupLearnerQuery()

  const handleAddLearner = async (email) => {
    const currentAccountIds = learners.map((learner) => learner.id)

    try {
      const response = await lookupLearner({
        email,
        classId,
        currentAccountIds,
      }).unwrap()

      if (response.success === false) {
        return {
          success: false,
          message: getErrorMessage(
            response.errorCode || response.error,
            response.message || tc.fallbackAccountNotFound,
          ),
        }
      }

      if (response.accountId) {
        const newLearner = {
          id: response.accountId,
          // CS-14: the API masks PII and returns `displayName` / `maskedEmail`;
          // fall back to legacy fields for older API versions.
          name: response.displayName || response.username,
          avatarImageUrl: response.avatarImageUrl,
          email: response.maskedEmail || response.email,
          isPayer: false,
        }

        setLearners((prev) =>
          prev.some((learner) => String(learner.id) === String(newLearner.id))
            ? prev
            : [...prev, newLearner],
        )
        return { success: true }
      }

      return {
        success: false,
        message: tc.fallbackAccountNotFound,
      }
    } catch (error) {
      const responseData = error?.data?.data || error?.data || {}
      const status = error?.status ?? error?.originalStatus
      const errorCode =
        responseData.errorCode || responseData.code || responseData.error

      // CS-14: `lookup-learner` is rate limited to 5 requests/minute/user.
      if (
        status === 429 ||
        errorCode === "COMMON_RATE_LIMIT_EXCEEDED" ||
        errorCode === "RATE_LIMIT_EXCEEDED"
      ) {
        return {
          success: false,
          message: getErrorMessage(
            "COMMON_RATE_LIMIT_EXCEEDED",
            tc.addLearnerError,
          ),
        }
      }

      return {
        success: false,
        message: getErrorMessage(
          errorCode,
          responseData.message || error?.error || tc.addLearnerError,
        ),
      }
    }
  }

  const handleRemoveLearner = (id) => {
    setLearners((current) => current.filter((learner) => learner.isPayer || learner.id !== id))
  }

  const handleToggleVoucher = (voucher) => {
    if (selectedVouchers.find((v) => v.id === voucher.id)) {
      setSelectedVouchers(selectedVouchers.filter((v) => v.id !== voucher.id))
      return
    }
    if (selectedVouchers.length >= 2) {
      toast.error(tc.maxVouchersReached)
      return
    }
    if (!isVoucherCombinableWithSelection(voucher, selectedVouchers)) {
      toast.error(tc.notCombinableHint)
      return
    }
    setSelectedVouchers([...selectedVouchers, voucher])
  }

  // Manual code entry: validates standard voucher codes and CAT-XXXXXX
  // point-redemption codes through the instructor lookup endpoint.
  const handleApplyCode = async (rawCode) => {
    const code = String(rawCode || "").trim()
    if (!code) return { success: false, message: tc.manualCodeEmpty }
    if (
      selectedVouchers.some((v) => v.code?.toUpperCase() === code.toUpperCase())
    ) {
      return {
        success: false,
        message: tc.manualCodeDuplicate.replace("{{code}}", code),
      }
    }
    if (selectedVouchers.length >= 2) {
      return { success: false, message: tc.maxVouchersReached }
    }

    try {
      const result = await lookupVoucherForClass({
        classId,
        code,
        learnersCount: learners.length,
        orderAmount: modalOrderAmount,
      }).unwrap()

      if (!result?.eligible || !result.voucher) {
        const reasonCode = result?.errorCode || result?.ineligibleReasonCode
        return {
          success: false,
          message: reasonCode
            ? translateIneligibleReason(reasonCode, tc, {
                orderAmount: modalOrderAmount,
                language,
              })
            : result?.ineligibleReason || tc.ineligible,
        }
      }

      const voucher = result.voucher
      if (selectedVouchers.some((v) => v.id === voucher.id)) {
        return {
          success: false,
          message: tc.manualCodeDuplicate.replace("{{code}}", code),
        }
      }
      if (!isVoucherCombinableWithSelection(voucher, selectedVouchers)) {
        return { success: false, message: tc.notCombinableHint }
      }

      setSelectedVouchers((prev) => [...prev, voucher])
      toast.success(tc.manualCodeApplied.replace("{{code}}", code))
      return { success: true, voucher }
    } catch (error) {
      const payload = error?.data?.data || error?.data || {}
      const reasonCode = payload.errorCode || payload.ineligibleReasonCode
      return {
        success: false,
        message: reasonCode
          ? translateIneligibleReason(reasonCode, tc, {
              orderAmount: modalOrderAmount,
              language,
            })
          : payload.message || tc.ineligible,
      }
    }
  }

  const [checkout, { isLoading: isCheckoutLoading }] = useCheckoutMutation()
  const { runLocked } = useSubmitLock()

  const getErrorMessage = (code, fallback) => {
    if (!code) return fallback
    const localized = t.billing?.errorCodes?.[code]
    return localized || fallback
  }

  const handleCheckout = async (confirmScheduleConflict = false) => {
    if (isCheckingLearner) return
    await runLocked(async () => {
      try {
        const subtotal = classData.unitPrice * learners.length
        // CS-14: match the backend's sequential application of vouchers.
        const expectedTotalDiscountVnd = calculateVoucherDiscountsSequential(
          selectedVouchers,
          subtotal,
        ).totalDiscount
        const idempotencyKey =
          typeof crypto !== "undefined" && crypto.randomUUID
            ? crypto.randomUUID()
            : `${Date.now()}-${Math.random().toString(36).slice(2)}`

        const isAppClient = new URLSearchParams(location.search).get("client") === "app"
        const isDesktopPayment = isCatspeakDesktop() && !isAppClient
        const appResultBase = `${window.location.origin}/billing/result?client=app`
        const desktopReturnUrls = isDesktopPayment
          ? buildDesktopPaymentReturnUrls({
              origin: window.location.origin,
              returnTo: `/workspace/learning/class/${classId}`,
            })
          : null
        const result = await checkout({
          idempotencyKey,
          paymentType: "ClassEnrollment",
          classId: Number(classId),
          voucherIds: selectedVouchers.map((v) => Number(v.voucherId || v.id)),
          learnerAccountIds: learners
            .filter((l) => !l.isPayer)
            .map((l) => Number(l.id)),
          expectedTotalDiscountVnd,
          confirmScheduleConflict,
          pendingClassData: "",
          returnUrl: isAppClient
            ? appResultBase
            : desktopReturnUrls
              ? desktopReturnUrls.returnUrl
              : `${window.location.origin}/workspace/learning/class/${classId}`,
          cancelUrl: isAppClient
            ? `${appResultBase}&cancel=true`
            : desktopReturnUrls
              ? desktopReturnUrls.cancelUrl
              : window.location.origin + window.location.pathname,
          planId: 0,
        }).unwrap()

        const resultPayload =
          result &&
          typeof result === "object" &&
          !Array.isArray(result) &&
          Object.prototype.hasOwnProperty.call(result, "data")
            ? result.data
            : result

        if (resultPayload?.checkoutUrl) {
          const checkoutUrl = getSafeMediaUrl(resultPayload.checkoutUrl)
          if (!checkoutUrl) throw new Error("Invalid checkout URL")
          toast.success(
            tc.redirecting || "Đang chuyển hướng đến trang thanh toán...",
          )
          await launchPayOsCheckout({
            checkoutUrl,
            orderCode: extractOrderCode(resultPayload),
            isAppClient,
            onDesktopPending: setDesktopPaymentState,
          })
        } else if (isAppClient) {
          navigate("/billing/result?client=app&free=1")
        } else {
          toast.success(tc.paymentSuccess)
          navigate(`/workspace/learning/class/${classId}`)
        }
      } catch (error) {
        const status = error?.status ?? error?.originalStatus
        const responseData = error?.data?.data || error?.data || {}
        const errorCode = responseData.errorCode || responseData.error
        const errMsg = responseData.message || error?.error || tc.paymentError

        if (
          status === 409 ||
          errorCode === BILLING_ERROR_CODE.scheduleConflict
        ) {
          const rawNames = responseData.conflictingClassNames
          const names = Array.isArray(rawNames) ? rawNames.filter(Boolean) : []
          setConflictClasses({ names })
          return
        }

        if (errorCode === BILLING_ERROR_CODE.voucherUnavailable) {
          const codeMatch = errMsg.match(
            new RegExp(`${VOUCHER_CODE_PREFIX}([^|]+)`),
          )
          const voucherCode = codeMatch ? codeMatch[1] : ""

          if (voucherCode) {
            setSelectedVouchers((prev) =>
              prev.filter((v) => v.code !== voucherCode),
            )
            const localizedMsg = getErrorMessage(
              errorCode,
              tc.voucherUnavailable,
            )
            toast.error(localizedMsg.replace("{{code}}", voucherCode))
          } else {
            toast.error(getErrorMessage(errorCode, errMsg))
          }
        } else if (errorCode === BILLING_ERROR_CODE.voucherDiscountChanged) {
          toast.error(getErrorMessage(errorCode, errMsg))
          refetchVouchers()
        } else {
          toast.error(getErrorMessage(errorCode, errMsg))
        }
      }
    })
  }

  if (isLoadingClass) return <CheckoutClassSkeleton isWorkspace={isWorkspace} />
  if (classError && !classDetail) return <CheckoutClassUnavailable tc={tc} />

  return (
    <>
      <CheckoutClassLayout
        isWorkspace={isWorkspace}
        title={tc.pageTitle}
        backLabel={tc.breadcrumbClassDetail}
        onBack={() =>
          goBackToExploreOrigin(
            navigate,
            location,
            `${isWorkspace ? "/workspace" : ""}/explore-courses/class/${classId}`,
          )
        }
        details={
          <>
            <ClassInfoSection classData={classData} t={t} />
            <LearnerSection
              learners={learners}
              onAddLearner={handleAddLearner}
              onRemoveLearner={handleRemoveLearner}
              friendsList={friendsList}
              showNoFriends={showNoFriends}
              disabled={isCheckoutLoading}
              t={t}
            />
            {classData.unitPrice !== 0 && (
              <>
                {isVouchersError && (
                  <CheckoutVoucherLoadError tc={tc} onRetry={refetchVouchers} />
                )}
                <CheckoutVouchers
                  subtotal={modalOrderAmount}
                  vouchers={resolvedVoucherData.availableVouchers}
                  suggestedTags={currentVoucherData?.suggestedTags}
                  selectedVouchers={selectedVouchers}
                  onToggleVoucher={handleToggleVoucher}
                  onRemoveVoucher={(id) =>
                    setSelectedVouchers((current) => current.filter((voucher) => voucher.id !== id))
                  }
                  onApplyCode={handleApplyCode}
                  isApplyingCode={isApplyingVoucher}
                  onOpenModal={() => setIsVoucherModalOpen(true)}
                  isVoucherLoading={
                    isLoadingVouchers || isFetchingVouchers
                  }
                  isVoucherError={isVouchersError}
                  t={t}
                />
              </>
            )}
          </>
        }
        summary={
          <OrderSummary
            unitPrice={classData.unitPrice}
            learnersCount={learners.length}
            selectedVouchers={selectedVouchers}
            onCheckout={isCheckingLearner ? undefined : handleCheckout}
            isProcessing={isCheckoutLoading}
            t={t}
          />
        }
      />

      <VoucherModal
        isOpen={isVoucherModalOpen && !isVouchersError}
        onClose={() => setIsVoucherModalOpen(false)}
        voucherData={resolvedVoucherData}
        selectedVouchers={selectedVouchers}
        onToggleVoucher={handleToggleVoucher}
        onApplyCode={handleApplyCode}
        isApplyingCode={isApplyingVoucher}
        orderAmount={modalOrderAmount}
        t={t}
      />

      <CheckoutScheduleConflict
        tc={tc}
        conflictClasses={conflictClasses}
        onClose={() => setConflictClasses(null)}
        onConfirm={() => {
          setConflictClasses(null)
          handleCheckout(true)
        }}
      />

      {desktopPaymentState && (
        <DesktopPaymentWaitingModal
          open
          checkoutUrl={desktopPaymentState.checkoutUrl}
          orderCode={desktopPaymentState.orderCode}
          onClose={() => setDesktopPaymentState(null)}
          onPaid={() => {
            setDesktopPaymentState(null)
            toast.success(tc.paymentSuccess)
            navigate(`/workspace/learning/class/${classId}`)
          }}
          onManualVerify={() => {
            setDesktopPaymentState(null)
            navigate(`/workspace/learning/class/${classId}`)
          }}
        />
      )}
    </>
  )
}

export default CheckoutClassPage

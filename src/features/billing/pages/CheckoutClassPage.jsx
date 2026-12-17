import React, { useState } from "react";
import ClassInfoSection from "../checkout-class/components/ClassInfoSection";
import LearnerSection from "../checkout-class/components/LearnerSection";
import OrderSummary from "../checkout-class/components/OrderSummary";
import VoucherModal from "../checkout-class/components/VoucherModal";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import { AlertTriangle, RotateCw } from "lucide-react";
import { useDispatch } from "react-redux";
import { Breadcrumb } from "@/shared/components/ui/navigation";
import { useGetVouchersForClassQuery, useLookupVoucherForClassMutation } from "@/store/api/voucherApi";
import { useGetExploreClassDetailQuery } from "@/store/api/coursesApi";
import {
  useCreateBillingCheckoutMutation,
  useGetBillingFxRatesQuery,
  useGetLearnerWalletQuery,
  useLazyLookupLearnerQuery,
} from "@/store/api/paymentsApi";
import { baseApi } from "@/store/api/baseApi";
import { useTimezone } from "@/shared/hooks/useTimezone";
import { useGetProfileQuery } from "@/store/api/authApi";
import { useGetFriendsQuery } from "@/store/api/social/friendshipApi";
import { useLanguage } from "@/shared/context/LanguageContext";
import { useEffect } from "react";
import { toast } from "react-hot-toast";
import {
  defaultCourseThumbnail,
  getClassEnrollmentIssue,
  getClassEnrollmentIssueMessage,
} from "@/features/courses/utils/courseUtils";
import PayOSQrCheckoutPanel from "../components/PayOSQrCheckoutPanel";
import {
  CLASS_ENROLLMENT_SETTLEMENT_INVALIDATION_TAGS,
  isSettledBillingOrder,
  normalizeBillingStatus,
} from "../utils/payosCheckout";
import { isVoucherCombinableWithSelection, translateIneligibleReason } from "../utils/checkoutUtils";
import { getLocalizedLanguageName } from "@/features/courses/data/courseFormOptions";
import {
  BILLING_ERROR_CODE,
  VOUCHER_CODE_PREFIX,
  VOUCHER_UNAVAILABLE_ERROR_CODES,
} from "../utils/billingErrorCodes";
import { useSubmitLock } from "@/shared/hooks/useSubmitLock";
import { getDefaultCurrencyForProvider } from "../utils/fxFormatting";
import { getSafeProviderCheckoutUrl } from "../utils/safeBillingUrl";

const EMPTY_VOUCHER_DATA = {
  availableVouchers: [],
  suggestedTags: [],
  notApplicableForClass: [],
  notEligible: [],
  expired: [],
  exhausted: [],
};

const CheckoutClassPage = () => {
  const { id: classId } = useParams();
  const { formatWeeklySchedule, formatDate } = useTimezone();
  const { t, language } = useLanguage();
  const tc = t.billing.checkoutClass;
  const pc = t.courses?.publicClassDetail;
  const navigate = useNavigate();
  const location = useLocation();
  const isWorkspace = location.pathname.startsWith("/workspace");

  const { data: profileResponse } = useGetProfileQuery();
  const currentUser = profileResponse?.data || profileResponse;
  const currentAccountId = currentUser?.id || currentUser?.accountId;

  const { data: friendsData } = useGetFriendsQuery(currentAccountId, {
    skip: !currentAccountId,
  });
  const friendsList = Array.isArray(friendsData)
    ? friendsData
    : Array.isArray(friendsData?.data)
    ? friendsData.data
    : [];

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
      ];
    }
    return [];
  });

  useEffect(() => {
    if (currentUser) {
      setLearners((prev) => {
        if (prev.length === 0 || !prev[0]?.email) {
          const newLearners = [...prev];
          newLearners[0] = {
            id: currentUser.id || currentUser.accountId || "user_1",
            name: currentUser.fullName || currentUser.name || tc.fallbackName,
            avatarImageUrl: currentUser.avatarImageUrl || "",
            email: currentUser.email || "",
            isPayer: true,
          };
          return newLearners;
        }
        return prev;
      });
    }
  }, [currentUser, tc.fallbackName]);

  const [selectedVouchers, setSelectedVouchers] = useState([]);
  const [isVoucherModalOpen, setIsVoucherModalOpen] = useState(false);

  // Fetch Class Detail
  const {
    data: classDetail,
    isLoading: isLoadingClass,
    error: classError,
  } = useGetExploreClassDetailQuery(classId, { skip: !classId });

  const classData = classDetail
    ? {
        thumbnailUrl: classDetail.thumbnailUrl || defaultCourseThumbnail,
        courseName: classDetail.courseName || tc.fallbackCourseName,
        classCode: classDetail.name,
        className: classDetail.name,
        availableSlots: classDetail.remainingSlots,
        maxSlots: classDetail.capacity,
        schedule: formatWeeklySchedule(classDetail, tc.fallbackNoSchedule),
        dateRange: `${classDetail.startDate ? formatDate(classDetail.startDate) : tc.fallbackUpdating} - ${classDetail.endDate ? formatDate(classDetail.endDate) : tc.fallbackUpdating}`,
        totalSessions: classDetail.totalSessions,
        teacher: classDetail.teacher?.name,
        tags: [getLocalizedLanguageName(classDetail.language, t) || classDetail.language, ...classDetail.levels].filter(Boolean),
        unitPrice: classDetail.price,
      }
    : {};

  useEffect(() => {
    if (classDetail && !isLoadingClass) {
      const enrollmentIssue = getClassEnrollmentIssue({
        classData: classDetail,
      });
      const isUpcoming =
        enrollmentIssue === "upcoming" ||
        String(classDetail.status || "").toUpperCase() === "UPCOMING";

      if (enrollmentIssue || isUpcoming) {
        toast.error(
          getClassEnrollmentIssueMessage(enrollmentIssue || "upcoming", pc),
        );

        const isWorkspace = window.location.pathname.startsWith("/workspace");
        const basePath = isWorkspace ? "/workspace" : "";
        navigate(`${basePath}/explore-courses/class/${classId}`, {
          replace: true,
        });
      }
    }
  }, [classDetail, isLoadingClass, navigate, classId, pc]);

  // Fetch vouchers from API
  const discountedOrderAmount = (classData.unitPrice || 0) * learners.length;
  const {
    data: voucherData,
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
  );

  // Use API data if available, otherwise use empty defaults
  const resolvedVoucherData = voucherData || EMPTY_VOUCHER_DATA;

  // Subtotal for voucher reason formatting (guarded: classData may be empty while loading)
  const modalOrderAmount = (classData.unitPrice || 0) * learners.length;
  const [lookupVoucherForClass, { isLoading: isApplyingVoucher }] =
    useLookupVoucherForClassMutation();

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
        );

        return validSelected.map(
          (selected) =>
            resolvedVoucherData.availableVouchers.find(
              (available) => available.id === selected.id,
            ) || selected,
        );
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [resolvedVoucherData.availableVouchers]);

  const [lookupLearner] = useLazyLookupLearnerQuery();

  const handleAddLearner = async (email) => {
    const currentAccountIds = learners.map((learner) => learner.id);

    try {
      const response = await lookupLearner({
        email,
        classId,
        currentAccountIds,
      }).unwrap();

      if (response.success === false) {
        return {
          success: false,
          message: getErrorMessage(
            response.errorCode || response.error,
            response.message || tc.fallbackAccountNotFound,
          ),
        };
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
        };

        setLearners((prev) => [...prev, newLearner]);
        return { success: true };
      }

      return {
        success: false,
        message: tc.fallbackAccountNotFound,
      };
    } catch (error) {
      const responseData = error?.data?.data || error?.data || {};
      const status = error?.status ?? error?.originalStatus;
      const errorCode =
        responseData.errorCode || responseData.code || responseData.error;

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
        };
      }

      return {
        success: false,
        message: getErrorMessage(
          errorCode,
          responseData.message || error?.error || tc.addLearnerError,
        ),
      };
    }
  };

  const handleRemoveLearner = (id) => {
    setLearners(learners.filter((l) => l.id !== id));
  };

  const handleToggleVoucher = (voucher) => {
    if (selectedVouchers.find((v) => v.id === voucher.id)) {
      setSelectedVouchers(selectedVouchers.filter((v) => v.id !== voucher.id));
      return;
    }
    if (selectedVouchers.length >= 2) {
      toast.error(tc.maxVouchersReached);
      return;
    }
    if (!isVoucherCombinableWithSelection(voucher, selectedVouchers)) {
      toast.error(tc.notCombinableHint);
      return;
    }
    setSelectedVouchers([...selectedVouchers, voucher]);
  };

  // Manual code entry: validates standard voucher codes and CAT-XXXXXX
  // point-redemption codes through the instructor lookup endpoint.
  const handleApplyCode = async (rawCode) => {
    const code = String(rawCode || "").trim();
    if (!code) return { success: false, message: tc.manualCodeEmpty };
    if (selectedVouchers.some((v) => v.code?.toUpperCase() === code.toUpperCase())) {
      return {
        success: false,
        message: tc.manualCodeDuplicate.replace("{{code}}", code),
      };
    }
    if (selectedVouchers.length >= 2) {
      return { success: false, message: tc.maxVouchersReached };
    }

    try {
      const result = await lookupVoucherForClass({
        classId,
        code,
        learnersCount: learners.length,
        orderAmount: modalOrderAmount,
      }).unwrap();

      if (!result?.eligible || !result.voucher) {
        const reasonCode = result?.errorCode || result?.ineligibleReasonCode;
        return {
          success: false,
          message: reasonCode
            ? translateIneligibleReason(reasonCode, tc, {
                orderAmount: modalOrderAmount,
                language,
              })
            : result?.ineligibleReason || tc.ineligible,
        };
      }

      const voucher = result.voucher;
      if (selectedVouchers.some((v) => v.id === voucher.id)) {
        return {
          success: false,
          message: tc.manualCodeDuplicate.replace("{{code}}", code),
        };
      }
      if (!isVoucherCombinableWithSelection(voucher, selectedVouchers)) {
        return { success: false, message: tc.notCombinableHint };
      }

      setSelectedVouchers((prev) => [...prev, voucher]);
      toast.success(tc.manualCodeApplied.replace("{{code}}", code));
      return { success: true, voucher };
    } catch (error) {
      const payload = error?.data?.data || error?.data || {};
      const reasonCode = payload.errorCode || payload.ineligibleReasonCode;
      return {
        success: false,
        message: reasonCode
          ? translateIneligibleReason(reasonCode, tc, {
              orderAmount: modalOrderAmount,
              language,
            })
          : payload.message || tc.ineligible,
      };
    }
  };

  const dispatch = useDispatch();
  const [createBillingCheckout, { isLoading: isCheckoutLoading }] =
    useCreateBillingCheckoutMutation();
  const { data: walletResponse } = useGetLearnerWalletQuery();
  const wallet = walletResponse?.data || walletResponse || {};
  const [useWallet, setUseWallet] = useState(false);
  const [activeMobileStep, setActiveMobileStep] = useState(1);
  const [checkoutOrder, setCheckoutOrder] = useState(null);
  const { runLocked } = useSubmitLock();

  // Ticket #25: multi-gateway presentation. The FX snapshot is advisory only —
  // a failing `fx-rates` request must never block PayOS/MoMo checkout.
  const [selectedProvider, setSelectedProvider] = useState("PayOS");
  const [selectedCurrency, setSelectedCurrency] = useState(() =>
    getDefaultCurrencyForProvider("PayOS", language),
  );
  const { data: fxRatesResponse } = useGetBillingFxRatesQuery();
  const fxRates = Array.isArray(fxRatesResponse?.data)
    ? fxRatesResponse.data
    : Array.isArray(fxRatesResponse)
      ? fxRatesResponse
      : [];

  const handleProviderChange = (nextProvider) => {
    if (nextProvider === selectedProvider) return;
    setSelectedProvider(nextProvider);
    setSelectedCurrency(getDefaultCurrencyForProvider(nextProvider, language));
  };

  const getErrorMessage = (code, fallback) => {
    if (!code) return fallback;
    const localized = t.billing?.errorCodes?.[code];
    return localized || fallback;
  };

  const settleEnrollment = () => {
    // Ticket 24D: the gateway leg confirms after the mutation, so settle-time
    // invalidation is what refreshes the wallet and the enrolled class view.
    dispatch(
      baseApi.util.invalidateTags(CLASS_ENROLLMENT_SETTLEMENT_INVALIDATION_TAGS),
    );
    setCheckoutOrder(null);
    toast.success(tc.paymentSuccess);
    navigate(`/workspace/learning/class/${classId}`);
  };

  const handlePaid = () => {
    settleEnrollment();
  };

  const handleCheckout = async () => {
    await runLocked(async () => {
      try {
        // The backend prices every seat/voucher/commission server-side: only
        // learner and voucher identifiers plus the wallet opt-in are sent.
        const learnerAccountIds = Array.from(
          new Set(
            learners
              .map((learner) => Number(learner.id))
              .filter((id) => Number.isInteger(id) && id > 0),
          ),
        );
        const voucherIds = selectedVouchers
          .map((voucher) => Number(voucher.voucherId || voucher.id))
          .filter((id) => Number.isInteger(id) && id > 0);
        const idempotencyKey =
          typeof crypto !== "undefined" && crypto.randomUUID
            ? crypto.randomUUID()
            : `${Date.now()}-${Math.random().toString(36).slice(2)}`;

        const result = await createBillingCheckout({
          idempotencyKey,
          productType: "ClassEnrollment",
          classId: Number(classId),
          learnerAccountIds,
          voucherIds,
          useWallet,
          provider: selectedProvider,
          preferredCurrency:
            selectedProvider === "PayPal" ? selectedCurrency : "VND",
        }).unwrap();

        const order =
          result &&
          typeof result === "object" &&
          !Array.isArray(result) &&
          Object.prototype.hasOwnProperty.call(result, "data")
            ? result.data
            : result;

        const settled =
          !order ||
          order.isWalletOnly === true ||
          Number(order.gatewayDueVnd ?? 0) <= 0 ||
          isSettledBillingOrder(order) ||
          normalizeBillingStatus(order.status) === "settled";

        if (!settled) {
          const orderProvider =
            typeof order.provider === "string" ? order.provider.trim() : "";
          const isPayosProvider =
            !orderProvider || orderProvider.toLowerCase() === "payos";
          const hasQrPayload =
            typeof order.qrPayload === "string" &&
            order.qrPayload.trim().length > 0;

          // PayOS keeps the inline QR panel; it polls the order and only offers
          // the already-validated gateway link inside the panel.
          if (isPayosProvider && (hasQrPayload || !order.checkoutUrl)) {
            setCheckoutOrder(order);
            return;
          }

          // MoMo / PayPal (and any external redirect) must leave through a URL
          // that matches the provider that created the order.
          const safeUrl = getSafeProviderCheckoutUrl(
            order.checkoutUrl,
            orderProvider || "PayOS",
            { allowSandbox: import.meta.env.DEV },
          );
          if (!safeUrl) {
            toast.error(
              t.billing?.checkout?.invalidPaymentUrl ||
                "Invalid payment link. Please try again.",
            );
            return;
          }
          window.location.assign(safeUrl);
          return;
        }

        settleEnrollment();
      } catch (error) {
        const responseData = error?.data?.data || error?.data || {};
        const errorCode = responseData.errorCode || responseData.error;
        const errMsg = responseData.message || error?.error || tc.paymentError;

        if (
          errorCode === BILLING_ERROR_CODE.scheduleConflict ||
          errorCode === BILLING_ERROR_CODE.billingScheduleConflict
        ) {
          const rawNames = responseData.conflictingClassNames;
          const names = Array.isArray(rawNames)
            ? rawNames.filter(Boolean)
            : [];
          // `v1/billing/checkout` never allows overriding a schedule conflict,
          // so there is no "enroll anyway" retry any more.
          toast.error(
            names.length > 0
              ? tc.scheduleConflictNames.replace("{{names}}", names.join(", "))
              : tc.scheduleConflictTitle,
          );
          return;
        }

        if (VOUCHER_UNAVAILABLE_ERROR_CODES.includes(errorCode)) {
          const codeMatch = errMsg.match(new RegExp(`${VOUCHER_CODE_PREFIX}([^|]+)`));
          const voucherCode = codeMatch ? codeMatch[1] : "";

          if (voucherCode) {
            setSelectedVouchers((prev) =>
              prev.filter((v) => v.code !== voucherCode),
            );
            const localizedMsg = getErrorMessage(
              errorCode,
              tc.voucherUnavailable,
            );
            toast.error(localizedMsg.replace("{{code}}", voucherCode));
          } else {
            toast.error(getErrorMessage(errorCode, errMsg));
          }
          refetchVouchers();
        } else if (errorCode === BILLING_ERROR_CODE.voucherDiscountChanged) {
          toast.error(getErrorMessage(errorCode, errMsg));
          refetchVouchers();
        } else {
          toast.error(getErrorMessage(errorCode, errMsg));
        }
      }
    });
  };

  if (isLoadingClass) {
    return (
      <div className="min-h-screen bg-primaryBg dark:bg-[#0F0F0F] flex items-center justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-[#B20000]" />
      </div>
    );
  }

  if (classError && !classDetail) {
    return (
      <div className="min-h-screen bg-primaryBg dark:bg-[#0F0F0F] flex items-center justify-center">
        <div className="text-center p-6 bg-white dark:bg-[#1A1A1A] border border-transparent dark:border-[#3F3F3F] rounded-xl shadow">
          <h2 className="text-xl font-bold text-[#B20000] dark:text-red-400 mb-2">
            {tc.classNotFound}
          </h2>
          <p className="text-gray-600 dark:text-neutral-300 mb-4">{tc.classNotFoundDesc}</p>
          <Link to="/" className="text-[#1864AB] dark:text-blue-400 font-semibold hover:underline">
            {tc.backToHome}
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-primaryBg dark:bg-[#0F0F0F]">
      <div
        className={`${isWorkspace ? "pb-24" : "max-w-7xl mx-auto p-4 md:p-6 pb-28"} space-y-6`}
      >
        <Breadcrumb
          className="flex-wrap"
          items={[
            { label: tc.breadcrumbHome, onClick: () => navigate("/") },
            {
              label: tc.breadcrumbExplore,
              onClick: () => navigate("/explore-courses"),
            },
            // { label: tc.breadcrumbCourseDetail, onClick: () => navigate(`/explore-courses/details/${course.id}`) },
            {
              label: tc.breadcrumbClassDetail,
              onClick: () => navigate(`/explore-courses/class/${classId}`),
            },
            { label: tc.breadcrumbCheckout },
          ]}
        />

        <h1 className="text-3xl font-bold text-[#1A1C1C] dark:text-white">{tc.pageTitle}</h1>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Left Column */}
          <div
            className={`lg:col-span-2 space-y-6 ${
              activeMobileStep === 1 ? "block" : "hidden lg:block"
            }`}
          >
            <ClassInfoSection classData={classData} t={t} />
            <LearnerSection
              learners={learners}
              onAddLearner={handleAddLearner}
              onRemoveLearner={handleRemoveLearner}
              maxSlots={classData.availableSlots}
              friendsList={friendsList}
              t={t}
            />
          </div>

          {/* Right Column */}
          <div className="lg:col-span-1 space-y-4">
            {isVouchersError && (
              <div
                role="alert"
                className="bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900/40 rounded-xl p-4"
              >
                <div className="flex items-start gap-3">
                  <AlertTriangle
                    size={18}
                    className="text-rose-600 dark:text-rose-400 shrink-0 mt-0.5"
                  />
                  <div className="flex-1">
                    <p className="text-sm font-bold text-rose-800 dark:text-rose-200">
                      {tc.voucherLoadErrorTitle}
                    </p>
                    <p className="text-xs text-rose-700 dark:text-rose-300 mt-0.5">
                      {tc.voucherLoadErrorDesc}
                    </p>
                    <button
                      type="button"
                      onClick={() => refetchVouchers()}
                      className="mt-2 inline-flex min-h-[44px] items-center gap-1.5 text-xs font-semibold text-rose-700 dark:text-rose-300 hover:underline cursor-pointer"
                    >
                      <RotateCw size={14} />
                      <span>{tc.retry}</span>
                    </button>
                  </div>
                </div>
              </div>
            )}
            {/* While the voucher request is failing, keep the summary in its
                loading state instead of a fake "no vouchers" message; the
                error banner above offers an explicit retry. */}
            {checkoutOrder ? (
              <PayOSQrCheckoutPanel
                order={checkoutOrder}
                onPaid={handlePaid}
                onExpired={() => setCheckoutOrder(null)}
              />
            ) : (
              <OrderSummary
                courseName={classData.courseName}
                classCode={classData.classCode}
                className={classData.className}
                unitPrice={classData.unitPrice}
                learnersCount={learners.length}
                vouchers={resolvedVoucherData.availableVouchers}
                suggestedTags={resolvedVoucherData.suggestedTags}
                selectedVouchers={selectedVouchers}
                onToggleVoucher={handleToggleVoucher}
                onRemoveVoucher={(id) =>
                  setSelectedVouchers(
                    selectedVouchers.filter((v) => v.id !== id),
                  )
                }
                onApplyCode={handleApplyCode}
                isApplyingCode={isApplyingVoucher}
                onOpenModal={() => setIsVoucherModalOpen(true)}
                onCheckout={handleCheckout}
                isProcessing={isCheckoutLoading}
                wallet={wallet}
                useWallet={useWallet}
                onToggleWallet={setUseWallet}
                isVoucherLoading={
                  isLoadingVouchers || isFetchingVouchers || isVouchersError
                }
                selectedProvider={selectedProvider}
                onProviderChange={handleProviderChange}
                selectedCurrency={selectedCurrency}
                onCurrencyChange={setSelectedCurrency}
                fxRates={fxRates}
                language={language}
                activeStep={activeMobileStep}
                onStepChange={setActiveMobileStep}
                t={t}
              />
            )}
          </div>
        </div>
      </div>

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
    </div>
  );
};

export default CheckoutClassPage;

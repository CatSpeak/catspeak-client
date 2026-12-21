import React from "react"
import {
  AlertTriangle,
  RotateCw,
  Star,
  Trophy,
  UserPlus,
} from "lucide-react"
import { useLanguage } from "@/shared/context/LanguageContext"
import Tabs, { TabContent } from "@/shared/components/ui/navigation/Tabs"
import {
  usePointsAndOffers,
  TAB_KEYS,
  MODAL_STEPS,
} from "../hooks/usePointsAndOffers"
import PointsBanner from "../components/PointsBanner"
import PointsOverviewTab from "../components/PointsOverviewTab"
import VoucherExchangeTab from "../components/VoucherExchangeTab"
import VoucherVaultTab from "../components/VoucherVaultTab"
import PointsHistoryTab from "../components/PointsHistoryTab"
import VoucherCardItem from "../components/VoucherCardItem"
import ExchangeConfirmModal from "../components/modals/ExchangeConfirmModal"
import ExchangeProcessingModal from "../components/modals/ExchangeProcessingModal"
import ExchangeSuccessModal from "../components/modals/ExchangeSuccessModal"
import ExchangeErrorModal from "../components/modals/ExchangeErrorModal"
import GuestLoginPromptModal from "../components/modals/GuestLoginPromptModal"

const GUEST_EARNING_CARDS = [
  {
    id: "earn-review",
    icon: Star,
    iconBg: "bg-[#990011]",
    titleKey: "reviewTitle",
    subtitleKey: "reviewSubtitle",
    fallbackTitle: "Đánh giá khóa học",
    fallbackSubtitle: "Sau mỗi lớp học kết thúc",
    points: 50,
  },
  {
    id: "earn-referral",
    icon: UserPlus,
    iconBg: "bg-blue-600",
    titleKey: "referralTitle",
    subtitleKey: "referralSubtitle",
    fallbackTitle: "Giới thiệu bạn bè",
    fallbackSubtitle: "Bạn bè đăng ký thành công",
    points: 200,
  },
  {
    id: "earn-milestone",
    icon: Trophy,
    iconBg: "bg-amber-500",
    titleKey: "milestoneTitle",
    subtitleKey: "milestoneSubtitle",
    fallbackTitle: "Hoàn thành lộ trình",
    fallbackSubtitle: "Hoàn thành toàn bộ khóa học",
    points: 100,
  },
]

const PointsAndOffersPage = () => {
  const { t } = useLanguage()
  const pt = t.pointsAndOffers || {}
  const gp = pt.guestPage || {}
  const ov = pt.overview || {}

  const tabs = [
    { id: TAB_KEYS.OVERVIEW, label: pt.tabs?.overview || "Tổng quan" },
    { id: TAB_KEYS.EXCHANGE, label: pt.tabs?.exchange || "Đổi Voucher" },
    { id: TAB_KEYS.VAULT, label: pt.tabs?.vault || "Kho Voucher" },
    { id: TAB_KEYS.HISTORY, label: pt.tabs?.history || "Lịch sử điểm" },
  ]

  const {
    activeTab,
    setActiveTab,
    userPoints,
    earningMethods,
    recentActivities,
    vouchers,
    redeemablePreviewVouchers,
    vaultVouchers,
    vaultCounts,
    pointHistory,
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
    isLoadingOverview,
    isFetchingOverview,
    isLoadingTemplates,
    isFetchingTemplates,
    isLoadingInventory,
    isFetchingInventory,
    isLoadingHistory,
    isFetchingHistory,
    isErrorOverview,
    isErrorTemplates,
    isErrorInventory,
    refetchOverview,
    refetchTemplates,
    refetchInventory,
    isAuthenticated,
    openAuthModal,
  } = usePointsAndOffers()

  const handleTabChange = (nextTab) => {
    setActiveTab(nextTab)
  }

  // ─── Dedicated Guest View (Hình 03, BR-UD-09..17) ──────────────────
  if (!isAuthenticated) {
    const isTemplatesLoading = isLoadingTemplates || isFetchingTemplates
    const pointsUnit = gp.pointsUnit || ov.stats?.pointsUnit || "điểm"

    return (
      <div className="w-full max-w-6xl mx-auto px-2 sm:px-4 py-2 sm:py-4">
        {/* Page Header */}
        <div className="mb-6">
          <h1 className="text-2xl sm:text-3xl font-extrabold text-gray-900 dark:text-white tracking-tight">
            {gp.title || "Điểm thưởng và Ưu đãi"}
          </h1>
          <p className="text-xs sm:text-sm text-gray-500 dark:text-neutral-400 mt-1">
            {gp.subtitle || "Tích điểm khi học và đổi lấy voucher học tập."}
          </p>
        </div>

        {/* Dark-red CTA Banner */}
        <div className="bg-[#8B0000] dark:bg-[#7A0000] text-white rounded-2xl p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-8">
          <div>
            <h2 className="text-lg sm:text-2xl font-extrabold tracking-tight">
              {gp.bannerTitle || "Học càng nhiều, ưu đãi càng lớn"}
            </h2>
            <p className="text-sm text-rose-100/90 mt-1.5">
              {gp.bannerSubtitle || "Đăng nhập để bắt đầu tích điểm"}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => handleGuestBannerAuth("login")}
              className="inline-flex items-center justify-center min-h-[42px] rounded-full bg-white text-[#8B0000] hover:bg-rose-50 px-6 text-sm font-bold shadow-sm transition cursor-pointer"
            >
              {gp.login || "Đăng nhập"}
            </button>
            <button
              type="button"
              onClick={() => handleGuestBannerAuth("register")}
              className="inline-flex items-center justify-center min-h-[42px] rounded-full border border-white/80 text-white hover:bg-white/10 px-6 text-sm font-bold transition cursor-pointer"
            >
              {gp.register || "Đăng ký"}
            </button>
          </div>
        </div>

        {/* Cách nhận điểm — exactly 3 read-only cards (BR-UD-10) */}
        <section className="mb-8">
          <h2 className="text-base sm:text-lg font-bold text-gray-900 dark:text-white mb-4">
            {gp.earningTitle || "Cách nhận điểm"}
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {GUEST_EARNING_CARDS.map((card) => {
              const IconComponent = card.icon
              return (
                <div
                  key={card.id}
                  className="bg-white dark:bg-[#1A1A1A] border border-gray-200/90 dark:border-[#3F3F3F] rounded-2xl p-5 sm:p-6 text-center shadow-sm flex flex-col items-center justify-between"
                >
                  <div className="flex flex-col items-center">
                    <div
                      className={`w-12 h-12 rounded-full ${card.iconBg} text-white flex items-center justify-center shadow-sm mb-3`}
                    >
                      <IconComponent size={22} />
                    </div>
                    <h3 className="font-bold text-gray-900 dark:text-white text-sm mb-1">
                      {gp[card.titleKey] || card.fallbackTitle}
                    </h3>
                    <p className="text-xs text-gray-500 dark:text-neutral-400">
                      {gp[card.subtitleKey] || card.fallbackSubtitle}
                    </p>
                  </div>
                  <span className="inline-block mt-3 text-xs font-semibold text-[#990011] dark:text-red-400 bg-rose-50 dark:bg-rose-950/40 border border-rose-200/90 dark:border-rose-900/40 px-3 py-1 rounded-full">
                    +{card.points} {pointsUnit}
                  </span>
                </div>
              )
            })}
          </div>
        </section>

        {/* Voucher có thể đổi */}
        <section>
          <h2 className="text-base sm:text-lg font-bold text-gray-900 dark:text-white mb-4">
            {gp.voucherSectionTitle || "Voucher có thể đổi"}
          </h2>

          {isErrorTemplates ? (
            <div className="bg-white dark:bg-[#1A1A1A] border border-rose-200 dark:border-rose-900/40 rounded-2xl p-8 sm:p-10 text-center shadow-sm">
              <div className="w-12 h-12 rounded-full bg-rose-50 dark:bg-rose-950/40 flex items-center justify-center text-rose-600 dark:text-rose-400 mx-auto mb-3">
                <AlertTriangle size={24} />
              </div>
              <h3 className="text-base font-bold text-gray-800 dark:text-white mb-4">
                {gp.loadErrorTitle || "Chưa tải được ưu đãi"}
              </h3>
              <button
                type="button"
                onClick={() => refetchTemplates()}
                className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#990011] hover:bg-[#85000f] text-white text-xs sm:text-sm font-semibold rounded-xl shadow-sm transition cursor-pointer"
              >
                <RotateCw size={15} />
                <span>{pt.modals?.error?.retryBtn || "Thử lại"}</span>
              </button>
            </div>
          ) : isTemplatesLoading ? (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 animate-pulse">
              {[1, 2, 3].map((i) => (
                <div
                  key={i}
                  className="bg-white dark:bg-[#1A1A1A] border border-gray-200/90 dark:border-[#3F3F3F] rounded-2xl p-5 h-44 flex flex-col justify-between"
                >
                  <div className="flex items-start gap-3">
                    <div className="w-10 h-10 rounded-full bg-gray-200 dark:bg-[#272727] shrink-0" />
                    <div className="flex-1 space-y-2">
                      <div className="h-4 bg-gray-200 dark:bg-[#272727] rounded w-36" />
                      <div className="h-3 bg-gray-100 dark:bg-[#242424] rounded w-24" />
                    </div>
                  </div>
                  <div className="flex items-center justify-between pt-3 border-t border-gray-100 dark:border-[#272727]">
                    <div className="h-6 bg-gray-200 dark:bg-[#272727] rounded-full w-20" />
                    <div className="h-9 bg-gray-200 dark:bg-[#272727] rounded-full w-28" />
                  </div>
                </div>
              ))}
            </div>
          ) : vouchers.length === 0 ? (
            <div className="bg-white dark:bg-[#1A1A1A] border border-gray-200/90 dark:border-[#3F3F3F] rounded-2xl p-10 text-center shadow-sm">
              <p className="text-sm text-gray-500 dark:text-neutral-400">
                {gp.emptyVouchers || "Hiện chưa có ưu đãi đang áp dụng"}
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
              {vouchers.map((voucher) => (
                <VoucherCardItem
                  key={voucher.id}
                  voucher={voucher}
                  isAuthenticated={false}
                  onViewDetail={handleViewDetail}
                  onRedeem={handleOpenExchangeModal}
                />
              ))}
            </div>
          )}
        </section>

        <GuestLoginPromptModal
          isOpen={modalStep === MODAL_STEPS.GUEST_LOGIN}
          voucher={selectedVoucher}
          onClose={handleDismissGuestLoginPrompt}
          onLogin={() => handleGuestLoginPromptAction("login")}
          onRegister={() => handleGuestLoginPromptAction("register")}
        />
      </div>
    )
  }

  // ─── Authenticated View (Hình 05) ──────────────────────────────────
  return (
    <div className="w-full max-w-6xl mx-auto px-2 sm:px-4 py-2 sm:py-4">
      {/* Page Title & Subtitle */}
      <div className="mb-6">
        <h1 className="text-xl sm:text-2xl font-bold text-balance text-gray-900 dark:text-white tracking-tight">
          {pt.pageTitle || "Quản lý Điểm thưởng và Ưu đãi"}
        </h1>
        <p className="text-xs sm:text-sm text-gray-500 dark:text-neutral-400 mt-1">
          {pt.pageSubtitle || "Theo dõi số dư điểm thưởng, tích lũy điểm và đổi lấy các voucher học tập giá trị."}
        </p>
      </div>

      {/* Hero Points Banner */}
      <PointsBanner
        availablePoints={userPoints.availablePoints}
        expiringPoints={userPoints.expiringPoints}
        expiryDate={userPoints.expiryDate}
        onRedeemClick={() => setActiveTab(TAB_KEYS.EXCHANGE)}
        isLoading={isLoadingOverview || isFetchingOverview || isErrorOverview}
      />

      {/* Main Tab Navigation Bar */}
      <Tabs
        tabs={tabs}
        activeTab={activeTab}
        onChange={handleTabChange}
        fullWidth={false}
        className="mb-6"
      />

      {/* Tab Content Panes */}
      <TabContent
        activeTab={activeTab}
        tabs={tabs}
        className="w-full"
      >
        {activeTab === TAB_KEYS.OVERVIEW && (
          <PointsOverviewTab
            userPoints={userPoints}
            earningMethods={earningMethods}
            pointHistory={recentActivities}
            redeemableVouchers={redeemablePreviewVouchers}
            onNavigateTab={setActiveTab}
            onRedeemVoucher={handleOpenExchangeModal}
            onViewDetail={handleViewDetail}
            isError={isErrorOverview || isErrorTemplates}
            isAuthenticated={isAuthenticated}
            openAuthModal={openAuthModal}
            onRetry={() => {
              refetchOverview()
              refetchTemplates()
            }}
            isLoading={
              isLoadingOverview ||
              isFetchingOverview ||
              isLoadingTemplates ||
              isFetchingTemplates
            }
          />
        )}

        {activeTab === TAB_KEYS.EXCHANGE && (
          <VoucherExchangeTab
            vouchers={vouchers}
            userPoints={userPoints.availablePoints}
            searchQuery={exchangeSearchQuery}
            onSearchChange={setExchangeSearchQuery}
            categoryFilter={exchangeCategoryFilter}
            onCategoryChange={setExchangeCategoryFilter}
            typeFilter={exchangeTypeFilter}
            onTypeChange={setExchangeTypeFilter}
            onRedeemVoucher={handleOpenExchangeModal}
            onViewDetail={handleViewDetail}
            isError={isErrorTemplates}
            onRetry={refetchTemplates}
            isLoading={isLoadingTemplates || isFetchingTemplates}
            isAuthenticated={isAuthenticated}
          />
        )}

        {activeTab === TAB_KEYS.VAULT && (
          <VoucherVaultTab
            vaultVouchers={vaultVouchers}
            vaultCounts={vaultCounts}
            activeSubTab={vaultSubTab}
            onSubTabChange={setVaultSubTab}
            onCopyCode={handleCopyCode}
            onUseNow={handleUseVoucher}
            onGoToExchange={() => setActiveTab(TAB_KEYS.EXCHANGE)}
            isError={isErrorInventory}
            onRetry={refetchInventory}
            isLoading={isLoadingInventory || isFetchingInventory}
            isAuthenticated={isAuthenticated}
          />
        )}

        {activeTab === TAB_KEYS.HISTORY && (
          <PointsHistoryTab
            pointHistory={pointHistory}
            historyFilter={historyFilter}
            onFilterChange={setHistoryFilter}
            historyPage={historyPage}
            onPageChange={setHistoryPage}
            historyPageSize={historyPageSize}
            isLoading={isLoadingHistory || isFetchingHistory}
            isAuthenticated={isAuthenticated}
          />
        )}
      </TabContent>

      {/* Modals Flow */}
      <ExchangeConfirmModal
        isOpen={
          modalStep === MODAL_STEPS.CONFIRM ||
          modalStep === MODAL_STEPS.INELIGIBLE
        }
        voucher={selectedVoucher}
        availablePoints={userPoints.availablePoints}
        onClose={handleCloseModal}
        onConfirm={handleConfirmExchange}
        isProcessing={isProcessingExchange}
        ineligibleReason={
          modalStep === MODAL_STEPS.INELIGIBLE ? ineligibleInfo?.reason : null
        }
        missingPoints={
          modalStep === MODAL_STEPS.INELIGIBLE
            ? ineligibleInfo?.missingPoints
            : null
        }
      />

      <ExchangeProcessingModal
        isOpen={modalStep === MODAL_STEPS.PROCESSING}
      />

      <ExchangeSuccessModal
        isOpen={modalStep === MODAL_STEPS.SUCCESS}
        voucher={newlyRedeemedVoucher || selectedVoucher}
        onClose={handleCloseModal}
        onViewVault={handleGoToVault}
        onCopyCode={handleCopyCode}
      />

      <ExchangeErrorModal
        isOpen={
          modalStep === MODAL_STEPS.ERROR_NETWORK ||
          modalStep === MODAL_STEPS.ERROR_OUT_OF_STOCK
        }
        errorType={
          modalStep === MODAL_STEPS.ERROR_NETWORK ? "network" : "out_of_stock"
        }
        errorCode={technicalErrorCode}
        onClose={handleCloseModal}
        onRetry={() => handleConfirmExchange()}
        onChooseAnother={() => {
          handleCloseModal()
          setActiveTab(TAB_KEYS.EXCHANGE)
        }}
      />

      <GuestLoginPromptModal
        isOpen={modalStep === MODAL_STEPS.GUEST_LOGIN}
        voucher={selectedVoucher}
        onClose={handleDismissGuestLoginPrompt}
        onLogin={() => handleGuestLoginPromptAction("login")}
        onRegister={() => handleGuestLoginPromptAction("register")}
      />
    </div>
  )
}

export default PointsAndOffersPage

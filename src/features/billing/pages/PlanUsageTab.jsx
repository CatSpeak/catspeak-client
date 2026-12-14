import React from "react"
import {
  useGetMyUsageQuery,
  useGetBillingSubscriptionCatalogQuery,
  useGetBillingSubscriptionOverviewQuery,
} from "@/store/api/plansApi"
import PlanUsageHeader from "../components/PlanUsageHeader"
import PriorityActionTriageStrip from "../components/PriorityActionTriageStrip"
import PlanFamilyCardsGrid from "../components/PlanFamilyCardsGrid"
import UsageQuotaCard from "../components/UsageQuotaCard"
import PlanFeaturesTable from "../components/PlanFeaturesTable"
import { RefreshCw, AlertCircle, Layers, CheckCircle2, XCircle } from "lucide-react"
import { useLanguage } from "@/shared/context/LanguageContext"

const fill = (template, vars) => {
  if (typeof template !== "string") return ""
  return Object.entries(vars).reduce(
    (text, [key, value]) => text.split(`{{${key}}}`).join(String(value)),
    template,
  )
}

const PlanUsageTab = () => {
  const { t } = useLanguage()
  const pageT = t?.planUsage || {}
  const quotasT = pageT.quotas || {}
  const subsT = t?.billing?.subscriptions || {}
  const summaryT = subsT.summary || {}

  const {
    data: usageData,
    isLoading,
    isError,
    refetch,
  } = useGetMyUsageQuery(undefined, {
    refetchOnMountOrArgChange: true,
  })

  // Ticket #26: additive plan-family overview and catalog are fetched
  // independently so a failure never blocks the existing usage rendering.
  const { data: subscriptionOverview } = useGetBillingSubscriptionOverviewQuery(
    undefined,
    { refetchOnMountOrArgChange: true },
  )
  const { data: subscriptionCatalog } = useGetBillingSubscriptionCatalogQuery()

  if (isLoading) {
    return (
      <div className="py-16 flex flex-col items-center justify-center gap-4">
        <div className="w-10 h-10 border-4 border-gray-200 dark:border-neutral-700 border-t-cath-red-700 dark:border-t-red-400 rounded-full animate-spin" />
        <p className="text-sm font-medium text-gray-500 dark:text-neutral-400">
          {pageT.loading || "Đang tải thông tin sử dụng gói dịch vụ..."}
        </p>
      </div>
    )
  }

  if (isError || !usageData) {
    return (
      <div className="bg-white dark:bg-[#1A1A1A] rounded-2xl p-10 border border-gray-200 dark:border-[#3F3F3F] text-center max-w-md mx-auto my-12 shadow-sm">
        <div className="w-12 h-12 rounded-full bg-rose-100 dark:bg-rose-950/40 text-rose-600 dark:text-red-400 flex items-center justify-center mx-auto mb-4">
          <AlertCircle className="w-6 h-6" />
        </div>
        <h3 className="text-lg font-bold text-gray-900 dark:text-white mb-2">
          {pageT.errorTitle || "Không Thể Tải Dữ Liệu Usage"}
        </h3>
        <p className="text-sm text-gray-500 dark:text-neutral-400 mb-6">
          {pageT.errorDesc ||
            "Đã có lỗi xảy ra khi kết nối máy chủ. Vui lòng kiểm tra lại đường truyền và thử lại."}
        </p>
        <button
          onClick={() => refetch()}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl font-semibold text-sm bg-cath-red-700 text-white hover:bg-cath-red-800 transition-colors shadow-sm"
        >
          <RefreshCw className="w-4 h-4" />
          <span>{pageT.btnRetry || "Thử Lại"}</span>
        </button>
      </div>
    )
  }

  // Filter quantifiable quota features for the cards grid
  const quotaFeatures = (usageData.features || []).filter(
    (f) =>
      f.unit !== "boolean" &&
      f.limitValue !== "true" &&
      f.limitValue !== "false",
  )

  const mergedEntitlementCount = subscriptionOverview?.mergedEntitlements
    ? Object.keys(subscriptionOverview.mergedEntitlements).length
    : 0

  return (
    <div className="space-y-4 animate-in fade-in duration-300">
      {/* 0. Priority Action Triage Strip */}
      <PriorityActionTriageStrip overview={subscriptionOverview} />

      {/* 1. Header Banner */}
      <PlanUsageHeader usageData={usageData} />

      {/* Plan-family cards + merged additive entitlements summary */}
      {subscriptionOverview && (
        <>
          <div className="flex flex-wrap items-center gap-2 rounded-xl border border-gray-200 bg-white px-4 py-3 text-sm shadow-sm dark:border-[#3F3F3F] dark:bg-[#1A1A1A]">
            <span className="inline-flex items-center gap-1.5 font-semibold text-gray-900 dark:text-white">
              <Layers className="w-4 h-4 text-cath-red-700 dark:text-red-400" />
              {summaryT.title}
            </span>

            <span
              className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs font-semibold ${
                subscriptionOverview.hasPlatformCorePro
                  ? "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300"
                  : "border-gray-200 bg-gray-50 text-gray-600 dark:border-neutral-700 dark:bg-neutral-800 dark:text-neutral-300"
              }`}
            >
              {subscriptionOverview.hasPlatformCorePro ? (
                <CheckCircle2 className="w-3.5 h-3.5" />
              ) : (
                <XCircle className="w-3.5 h-3.5" />
              )}
              {summaryT.platformCorePro}:{" "}
              {subscriptionOverview.hasPlatformCorePro
                ? summaryT.included
                : summaryT.notIncluded}
            </span>

            <span
              className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs font-semibold ${
                subscriptionOverview.hasAiTutor
                  ? "border-blue-200 bg-blue-50 text-blue-700 dark:border-blue-800 dark:bg-blue-950/40 dark:text-blue-300"
                  : "border-gray-200 bg-gray-50 text-gray-600 dark:border-neutral-700 dark:bg-neutral-800 dark:text-neutral-300"
              }`}
            >
              {subscriptionOverview.hasAiTutor ? (
                <CheckCircle2 className="w-3.5 h-3.5" />
              ) : (
                <XCircle className="w-3.5 h-3.5" />
              )}
              {summaryT.aiTutor}:{" "}
              {subscriptionOverview.hasAiTutor
                ? summaryT.included
                : summaryT.notIncluded}
            </span>

            <span className="inline-flex items-center rounded-full border border-gray-200 bg-gray-50 px-2.5 py-1 text-xs font-semibold text-gray-600 dark:border-neutral-700 dark:bg-neutral-800 dark:text-neutral-300">
              {fill(summaryT.mergedCount, { count: mergedEntitlementCount })}
            </span>
          </div>

          <PlanFamilyCardsGrid
            overview={subscriptionOverview}
            catalog={subscriptionCatalog}
          />
        </>
      )}

      {/* 2. Key Quotas Cards Grid */}
      {quotaFeatures.length > 0 && (
        <div>
          <h3 className="text-base font-bold text-gray-900 dark:text-white mb-1">
            {quotasT.title || "Hạn Ngạch Tính Năng Chính"}
          </h3>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
            {quotaFeatures.map((feature) => (
              <UsageQuotaCard key={feature.featureCode} feature={feature} />
            ))}
          </div>
        </div>
      )}

      {/* 3. Detailed Features Table */}
      <PlanFeaturesTable features={usageData.features} />
    </div>
  )
}

export default PlanUsageTab

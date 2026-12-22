import React, { useCallback, useState } from "react"
import { Link, useSearchParams } from "react-router-dom"
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  RefreshCw,
  ShieldCheck,
  X,
} from "lucide-react"
import { useLanguage } from "@/shared/context/LanguageContext"
import {
  useGetTeacherTrustAppealsQuery,
  useGetTeacherTrustHistoryQuery,
  useGetTeacherTrustSummaryQuery,
} from "@/store/api/teacherTrustApi"
import TrustScoreSummaryCard from "@/features/workspace/components/trust-score/TrustScoreSummaryCard"
import TrustScoreHistorySection from "@/features/workspace/components/trust-score/TrustScoreHistorySection"
import TrustAppealModal from "@/features/workspace/components/trust-score/TrustAppealModal"
import TrustAppealsSection from "@/features/workspace/components/trust-score/TrustAppealsSection"

const INITIAL_HISTORY_FILTERS = {
  fromDate: "",
  toDate: "",
  criteriaGroup: "",
  changeType: "",
  page: 1,
}

const TrustScorePage = () => {
  const [searchParams, setSearchParams] = useSearchParams()
  const { t, language } = useLanguage()
  const ts = t?.trustScore || {}
  const pageT = ts.page || {}
  const appealModalT = ts.appealModal || {}

  const highlightedHistoryId = searchParams.get("historyId")
  const highlightedAppealId = searchParams.get("appealId")
  const tabParam = searchParams.get("tab")
  const activeTab =
    tabParam === "appeals" || (!tabParam && Boolean(highlightedAppealId))
      ? "appeals"
      : "history"

  const [historyFilters, setHistoryFilters] = useState(INITIAL_HISTORY_FILTERS)
  const [appealsStatusFilter, setAppealsStatusFilter] = useState("all")
  const [appealsPage, setAppealsPage] = useState(1)
  const [appealTargetItem, setAppealTargetItem] = useState(null)
  const [showAppealSuccess, setShowAppealSuccess] = useState(false)

  const {
    data: summary,
    isLoading: isSummaryLoading,
    isError: isSummaryError,
    refetch: refetchSummary,
  } = useGetTeacherTrustSummaryQuery()

  const {
    data: historyData,
    isLoading: isHistoryLoading,
    isFetching: isHistoryFetching,
    isError: isHistoryError,
    refetch: refetchHistory,
  } = useGetTeacherTrustHistoryQuery({
    fromUtc: historyFilters.fromDate
      ? `${historyFilters.fromDate}T00:00:00Z`
      : undefined,
    toUtc: historyFilters.toDate
      ? `${historyFilters.toDate}T23:59:59Z`
      : undefined,
    criteriaGroup: historyFilters.criteriaGroup || undefined,
    changeType: historyFilters.changeType || undefined,
    page: historyFilters.page,
    pageSize: 20,
  })

  const {
    data: appealsData,
    isLoading: isAppealsLoading,
    isFetching: isAppealsFetching,
    isError: isAppealsError,
    refetch: refetchAppeals,
  } = useGetTeacherTrustAppealsQuery({
    status:
      appealsStatusFilter && appealsStatusFilter !== "all"
        ? appealsStatusFilter
        : undefined,
    page: appealsPage,
    pageSize: 20,
  })

  const handleTabChange = useCallback(
    (nextTab) => {
      setSearchParams(
        (prev) => {
          const next = new URLSearchParams(prev)
          next.set("tab", nextTab)
          if (nextTab !== "appeals") {
            next.delete("appealId")
          }
          return next
        },
        { replace: true },
      )
    },
    [setSearchParams],
  )

  const handleTabKeyDown = useCallback(
    (event) => {
      if (event.key === "ArrowRight" || event.key === "ArrowLeft") {
        event.preventDefault()
        handleTabChange(activeTab === "history" ? "appeals" : "history")
      }
    },
    [activeTab, handleTabChange],
  )

  const handleHistoryFilterChange = useCallback((keyOrPatch, value) => {
    setHistoryFilters((prev) => {
      const patch =
        typeof keyOrPatch === "string"
          ? { [keyOrPatch]: value }
          : keyOrPatch || {}
      return {
        ...prev,
        ...patch,
        page: patch.page ?? 1,
      }
    })
  }, [])

  const handleClearHistoryFilters = useCallback(() => {
    setHistoryFilters(INITIAL_HISTORY_FILTERS)
  }, [])

  const handleHistoryPageChange = useCallback((nextPage) => {
    setHistoryFilters((prev) => ({
      ...prev,
      page: nextPage,
    }))
  }, [])

  const handleAppealsStatusFilterChange = useCallback((nextStatus) => {
    setAppealsStatusFilter(nextStatus || "all")
    setAppealsPage(1)
  }, [])

  const handleAppealsPageChange = useCallback((nextPage) => {
    setAppealsPage(nextPage)
  }, [])

  const handleOpenAppeal = useCallback((item) => {
    setAppealTargetItem(item)
  }, [])

  const handleCloseAppealModal = useCallback(() => {
    setAppealTargetItem(null)
  }, [])

  const handleAppealSubmitted = useCallback(
    (result) => {
      setAppealTargetItem(null)
      setShowAppealSuccess(true)
      setSearchParams(
        (prev) => {
          const next = new URLSearchParams(prev)
          next.set("tab", "appeals")
          if (result?.id != null) {
            next.set("appealId", String(result.id))
          }
          return next
        },
        { replace: true },
      )
      refetchSummary()
      refetchHistory()
      refetchAppeals()
    },
    [refetchAppeals, refetchHistory, refetchSummary, setSearchParams],
  )

  const handleViewAppeal = useCallback(
    (appealId) => {
      setSearchParams(
        (prev) => {
          const next = new URLSearchParams(prev)
          next.set("tab", "appeals")
          if (appealId != null) {
            next.set("appealId", String(appealId))
          }
          return next
        },
        { replace: true },
      )
    },
    [setSearchParams],
  )

  const pendingAppealsCount = summary?.pendingAppealsCount ?? 0

  return (
    <div className="max-w-5xl mx-auto w-full flex flex-col gap-5 text-[#14171F] dark:text-white pb-10">
      {/* Page Header */}
      <header className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 flex-wrap">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 rounded-xl bg-[#FFEEF0] dark:bg-[#FFEEF0]/10 text-[#B00020] dark:text-[#FF6B6B] flex items-center justify-center shrink-0">
            <ShieldCheck size={22} aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <h1 className="text-xl sm:text-2xl font-bold text-[#12141A] dark:text-white tracking-tight leading-tight whitespace-nowrap">
              {pageT.title || "Trust Score"}
            </h1>
            {pageT.subtitle && (
              <p className="text-xs sm:text-sm text-[#6E788C] dark:text-gray-400 mt-0.5">
                {pageT.subtitle}
              </p>
            )}
          </div>
        </div>

        <Link
          to="/workspace/dashboard"
          className="inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2 rounded-xl border border-[#DEE0E5] dark:border-[#3F3F3F] bg-white dark:bg-[#1A1A1A] text-sm font-semibold text-[#14171F] dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-[#252525] transition-colors motion-reduce:transition-none whitespace-nowrap shrink-0 self-start sm:self-auto focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#990011] dark:focus-visible:ring-[#FF6B6B]"
        >
          <ArrowLeft size={16} aria-hidden="true" />
          <span>{pageT.backToDashboard || "Back to dashboard"}</span>
        </Link>
      </header>

      {/* Appeal submission success banner */}
      {showAppealSuccess && (
        <div
          role="status"
          aria-live="polite"
          className="flex items-start justify-between gap-3 rounded-2xl border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50 dark:bg-emerald-950/30 p-4 text-emerald-900 dark:text-emerald-200"
        >
          <div className="flex items-start gap-3 min-w-0">
            <CheckCircle2
              size={20}
              className="shrink-0 mt-0.5 text-emerald-600 dark:text-emerald-400"
              aria-hidden="true"
            />
            <div className="min-w-0">
              <p className="text-sm font-semibold">
                {appealModalT.successTitle || "Appeal submitted"}
              </p>
              {appealModalT.successDesc && (
                <p className="text-xs sm:text-sm text-emerald-800 dark:text-emerald-300 mt-0.5">
                  {appealModalT.successDesc}
                </p>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={() => setShowAppealSuccess(false)}
            aria-label={appealModalT.cancel || "Close"}
            className="min-h-[44px] min-w-[44px] -my-2 -mr-2 inline-flex items-center justify-center rounded-xl text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-emerald-900/40 transition-colors motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 shrink-0"
          >
            <X size={18} aria-hidden="true" />
          </button>
        </div>
      )}

      {/* Initial Loading Skeleton */}
      {isSummaryLoading && !summary ? (
        <div
          aria-busy="true"
          aria-label={pageT.loading || "Loading..."}
          className="flex flex-col gap-5"
        >
          <div className="bg-white dark:bg-[#1A1A1A] border border-gray-200 dark:border-[#2E2E2E] rounded-2xl p-5 sm:p-6 animate-pulse motion-reduce:animate-none">
            <div className="flex flex-col sm:flex-row gap-6 items-center sm:items-start">
              <div className="w-24 h-24 sm:w-28 sm:h-28 rounded-full bg-slate-200 dark:bg-[#2A2A2A] shrink-0" />
              <div className="flex-1 w-full space-y-3">
                <div className="h-5 w-44 rounded bg-slate-200 dark:bg-[#2A2A2A]" />
                <div className="h-4 w-64 rounded bg-slate-100 dark:bg-[#222222]" />
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
                  <div className="h-12 rounded-xl bg-slate-100 dark:bg-[#222222]" />
                  <div className="h-12 rounded-xl bg-slate-100 dark:bg-[#222222]" />
                  <div className="h-12 rounded-xl bg-slate-100 dark:bg-[#222222]" />
                </div>
              </div>
            </div>
          </div>

          <div className="bg-white dark:bg-[#1A1A1A] border border-gray-200 dark:border-[#2E2E2E] rounded-2xl p-5 animate-pulse motion-reduce:animate-none space-y-3">
            <div className="h-10 w-56 rounded-xl bg-slate-200 dark:bg-[#2A2A2A]" />
            <div className="h-14 rounded-xl bg-slate-100 dark:bg-[#222222]" />
            <div className="h-14 rounded-xl bg-slate-100 dark:bg-[#222222]" />
          </div>
        </div>
      ) : isSummaryError && !summary ? (
        <div
          role="alert"
          className="bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900/60 rounded-2xl p-6 flex flex-col items-start gap-3 text-red-800 dark:text-red-200"
        >
          <div className="flex items-start gap-3">
            <AlertCircle
              size={22}
              className="shrink-0 mt-0.5 text-red-600 dark:text-red-400"
              aria-hidden="true"
            />
            <div>
              <h2 className="text-base font-bold">
                {pageT.errorTitle || "Unable to load trust score"}
              </h2>
              {pageT.errorDesc && (
                <p className="text-sm text-red-700 dark:text-red-300 mt-1">
                  {pageT.errorDesc}
                </p>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={() => refetchSummary()}
            className="inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2 rounded-xl bg-[#990011] hover:bg-[#b20a1c] dark:bg-[#B20514] dark:hover:bg-[#990011] text-sm font-semibold text-white transition-colors motion-reduce:transition-none cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#990011]"
          >
            <RefreshCw size={16} aria-hidden="true" />
            <span>{pageT.retry || "Retry"}</span>
          </button>
        </div>
      ) : (
        <>
          <TrustScoreSummaryCard
            summary={summary}
            ts={ts}
            language={language}
          />

          {/* Tabs */}
          <div className="flex flex-col gap-4">
            <div
              role="tablist"
              aria-label={pageT.title || "Trust Score"}
              className="flex items-center gap-2 border-b border-[#DEE0E5] dark:border-[#2E2E2E] overflow-x-auto"
            >
              <button
                type="button"
                role="tab"
                id="trust-tab-history"
                aria-selected={activeTab === "history"}
                aria-controls="trust-panel-history"
                onClick={() => handleTabChange("history")}
                onKeyDown={handleTabKeyDown}
                className={`inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2.5 text-sm font-semibold border-b-2 whitespace-nowrap shrink-0 cursor-pointer transition-colors motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#990011] dark:focus-visible:ring-[#FF6B6B] ${
                  activeTab === "history"
                    ? "border-[#990011] text-[#990011] dark:border-[#FF6B6B] dark:text-[#FF6B6B]"
                    : "border-transparent text-[#6E788C] dark:text-gray-400 hover:text-[#14171F] dark:hover:text-white"
                }`}
              >
                <span>{pageT.tabs?.history || "History"}</span>
              </button>

              <button
                type="button"
                role="tab"
                id="trust-tab-appeals"
                aria-selected={activeTab === "appeals"}
                aria-controls="trust-panel-appeals"
                onClick={() => handleTabChange("appeals")}
                onKeyDown={handleTabKeyDown}
                className={`inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2.5 text-sm font-semibold border-b-2 whitespace-nowrap shrink-0 cursor-pointer transition-colors motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#990011] dark:focus-visible:ring-[#FF6B6B] ${
                  activeTab === "appeals"
                    ? "border-[#990011] text-[#990011] dark:border-[#FF6B6B] dark:text-[#FF6B6B]"
                    : "border-transparent text-[#6E788C] dark:text-gray-400 hover:text-[#14171F] dark:hover:text-white"
                }`}
              >
                <span>{pageT.tabs?.appeals || "Appeals"}</span>
                {pendingAppealsCount > 0 && (
                  <span className="inline-flex items-center justify-center min-w-[20px] h-5 px-1.5 rounded-full text-xs font-bold bg-[#990011] text-white dark:bg-[#FF6B6B] dark:text-[#14171F] tabular-nums">
                    {pendingAppealsCount}
                  </span>
                )}
              </button>
            </div>

            {activeTab === "history" ? (
              <div
                role="tabpanel"
                id="trust-panel-history"
                aria-labelledby="trust-tab-history"
                className="flex flex-col gap-3"
              >
                {isHistoryError && !historyData ? (
                  <div
                    role="alert"
                    className="bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900/60 rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 text-red-800 dark:text-red-200"
                  >
                    <div className="flex items-start gap-2.5">
                      <AlertCircle
                        size={18}
                        className="shrink-0 mt-0.5 text-red-600 dark:text-red-400"
                        aria-hidden="true"
                      />
                      <span className="text-sm font-medium">
                        {pageT.errorDesc || pageT.errorTitle}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => refetchHistory()}
                      className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-4 py-2 rounded-xl bg-[#990011] hover:bg-[#b20a1c] text-xs font-semibold text-white whitespace-nowrap shrink-0 self-start sm:self-auto cursor-pointer transition-colors motion-reduce:transition-none"
                    >
                      <RefreshCw size={14} aria-hidden="true" />
                      <span>{pageT.retry || "Retry"}</span>
                    </button>
                  </div>
                ) : (
                  <TrustScoreHistorySection
                    historyData={historyData}
                    isLoading={isHistoryLoading}
                    isFetching={isHistoryFetching}
                    filters={historyFilters}
                    onFilterChange={handleHistoryFilterChange}
                    onClearFilters={handleClearHistoryFilters}
                    onPageChange={handleHistoryPageChange}
                    onOpenAppeal={handleOpenAppeal}
                    onViewAppeal={handleViewAppeal}
                    highlightedHistoryId={highlightedHistoryId}
                    ts={ts}
                    language={language}
                  />
                )}
              </div>
            ) : (
              <div
                role="tabpanel"
                id="trust-panel-appeals"
                aria-labelledby="trust-tab-appeals"
                className="flex flex-col gap-3"
              >
                {isAppealsError && !appealsData ? (
                  <div
                    role="alert"
                    className="bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900/60 rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 text-red-800 dark:text-red-200"
                  >
                    <div className="flex items-start gap-2.5">
                      <AlertCircle
                        size={18}
                        className="shrink-0 mt-0.5 text-red-600 dark:text-red-400"
                        aria-hidden="true"
                      />
                      <span className="text-sm font-medium">
                        {pageT.errorDesc || pageT.errorTitle}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => refetchAppeals()}
                      className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-4 py-2 rounded-xl bg-[#990011] hover:bg-[#b20a1c] text-xs font-semibold text-white whitespace-nowrap shrink-0 self-start sm:self-auto cursor-pointer transition-colors motion-reduce:transition-none"
                    >
                      <RefreshCw size={14} aria-hidden="true" />
                      <span>{pageT.retry || "Retry"}</span>
                    </button>
                  </div>
                ) : (
                  <TrustAppealsSection
                    appealsData={appealsData}
                    isLoading={isAppealsLoading}
                    isFetching={isAppealsFetching}
                    statusFilter={appealsStatusFilter}
                    onStatusFilterChange={handleAppealsStatusFilterChange}
                    onPageChange={handleAppealsPageChange}
                    highlightedAppealId={highlightedAppealId}
                    ts={ts}
                    language={language}
                  />
                )}
              </div>
            )}
          </div>
        </>
      )}

      <TrustAppealModal
        open={Boolean(appealTargetItem)}
        historyItem={appealTargetItem}
        onClose={handleCloseAppealModal}
        onSubmitted={handleAppealSubmitted}
        ts={ts}
      />
    </div>
  )
}

export default TrustScorePage

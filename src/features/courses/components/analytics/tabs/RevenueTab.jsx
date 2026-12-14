import React from "react"
import { useNavigate } from "react-router-dom"
import { useLanguage } from "@/shared/context/LanguageContext"
import AnalyticsKpiGrid from "../AnalyticsKpiGrid"
import AnalyticsLineChart from "../AnalyticsLineChart"
import AnalyticsBarChart from "../AnalyticsBarChart"
import AnalyticsDataTable from "../AnalyticsDataTable"
import { money, numberVi, getLocalizedCompareNote } from "../../../data/analyticsData"
import {
  useGetAnalyticsRevenueOverviewQuery,
  useGetAnalyticsRevenueTrendQuery,
  useGetAnalyticsRevenueByClassQuery,
  useGetAnalyticsRevenueTopClassesQuery,
} from "@/store/api/coursesApi"

// Ticket 24D: `ReleaseAtUtc` is rendered in the active locale; the ledger stores UTC.
const HOLD_DATE_LOCALES = {
  vi: "vi-VN",
  en: "en-US",
  ja: "ja-JP",
  zh: "zh-CN",
}

const HOLD_STATUS_STYLES = {
  held: "bg-amber-50 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300",
  frozen: "bg-blue-50 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300",
  released: "bg-emerald-50 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300",
  reversed: "bg-rose-50 text-rose-700 dark:bg-rose-900/30 dark:text-rose-300",
}

const formatReleaseAt = (value, language) => {
  if (!value) return "—"
  const parsed = new Date(value)
  if (Number.isNaN(parsed.getTime())) return "—"
  return new Intl.DateTimeFormat(
    HOLD_DATE_LOCALES[language] || HOLD_DATE_LOCALES.vi,
    {
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    },
  ).format(parsed)
}

const HoldStatusPill = ({ status, labels = {} }) => {
  const key = String(status || "").toLowerCase()
  const label = labels[key] || status || "—"
  const tone =
    HOLD_STATUS_STYLES[key] ||
    "bg-gray-100 text-gray-700 dark:bg-[#2A2A2A] dark:text-gray-300"

  return (
    <span className={`inline-block whitespace-nowrap rounded px-1.5 py-0.5 text-[10px] font-semibold ${tone}`}>
      {label}
    </span>
  )
}

const RevenueTab = ({ group, queryParams = {} }) => {
  const navigate = useNavigate()
  const { t, language } = useLanguage()
  const analyticsT = t.courses?.analytics || {}
  const kpiT = analyticsT.kpis || {}
  const secT = analyticsT.sections || {}
  const colT = analyticsT.tableCols || {}
  const holdStatusT = analyticsT.holdsStatus || {}

  const activeParams = {
    groupBy: group ? group.charAt(0).toUpperCase() + group.slice(1) : "Month",
    ...queryParams,
  }

  // RTK Query API calls
  const { data: overviewData } = useGetAnalyticsRevenueOverviewQuery(activeParams)
  const { data: trendDataApi } = useGetAnalyticsRevenueTrendQuery(activeParams)
  const { data: revenueByClassData } = useGetAnalyticsRevenueByClassQuery(activeParams)
  const { data: topClassesData } = useGetAnalyticsRevenueTopClassesQuery(activeParams)

  // 3. Line Chart Data (Revenue Trend)
  const trendPoints = (trendDataApi?.trendData || [])
    .filter((point) => point?.label || point?.date)

  const chartLabels = trendPoints.map((p) => p.label || p.date)
  const seriesRevenue = trendPoints.map((p) => (p.totalRevenue != null ? p.totalRevenue / 1000000 : 0))

  // 1. Comparison & KPIs
  const hasComparison = Boolean(queryParams.compare && queryParams.compare !== "")
  const compareNote = getLocalizedCompareNote(group, queryParams.compare, language, t)

  const fmtGrowth = (growth) => {
    if (growth === null || growth === undefined || isNaN(growth)) return ""
    const sign = growth >= 0 ? "↑" : "↓"
    return `${sign} ${numberVi(Math.abs(growth), 1, language)}%`
  }

  const latestPoint = trendPoints.length > 0 ? trendPoints[trendPoints.length - 1] : null
  const prevPoint = trendPoints.length > 1 ? trendPoints[trendPoints.length - 2] : null

  const revenueGrowth = prevPoint && prevPoint.totalRevenue > 0
    ? ((latestPoint.totalRevenue - prevPoint.totalRevenue) / prevPoint.totalRevenue) * 100
    : null

  const netGrowth = prevPoint && prevPoint.netReceipt > 0
    ? ((latestPoint.netReceipt - prevPoint.netReceipt) / prevPoint.netReceipt) * 100
    : revenueGrowth

  const feeGrowth = prevPoint && prevPoint.platformFee > 0
    ? ((latestPoint.platformFee - prevPoint.platformFee) / prevPoint.platformFee) * 100
    : revenueGrowth

  const overview = overviewData || {}
  const kpis = [
    {
      label: kpiT.totalRevenue || "Tổng doanh thu",
      value: money(overview.totalRevenue ?? 0, language),
      delta: hasComparison && revenueGrowth != null ? fmtGrowth(revenueGrowth) : "",
      tone: "red",
      note: hasComparison && revenueGrowth != null ? compareNote : "",
    },
    {
      label: kpiT.netEarnings || "Thực nhận",
      value: money(overview.netReceipt ?? 0, language),
      delta: hasComparison && netGrowth != null ? fmtGrowth(netGrowth) : "",
      tone: "green",
      note: hasComparison && netGrowth != null ? compareNote : "",
    },
    {
      // Ticket 24D: canonical ledger does not settle at enrollment time —
      // `Held`/`Frozen` holds stay unreleased until `ReleaseAtUtc`.
      label: kpiT.pendingHolds,
      value: money(overview.heldAmountVnd ?? 0, language),
      delta: "",
      tone: "orange",
      note: (kpiT.pendingHoldsNote || "").replace(
        "{{amount}}",
        money(overview.releasedAmountVnd ?? 0, language),
      ),
    },
    {
      label: kpiT.platformFee || "Phí nền tảng",
      value: money(overview.platformFee ?? 0, language),
      delta: hasComparison && feeGrowth != null ? fmtGrowth(feeGrowth) : "",
      tone: "blue",
      note: hasComparison && feeGrowth != null ? compareNote : "",
    },
    {
      label: kpiT.topRevenueClass || "Lớp doanh thu cao nhất",
      value: overview.topClassByRevenue || "-",
      delta: "",
      tone: "orange",
      note: overview.topClassByRevenue ? kpiT.topRevenueClassNote || "" : "",
    },
    {
      label: kpiT.avgRevenuePerClass || "Doanh thu TB/lớp",
      value: money(overview.averageRevenuePerClass ?? 0, language),
      delta: hasComparison && revenueGrowth != null ? fmtGrowth(revenueGrowth) : "",
      tone: "purple",
      note: hasComparison && revenueGrowth != null ? compareNote : "",
    },
  ]

  // 2. Bar Chart Data (Top Classes)
  const topItems = topClassesData?.data || (Array.isArray(topClassesData) ? topClassesData : [])
  const barData = topItems.map((r) => ({
    classId: r.classId,
    label: r.className,
    value: r.grossRevenue ?? r.revenue ?? 0,
  }))

  // 4. Detail Table Data
  const tableItems = revenueByClassData?.data || (Array.isArray(revenueByClassData) ? revenueByClassData : [])
  const tableData = tableItems.map((r) => ({
    classId: r.classId,
    className: r.className,
    course: r.courseName || analyticsT.fallbackCourseName || "—",
    learners: r.studentCount,
    gross: money(r.grossRevenue || 0, language),
    grossRaw: r.grossRevenue || 0,
    fee: money(r.platformFee || 0, language),
    feeRaw: r.platformFee || 0,
    net: money(r.netReceipt || 0, language),
    netRaw: r.netReceipt || 0,
    held: money(r.heldAmountVnd || 0, language),
    heldRaw: r.heldAmountVnd || 0,
  }))

  // 5. Settlement Holds Schedule (canonical ledger)
  const holds = Array.isArray(overview.holds) ? overview.holds : []
  const holdData = holds.map((hold, index) => ({
    id: hold.settlementHoldId ?? index,
    className: hold.className || "—",
    net: money(hold.netAmountVnd || 0, language),
    netRaw: hold.netAmountVnd || 0,
    releaseAt: formatReleaseAt(hold.releaseAtUtc, language),
    releaseAtRaw: Date.parse(hold.releaseAtUtc || "") || 0,
    status: hold.status || "",
  }))

  const millionLabel = secT.millionVnd || "Triệu đồng"
  const millionShortLabel = secT.millionVndShort || "triệu đ"

  return (
    <div className="flex flex-col gap-4">
      {/* KPI Summary Row */}
      <AnalyticsKpiGrid items={kpis} cols={6} />

      {/* Charts Row */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
        {/* Top Class Revenue Bar Chart */}
        <div className="xl:col-span-5 bg-white dark:bg-[#1A1A1A] border border-[#DEE0E5] dark:border-[#3F3F3F] rounded-xl p-4 shadow-sm">
          <h2 className="text-base font-bold text-[#14171F] dark:text-white mb-3">{secT.topRevenueClasses || "Top lớp học theo doanh thu"}</h2>
          <AnalyticsBarChart rows={barData} formatter={(val) => money(val, language)} />
        </div>

        {/* Revenue Trend Line Chart */}
        <div className="xl:col-span-7 bg-white dark:bg-[#1A1A1A] border border-[#DEE0E5] dark:border-[#3F3F3F] rounded-xl p-4 shadow-sm">
          <h2 className="text-base font-bold text-[#14171F] dark:text-white mb-3">{secT.revenueTrend || "Xu hướng doanh thu"}</h2>
          <AnalyticsLineChart
            chartLabels={chartLabels}
            series={[{ name: kpiT.totalRevenue || "Doanh thu", values: seriesRevenue, color: "#E11D48" }]}
            yAxisLabel={millionLabel}
            valueFormatter={(val) => `${numberVi(val)} ${millionShortLabel}`}
            axisFormatter={(val) => `${numberVi(val)}tr`}
          />
        </div>
      </div>

      {/* Revenue Detail Table */}
      <div className="bg-white dark:bg-[#1A1A1A] border border-[#DEE0E5] dark:border-[#3F3F3F] rounded-xl p-4 shadow-sm">
        <h2 className="text-base font-bold text-[#14171F] dark:text-white mb-3">{secT.revenueDetail || "Chi tiết doanh thu theo lớp học"}</h2>
        <AnalyticsDataTable
          columns={[
            {
              key: "className",
              label: colT.class || "Lớp học",
              render: (val, row) => (
                <button
                  type="button"
                  onClick={() => {
                    if (row.classId) {
                      navigate(`/workspace/analytics/class/${encodeURIComponent(row.classId)}`)
                    }
                  }}
                  className="font-bold text-left text-gray-900 dark:text-white hover:text-[#990011] dark:hover:text-[#FF6B6B] transition-colors cursor-pointer hover:underline"
                >
                  {val}
                </button>
              ),
            },
            { key: "course", label: colT.course || "Khóa học" },
            { key: "learners", label: colT.totalStudents || "Học viên", align: "right" },
            { key: "gross", label: colT.grossRevenue || "Doanh thu", align: "right" },
            { key: "fee", label: colT.platformFee || "Phí nền tảng", align: "right" },
            { key: "net", label: colT.netEarnings || "Thực nhận", align: "right" },
            { key: "held", label: colT.held, align: "right" },
          ]}
          data={tableData}
          pageSize={6}
        />
      </div>

      {/* Settlement Holds Schedule */}
      <div className="bg-white dark:bg-[#1A1A1A] border border-[#DEE0E5] dark:border-[#3F3F3F] rounded-xl p-4 shadow-sm">
        <h2 className="text-base font-bold text-[#14171F] dark:text-white mb-3">{secT.settlementHolds}</h2>
        <AnalyticsDataTable
          columns={[
            { key: "className", label: colT.class || "Lớp học" },
            { key: "net", label: colT.netAmount, align: "right" },
            { key: "releaseAt", label: colT.releaseAt },
            {
              key: "status",
              label: colT.holdStatus,
              render: (value) => (
                <HoldStatusPill status={value} labels={holdStatusT} />
              ),
            },
          ]}
          data={holdData}
          pageSize={6}
          emptyMessage={secT.holdsEmpty}
        />
      </div>
    </div>
  )
}

export default RevenueTab

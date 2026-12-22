import React, { useCallback, useMemo } from "react"
import { useNavigate, useSearchParams } from "react-router-dom"
import { LayoutDashboard, ChevronRight, ShieldCheck } from "lucide-react"
import { useLanguage } from "@/shared/context/LanguageContext"
import Breadcrumb from "@/shared/components/ui/navigation/Breadcrumb"
import { triggerFileDownloadFromResult } from "@/shared/utils/fileDownload"

import DashboardFilterBar from "./analytics/DashboardFilterBar"
import { ALL_COURSES_VALUE, ALL_CLASSES_VALUE } from "./analytics/filterConstants"
import AnalyticsKpiCard from "./analytics/AnalyticsKpiCard"
import AnalyticsKpiGrid from "./analytics/AnalyticsKpiGrid"
import AnalyticsLineChart from "./analytics/AnalyticsLineChart"
import AnalyticsBarChart from "./analytics/AnalyticsBarChart"
import HotClassRanking from "./analytics/HotClassRanking"
import { money, numberVi, getLocalizedCompareNote } from "../data/analyticsData"
import {
  useGetDashboardQuery,
  useExportDashboardMutation,
  useGetAllCoursesQuery,
  useGetAllClassesQuery,
} from "@/store/api/coursesApi"

const KPI_DEFS = [
  { key: "totalStudents", tone: "red" },
  { key: "totalCourses", tone: "green" },
  { key: "totalClasses", tone: "orange" },
  { key: "totalRegistrations", tone: "purple" },
  { key: "totalRevenue", tone: "blue" },
  { key: "averageRating", tone: "orange" },
]

const defaultCustomRange = () => {
  const now = new Date()
  const from = new Date(now.getFullYear(), now.getMonth(), 1)
  const f = String(from.getMonth() + 1).padStart(2, "0")
  const t = String(now.getMonth() + 1).padStart(2, "0")
  return {
    from: `${from.getFullYear()}-${f}-01`,
    to: `${now.getFullYear()}-${t}-${String(now.getDate()).padStart(2, "0")}`,
  }
}

const SnapshotCard = ({ title, subtitle, onViewDetails, viewDetailsLabel, children }) => {
  return (
    <section className="bg-white dark:bg-[#1A1A1A] border border-[#DEE0E5] dark:border-[#3F3F3F] rounded-xl p-4 shadow-sm flex flex-col justify-between">
      <div className="flex items-start justify-between flex-wrap gap-2 mb-3">
        <div>
          <h2 className="text-base font-bold text-[#14171F] dark:text-white">{title}</h2>
          {subtitle && <p className="text-xs text-[#6E788C] dark:text-gray-400 font-normal mt-0.5">{subtitle}</p>}
        </div>
        {onViewDetails && (
          <button
            type="button"
            onClick={onViewDetails}
            className="inline-flex items-center gap-1 text-xs font-semibold text-[#B80514] dark:text-[#FF6B6B] hover:underline cursor-pointer"
          >
            {viewDetailsLabel || "Xem chi tiết"} →
          </button>
        )}
      </div>
      <div className="flex-1 flex flex-col justify-between">{children}</div>
    </section>
  )
}

const MiniStatBox = ({ label, value, delta = "", isDown = false }) => {
  return (
    <div className="bg-[#FBFBFC] dark:bg-[#222222] border border-[#DEE0E5] dark:border-[#3F3F3F] rounded-xl p-2.5 flex flex-col justify-center min-w-0">
      <span className="text-[#6E788C] dark:text-gray-400 text-[11px] font-normal truncate" title={label}>{label}</span>
      <strong className="text-sm sm:text-base font-bold text-[#14171F] dark:text-white my-0.5 truncate tabular-nums" title={value}>{value}</strong>
      {delta && (
        <span
          className={`text-[10px] sm:text-[11px] font-semibold truncate ${
            isDown ? "text-[#BF1F1F] dark:text-[#FF6B6B]" : "text-[#0D9E3D] dark:text-[#4ADE80]"
          }`}
          title={delta}
        >
          {delta}
        </span>
      )}
    </div>
  )
}

const periodTypeMap = {
  today: "Today",
  week: "ThisWeek",
  month: "ThisMonth",
  quarter: "ThisQuarter",
  year: "ThisYear",
  custom: "Custom",
  all: "AllTime",
}
const compareTypeMap = { prev: "PreviousPeriod", year: "SamePeriodLastYear", none: "None" }

const WorkspaceDashboardPage = () => {
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const { t, language } = useLanguage()
  const dashT = t.courses?.dashboard || {}
  const kpiT = t.courses?.analytics?.kpis || {}
  const metricsT = dashT.metrics || {}
  const secT = dashT.sections || {}
  const viewDetailsLabel = dashT.viewDetails || "Xem chi tiết"
  const na = dashT.na || "N/A"

  const defaults = defaultCustomRange()
  const preset = searchParams.get("p") || "month"
  const fromDate = searchParams.get("from") || defaults.from
  const toDate = searchParams.get("to") || defaults.to
  const compare = searchParams.get("c") || "prev"
  const course = searchParams.get("course") || ALL_COURSES_VALUE
  const className = searchParams.get("class") || ALL_CLASSES_VALUE

  const updateParams = useCallback(
    (patch) => {
      setSearchParams(
        (prev) => {
          const next = new URLSearchParams(prev)
          Object.entries(patch).forEach(([key, val]) => {
            if (val === undefined || val === null || val === "") next.delete(key)
            else next.set(key, val)
          })
          return next
        },
        { replace: true },
      )
    },
    [setSearchParams],
  )

  const { data: coursesResponse } = useGetAllCoursesQuery({ page: 1, pageSize: 100, fetchAll: true })
  const { data: classesResponse } = useGetAllClassesQuery({ page: 1, pageSize: 100, fetchAll: true })
  const courses = coursesResponse?.data || []
  const classes = classesResponse?.data || []

  const selectedCourse = courses.find((item) => String(item.id) === String(course))
  const selectedClass = classes.find((item) => String(item.id) === String(className))

  const dashboardParams = useMemo(
    () => ({
      periodType: periodTypeMap[preset] || "ThisMonth",
      fromDate: preset === "custom" ? fromDate : undefined,
      toDate: preset === "custom" ? toDate : undefined,
      compareType: compareTypeMap[compare] || "None",
      courseId: selectedCourse ? parseInt(selectedCourse.id, 10) : undefined,
      classId: selectedClass ? parseInt(selectedClass.id, 10) : undefined,
    }),
    [preset, fromDate, toDate, compare, selectedCourse, selectedClass],
  )

  const {
    data,
    isLoading,
    isFetching,
    isError,
    refetch,
  } = useGetDashboardQuery(dashboardParams)
  const isInitialLoading = isLoading || (isFetching && data === undefined)
  const dashboard = data || {}

  const [exportDashboard, { isLoading: isExporting }] = useExportDashboardMutation()

  const handleExport = async () => {
    try {
      const result = await exportDashboard(dashboardParams).unwrap()
      if (result) {
        triggerFileDownloadFromResult(result, "catspeak-dashboard-report.csv")
      }
    } catch (err) {
      console.warn("Dashboard export failed:", err)
    }
  }

  const handleViewDetails = (tabKey) => {
    const params = new URLSearchParams()
    params.set("tab", tabKey)
    params.set("p", preset)
    const filter = dashboard?.filter
    if (filter) {
      if (filter.startDate) params.set("startDate", filter.startDate)
      if (filter.endDate) params.set("endDate", filter.endDate)
      if (filter.compareStartDate) params.set("compareStartDate", filter.compareStartDate)
      if (filter.compareEndDate) params.set("compareEndDate", filter.compareEndDate)
    }
    if (course !== ALL_COURSES_VALUE) params.set("courseId", course)
    if (className !== ALL_CLASSES_VALUE) params.set("classId", className)
    navigate(`/workspace/analytics?${params.toString()}`)
  }

  const fmtGrowth = (growth) => {
    if (growth === null || growth === undefined) return ""
    const sign = growth >= 0 ? "↑" : "↓"
    return `${sign} ${numberVi(Math.abs(growth), 1, language)}%`
  }

  const kpiTone = (key) => KPI_DEFS.find((d) => d.key === key)?.tone || "red"

  const formatKpi = (kpi) => {
    if (kpi.value === null || kpi.value === undefined) return na
    if (kpi.key === "totalRevenue") return money(kpi.value, language)
    if (kpi.key === "averageRating") return `${numberVi(kpi.value, 1, language)}/5`
    return numberVi(kpi.value, 0, language)
  }

  const kpiLabel = (key) => {
    const labelMap = {
      totalStudents: kpiT.totalStudents || "Tổng học viên",
      totalCourses: kpiT.totalCourses || "Tổng khóa học",
      totalClasses: kpiT.totalClasses || "Tổng lớp học",
      totalRegistrations: metricsT.totalRegistrations || "Tổng lượt đăng ký",
      totalRevenue: kpiT.totalRevenue || "Tổng doanh thu",
      averageRating: kpiT.avgRating || "Đánh giá trung bình",
    }
    return labelMap[key]
  }

  const currentCompareNote = getLocalizedCompareNote(preset, compare, language, t)

  const kpiItems = (dashboard?.kpis || [])
    .filter((kpi) => KPI_DEFS.some((d) => d.key === kpi.key))
    .map((kpi) => {
      const hasGrowth = compare !== "none" && kpi.growth !== null && kpi.growth !== undefined
      return {
        key: kpi.key,
        label: kpiLabel(kpi.key),
        value: formatKpi(kpi),
        delta: hasGrowth ? fmtGrowth(kpi.growth) : "",
        tone: kpiTone(kpi.key),
        note: hasGrowth ? currentCompareNote : "",
      }
    })

  // ── Students snapshot ──
  const students = dashboard?.students || {}
  const studentTrendPoints = students.trendData || []
  const studentsKpi = kpiItems.find((k) => k.key === "totalStudents")
  const studentGrowthVal = compare !== "none"
    ? (students.metrics?.growthRate != null ? fmtGrowth(students.metrics.growthRate) : (studentsKpi?.delta || ""))
    : ""
  const studentRetVal = compare !== "none"
    ? (students.metrics?.retentionGrowth != null ? fmtGrowth(students.metrics.retentionGrowth) : "")
    : ""

  // ── Revenue snapshot ──
  const revenue = dashboard?.revenue || {}
  const revenueTrendPoints = revenue.trendData || []
  const revenueKpi = kpiItems.find((k) => k.key === "totalRevenue")
  const revenueGrowthVal = compare !== "none"
    ? (revenue.metrics?.growthRate != null ? fmtGrowth(revenue.metrics.growthRate) : (revenueKpi?.delta || ""))
    : ""
  const netReceipt = revenue.metrics?.netReceipt ?? (revenue.metrics?.totalRevenue ? revenue.metrics.totalRevenue * 0.95 : 0)
  const platformFee = revenue.metrics?.platformFee ?? (revenue.metrics?.totalRevenue ? revenue.metrics.totalRevenue * 0.05 : 0)

  // ── Performance snapshot ──
  const performance = dashboard?.performance || {}

  // ── Course & Class snapshot ──
  const courseClass = dashboard?.courseClass || {}
  const fillRateRows = (courseClass.topClassesByFillRate || []).slice(0, 3).map((r) => ({
    classId: r.classId,
    className: r.className,
    course: r.courseName || "Khóa học",
    learners: r.students ?? 0,
    fill: r.fillRate ?? 0,
    newRegistrations: r.newRegistrations ?? 0,
  }))

  // ── Quality snapshot ──
  const quality = dashboard?.quality || {}

  const studentChartLabels = studentTrendPoints.map((p) => p.label || p.date)
  const revenueChartLabels = revenueTrendPoints.map((p) => p.label || p.date)

  return (
    <div className="flex flex-col gap-5 text-[#14171F] dark:text-white min-h-full pb-10">
      {/* Breadcrumb Header */}
      <Breadcrumb
        items={[
          { label: t.nav?.home || "Trang chủ", onClick: () => navigate("/workspace") },
          { label: dashT.title || "Dashboard" },
        ]}
      />

      {/* Page Title & Icon */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#FFEEF0] dark:bg-[#FFEEF0]/10 text-[#B00020] dark:text-[#FF6B6B] flex items-center justify-center flex-shrink-0">
            <LayoutDashboard size={24} />
          </div>
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold text-[#12141A] dark:text-white tracking-tight leading-none">
              {dashT.title || "Dashboard"}
            </h1>
            <p className="text-xs text-[#6E788C] dark:text-gray-400 font-normal mt-1">
              {dashT.subtitle || "Tổng quan tình hình giảng dạy và hoạt động lớp học"}
            </p>
          </div>
        </div>
      </div>

      {/* Global Filter Bar */}
      <DashboardFilterBar
        preset={preset}
        setPreset={(v) => updateParams({ p: v })}
        fromDate={fromDate}
        setFromDate={(v) => updateParams({ from: v })}
        toDate={toDate}
        setToDate={(v) => updateParams({ to: v })}
        compare={compare}
        setCompare={(v) => updateParams({ c: v })}
        course={course}
        setCourse={(v) => updateParams({ course: v })}
        className={className}
        setClassName={(v) => updateParams({ class: v })}
        updateFilters={updateParams}
        courses={courses}
        classes={classes}
        onExport={handleExport}
        isExporting={isExporting}
        resolvedFilter={dashboard?.filter}
      />

      {isInitialLoading ? (
        <div
          aria-busy="true"
          aria-label={dashT.loading || "Đang tải bảng điều khiển..."}
          className="flex flex-col gap-5"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-6 gap-3 mb-4">
            {KPI_DEFS.map((def) => (
              <div
                key={def.key}
                className="bg-white dark:bg-[#1A1A1A] border border-[#DEE0E5] dark:border-[#3F3F3F] rounded-xl p-4 shadow-sm animate-pulse flex flex-col gap-2.5"
              >
                <div className="h-3 w-20 rounded bg-slate-200 dark:bg-[#2A2A2A]" />
                <div className="h-6 w-24 rounded bg-slate-200 dark:bg-[#2A2A2A]" />
                <div className="h-3 w-16 rounded bg-slate-100 dark:bg-[#222222]" />
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
            {[0, 1].map((idx) => (
              <div
                key={idx}
                className="bg-white dark:bg-[#1A1A1A] border border-[#DEE0E5] dark:border-[#3F3F3F] rounded-xl p-4 shadow-sm animate-pulse flex flex-col gap-4"
              >
                <div className="space-y-1.5">
                  <div className="h-4 w-32 rounded bg-slate-200 dark:bg-[#2A2A2A]" />
                  <div className="h-3 w-48 rounded bg-slate-100 dark:bg-[#222222]" />
                </div>
                <div className="flex flex-col sm:flex-row gap-4 items-center">
                  <div className="h-[220px] flex-1 w-full rounded-xl bg-slate-100 dark:bg-[#222222]" />
                  <div className="w-full sm:w-48 lg:w-56 flex flex-col gap-2.5">
                    {[0, 1, 2].map((box) => (
                      <div
                        key={box}
                        className="h-16 rounded-xl bg-slate-100 dark:bg-[#222222]"
                      />
                    ))}
                  </div>
                </div>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {[0, 1, 2].map((idx) => (
              <div
                key={idx}
                className="bg-white dark:bg-[#1A1A1A] border border-[#DEE0E5] dark:border-[#3F3F3F] rounded-xl p-4 shadow-sm animate-pulse flex flex-col gap-3"
              >
                <div className="space-y-1.5">
                  <div className="h-4 w-36 rounded bg-slate-200 dark:bg-[#2A2A2A]" />
                  <div className="h-3 w-44 rounded bg-slate-100 dark:bg-[#222222]" />
                </div>
                <div className="space-y-2.5">
                  <div className="h-12 rounded-xl bg-slate-100 dark:bg-[#222222]" />
                  <div className="h-12 rounded-xl bg-slate-100 dark:bg-[#222222]" />
                  <div className="h-12 rounded-xl bg-slate-100 dark:bg-[#222222]" />
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : isError && !data ? (
        <div
          role="alert"
          className="bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900/60 text-red-700 dark:text-red-300 p-5 rounded-xl text-sm font-semibold flex flex-col items-start gap-3"
        >
          <span>
            {dashT.loadError ||
              "Không thể tải dữ liệu bảng điều khiển. Vui lòng thử lại."}
          </span>
          <button
            type="button"
            onClick={() => refetch()}
            className="rounded-xl bg-[#990011] hover:bg-[#b20a1c] dark:bg-[#B20514] dark:hover:bg-[#990011] px-4 py-2 text-xs font-bold text-white transition-colors cursor-pointer"
          >
            {dashT.retry || "Thử lại"}
          </button>
        </div>
      ) : (
        <>
          {isError && (
            <div
              role="alert"
              className="bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900/60 text-red-700 dark:text-red-300 p-4 rounded-xl text-sm font-semibold flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3"
            >
              <span>
                {dashT.loadError ||
                  "Không thể tải dữ liệu bảng điều khiển. Vui lòng thử lại."}
              </span>
              <button
                type="button"
                onClick={() => refetch()}
                className="rounded-xl bg-[#990011] hover:bg-[#b20a1c] dark:bg-[#B20514] dark:hover:bg-[#990011] px-4 py-2 text-xs font-bold text-white transition-colors cursor-pointer self-start sm:self-auto"
              >
                {dashT.retry || "Thử lại"}
              </button>
            </div>
          )}
          {/* 6 Top KPI Cards */}
          <AnalyticsKpiGrid items={kpiItems} cols={6} />

          {/* Middle Row: 2 Big Cards (Học viên & Doanh thu) */}
          <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
            {/* Học viên snapshot */}
            <SnapshotCard
              title={secT.students || "Học viên"}
              subtitle={secT.studentsSubtitle || "Tình hình học viên trong kỳ đang chọn"}
              onViewDetails={() => handleViewDetails("students")}
              viewDetailsLabel={viewDetailsLabel}
            >
              <div className="flex flex-col sm:flex-row gap-4 items-center w-full min-w-0">
                <div className="flex-1 min-w-0 w-full">
                  <AnalyticsLineChart
                    chartLabels={studentChartLabels}
                    series={[
                      {
                        name: kpiT.totalStudents || "Tổng học viên",
                        values: studentTrendPoints.map((p) => p.totalStudents ?? 0),
                        color: "#E11D48",
                      },
                      {
                        name: kpiT.newStudents || "Học viên mới",
                        values: studentTrendPoints.map((p) => p.newStudents ?? 0),
                        color: "#F97316",
                      },
                    ]}
                    valueFormatter={(val) => numberVi(val, 0, language)}
                    axisFormatter={(val) => numberVi(Math.round(val), 0, language)}
                  />
                </div>
                <div className="w-full sm:w-48 lg:w-56 flex flex-col gap-2.5 flex-shrink-0">
                  <MiniStatBox
                    label={kpiT.newStudents || "Học viên mới"}
                    value={numberVi(students.metrics?.newStudents ?? 0, 0, language)}
                    delta={studentGrowthVal ? `${studentGrowthVal} ${currentCompareNote}` : ""}
                  />
                  <MiniStatBox
                    label={kpiT.returningStudents || "Học viên quay lại"}
                    value={numberVi(students.metrics?.returningStudents ?? 0, 0, language)}
                    delta={studentRetVal ? `${studentRetVal} ${currentCompareNote}` : ""}
                  />
                  <MiniStatBox
                    label={kpiT.retentionRate || "Tỷ lệ duy trì"}
                    value={
                      students.metrics?.retentionRate != null
                        ? `${numberVi(students.metrics.retentionRate, 1, language)}%`
                        : na
                    }
                    delta={studentRetVal ? `${studentRetVal} ${currentCompareNote}` : ""}
                  />
                </div>
              </div>
            </SnapshotCard>

            {/* Doanh thu snapshot */}
            <SnapshotCard
              title={secT.revenue || "Doanh thu"}
              subtitle={secT.revenueSubtitle || "Doanh thu phát sinh trực tiếp ở cấp lớp học"}
              onViewDetails={() => handleViewDetails("revenue")}
              viewDetailsLabel={viewDetailsLabel}
            >
              <div className="flex flex-col sm:flex-row gap-4 items-center w-full min-w-0">
                <div className="flex-1 min-w-0 w-full">
                  <AnalyticsLineChart
                    chartLabels={revenueChartLabels}
                    series={[
                      {
                        name: kpiT.totalRevenue || "Doanh thu",
                        values: revenueTrendPoints.map((p) => p.totalRevenue ?? 0),
                        color: "#E11D48",
                      },
                    ]}
                    valueFormatter={(val) => money(val, language)}
                    axisFormatter={(val) => money(Math.round(val), language)}
                  />
                </div>
                <div className="w-full sm:w-48 lg:w-56 flex flex-col gap-2.5 flex-shrink-0">
                  <MiniStatBox
                    label={kpiT.totalRevenue || "Tổng doanh thu"}
                    value={money(revenue.metrics?.totalRevenue ?? 0, language)}
                    delta={revenueGrowthVal ? `${revenueGrowthVal} ${currentCompareNote}` : ""}
                  />
                  <MiniStatBox
                    label={kpiT.platformFee || "Phí nền tảng"}
                    value={money(platformFee, language)}
                    delta={compare !== "none" ? (metricsT.platformFeeRate || "5% phí sàn") : ""}
                  />
                  <MiniStatBox
                    label={kpiT.netEarnings || "Thực nhận"}
                    value={money(netReceipt, language)}
                    delta={revenueGrowthVal ? `${revenueGrowthVal} ${currentCompareNote}` : ""}
                  />
                </div>
              </div>
            </SnapshotCard>
          </div>

          {/* Bottom Row: 3 Cards (Hiệu suất giảng dạy, Khóa học & Lớp học, Chất lượng giảng dạy) */}
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {/* Hiệu suất giảng dạy snapshot */}
            <SnapshotCard
              title={secT.performance || "Hiệu suất giảng dạy"}
              subtitle={secT.performanceSubtitle || "Snapshot vận hành trong kỳ"}
            >
              <div className="flex flex-col gap-2.5 py-1">
                <div className="flex items-center justify-between p-2.5 rounded-xl bg-[#FBFBFC] dark:bg-[#222222] border border-[#DEE0E5] dark:border-[#3F3F3F]">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="w-8 h-8 rounded-full bg-[#E8FAED] dark:bg-[#E8FAED]/10 text-[#0D9E3D] dark:text-[#4ADE80] flex items-center justify-center font-bold text-xs flex-shrink-0">
                      ⏱
                    </span>
                    <span className="text-xs text-[#6E788C] dark:text-gray-400 font-normal truncate">
                      {metricsT.teachingHours || "Tổng giờ giảng dạy"}
                    </span>
                  </div>
                  <strong className="text-sm font-bold text-[#14171F] dark:text-white flex-shrink-0 ml-2">
                    {numberVi(performance.totalTeachingHours ?? 0, 1, language)} {metricsT.hours || "giờ"}
                  </strong>
                </div>

                <div className="flex items-center justify-between p-2.5 rounded-xl bg-[#FBFBFC] dark:bg-[#222222] border border-[#DEE0E5] dark:border-[#3F3F3F]">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="w-8 h-8 rounded-full bg-[#F0E5FF] dark:bg-[#F0E5FF]/10 text-[#7C3AED] dark:text-[#C084FC] flex items-center justify-center font-bold text-xs flex-shrink-0">
                      ✓
                    </span>
                    <span className="text-xs text-[#6E788C] dark:text-gray-400 font-normal truncate">
                      {metricsT.completedSessions || "Buổi đã hoàn thành"}
                    </span>
                  </div>
                  <strong className="text-sm font-bold text-[#14171F] dark:text-white flex-shrink-0 ml-2">
                    {numberVi(performance.completedSessions ?? 0, 0, language)} {metricsT.sessions || "buổi"}
                  </strong>
                </div>

                <div className="flex items-center justify-between p-2.5 rounded-xl bg-[#FBFBFC] dark:bg-[#222222] border border-[#DEE0E5] dark:border-[#3F3F3F]">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="w-8 h-8 rounded-full bg-[#E5F0FF] dark:bg-[#E5F0FF]/10 text-[#2563EB] dark:text-[#60A5FA] flex items-center justify-center font-bold text-xs flex-shrink-0">
                      ⏳
                    </span>
                    <span className="text-xs text-[#6E788C] dark:text-gray-400 font-normal truncate">
                      {metricsT.avgSessionDuration || "Thời lượng TB/buổi"}
                    </span>
                  </div>
                  <strong className="text-sm font-bold text-[#14171F] dark:text-white flex-shrink-0 ml-2">
                    {performance.averageDurationMinutes != null
                      ? `${numberVi(performance.averageDurationMinutes, 0, language)} ${metricsT.minutes || "phút"}`
                      : na}
                  </strong>
                </div>
              </div>
            </SnapshotCard>

            {/* Khóa học & Lớp học snapshot */}
            <SnapshotCard
              title={secT.courseClass || "Khóa học & Lớp học"}
              subtitle={secT.courseClassSubtitle || "Hiệu quả vận hành và mức độ lấp đầy"}
              onViewDetails={() => handleViewDetails("courses")}
              viewDetailsLabel={viewDetailsLabel}
            >
              <div className="flex flex-col gap-3">
                {/* 3 mini stats in 1 row */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <div className="bg-[#FBFBFC] dark:bg-[#222222] border border-[#DEE0E5] dark:border-[#3F3F3F] rounded-xl px-3 py-2.5 sm:block sm:p-2 sm:text-center flex items-center justify-between gap-2 min-w-0">
                    <span className="text-[10px] sm:text-[11px] text-[#6E788C] dark:text-gray-400 font-normal block truncate" title={kpiT.activeClasses || "Lớp đang mở"}>
                      {kpiT.activeClasses || "Lớp đang mở"}
                    </span>
                    <strong className="text-sm sm:text-base font-bold text-[#14171F] dark:text-white block truncate">
                      {numberVi(courseClass.metrics?.openClasses ?? 0, 0, language)}
                    </strong>
                  </div>
                  <div className="bg-[#FBFBFC] dark:bg-[#222222] border border-[#DEE0E5] dark:border-[#3F3F3F] rounded-xl px-3 py-2.5 sm:block sm:p-2 sm:text-center flex items-center justify-between gap-2 min-w-0">
                    <span className="text-[10px] sm:text-[11px] text-[#6E788C] dark:text-gray-400 font-normal block truncate" title={kpiT.avgFillRate || "Lấp đầy TB"}>
                      {kpiT.avgFillRate || "Lấp đầy TB"}
                    </span>
                    <strong className="text-sm sm:text-base font-bold text-[#14171F] dark:text-white block truncate">
                      {courseClass.metrics?.averageFillRate != null
                        ? `${Math.round(courseClass.metrics.averageFillRate)}%`
                        : na}
                    </strong>
                  </div>
                  <div className="bg-[#FBFBFC] dark:bg-[#222222] border border-[#DEE0E5] dark:border-[#3F3F3F] rounded-xl px-3 py-2.5 sm:block sm:p-2 sm:text-center flex items-center justify-between gap-2 min-w-0">
                    <span className="text-[10px] sm:text-[11px] text-[#6E788C] dark:text-gray-400 font-normal block truncate" title={kpiT.avgCompletionRate || "Hoàn thành TB"}>
                      {kpiT.avgCompletionRate || "Hoàn thành TB"}
                    </span>
                    <strong className="text-sm sm:text-base font-bold text-[#14171F] dark:text-white block truncate">
                      {courseClass.metrics?.averageCompletionRate != null
                        ? `${Math.round(courseClass.metrics.averageCompletionRate)}%`
                        : na}
                    </strong>
                  </div>
                </div>

                {/* Top fill rate bars */}
                <div className="mt-1">
                  <span className="text-xs font-semibold text-[#14171F] dark:text-white block mb-2">
                    {secT.topFillRate || "Top lớp theo tỷ lệ lấp đầy"}
                  </span>
                  {fillRateRows.length > 0 ? (
                    <div className="flex flex-col gap-2">
                      {fillRateRows.map((r, idx) => {
                        const fillVal = Math.min(Math.max(Math.round(r.fill ?? 0), 0), 100)
                        return (
                          <div key={r.classId ?? idx} className="flex items-center justify-between text-xs gap-2 min-w-0">
                            <span className="font-semibold text-[#B25905] dark:text-[#F59E0B] w-4 flex-shrink-0 text-center">{idx + 1}</span>
                            <span className="text-[#14171F] dark:text-gray-200 font-medium truncate flex-1 min-w-0" title={r.className}>{r.className}</span>
                            <div className="w-16 sm:w-20 h-2 rounded-full bg-[#EDEDF0] dark:bg-[#2A2A2A] overflow-hidden flex-shrink-0">
                              <div
                                className="h-full bg-[#E51A33] dark:bg-[#FF6B6B] rounded-full"
                                style={{ width: `${fillVal}%` }}
                              />
                            </div>
                            <span className="font-semibold text-[#14171F] dark:text-white w-9 text-right flex-shrink-0 tabular-nums">{fillVal}%</span>
                          </div>
                        )
                      })}
                    </div>
                  ) : (
                    <p className="text-xs text-[#6E788C] dark:text-gray-400 py-4 text-center rounded-xl border border-dashed border-[#DEE0E5] dark:border-[#3F3F3F]">
                      {dashT.emptyTopFillRate || "Chưa có dữ liệu lớp học trong kỳ này."}
                    </p>
                  )}
                </div>
              </div>
            </SnapshotCard>

            {/* Chất lượng giảng dạy snapshot */}
            <SnapshotCard
              title={secT.quality || "Chất lượng giảng dạy"}
              subtitle={secT.qualitySubtitle || "Chất lượng sau học và sức hút trước học"}
              onViewDetails={() => handleViewDetails("quality")}
              viewDetailsLabel={viewDetailsLabel}
            >
              <div className="grid grid-cols-2 gap-2">
                <MiniStatBox
                  label={kpiT.avgRating || "Đánh giá TB"}
                  value={
                    quality.metrics?.averageRating != null
                      ? `${numberVi(quality.metrics.averageRating, 1, language)}/5`
                      : na
                  }
                  delta={compare !== "none" && quality.metrics?.ratingGrowth != null ? `${fmtGrowth(quality.metrics.ratingGrowth)} ${currentCompareNote}` : ""}
                />
                <MiniStatBox
                  label={kpiT.reEnrollmentRate || "Tỷ lệ ĐK lại"}
                  value={
                    quality.metrics?.reenrollmentRate != null
                      ? `${numberVi(quality.metrics.reenrollmentRate, 1, language)}%`
                      : na
                  }
                  delta={compare !== "none" && quality.metrics?.reenrollmentGrowth != null ? `${fmtGrowth(quality.metrics.reenrollmentGrowth)} ${currentCompareNote}` : ""}
                />
                <MiniStatBox
                  label={kpiT.conversionRate || "Chuyển đổi ĐK"}
                  value={
                    quality.metrics?.conversionRate != null
                      ? `${numberVi(quality.metrics.conversionRate, 1, language)}%`
                      : na
                  }
                  delta={compare !== "none" && quality.metrics?.conversionGrowth != null ? `${fmtGrowth(quality.metrics.conversionGrowth)} ${currentCompareNote}` : ""}
                />
                <MiniStatBox
                  label={kpiT.cancellationRate || "Tỷ lệ hủy"}
                  value={
                    quality.metrics?.cancellationRate != null
                      ? `${numberVi(quality.metrics.cancellationRate, 1, language)}%`
                      : na
                  }
                  delta={compare !== "none" && quality.metrics?.cancellationGrowth != null ? `${fmtGrowth(quality.metrics.cancellationGrowth)} ${currentCompareNote}` : ""}
                  isDown={Boolean(quality.metrics?.cancellationGrowth && quality.metrics.cancellationGrowth < 0)}
                />
              </div>
              <div className="mt-3 pt-3 border-t border-[#DEE0E5] dark:border-[#3F3F3F]">
                <button
                  type="button"
                  onClick={() => navigate("/workspace/trust-score")}
                  className="min-h-[44px] w-full inline-flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-[#FBFBFC] dark:bg-[#222222] border border-[#DEE0E5] dark:border-[#3F3F3F] text-xs font-semibold text-[#B80514] dark:text-[#FF6B6B] hover:bg-[#FFF5F6] dark:hover:bg-[#2A2022] transition-colors motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#990011] dark:focus-visible:ring-[#FF6B6B]"
                >
                  <span className="inline-flex items-center gap-1.5 min-w-0 truncate">
                    <ShieldCheck size={15} className="shrink-0" aria-hidden="true" />
                    <span className="truncate">{t.nav?.trustScore || "Điểm uy tín"}</span>
                  </span>
                  <span className="inline-flex items-center gap-1 shrink-0">
                    <span>{t.profile?.trustScore?.viewDetails || viewDetailsLabel}</span>
                    <ChevronRight size={14} aria-hidden="true" />
                  </span>
                </button>
              </div>
            </SnapshotCard>
          </div>
        </>
      )}
    </div>
  )
}

export default WorkspaceDashboardPage

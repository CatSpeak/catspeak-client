import React from "react"
import { Download } from "lucide-react"
import { useLanguage } from "@/shared/context/LanguageContext"
import DatePicker from "@/shared/components/ui/inputs/DatePicker"

import {
  ALL_COURSES_VALUE,
  ALL_CLASSES_VALUE,
  UNASSIGNED_VALUE,
  PRESET_OPTIONS,
  getPresetDateRange,
  getCompareOptionsForPreset,
  formatDateStr,
} from "./filterConstants"

const selectClass =
  "h-10 border border-[#D6D9E0] dark:border-[#3F3F3F] rounded-lg px-3 text-sm text-[#14171F] dark:text-gray-200 bg-white dark:bg-[#1A1A1A] [color-scheme:light] dark:[color-scheme:dark] disabled:bg-gray-100 dark:disabled:bg-[#141414] disabled:text-gray-400 dark:disabled:text-gray-500 disabled:cursor-not-allowed hover:border-[#B20514] focus:outline-none focus:ring-1 focus:ring-[#B20514] transition-all cursor-pointer font-normal"

const DashboardFilterBar = ({
  preset,
  setPreset,
  fromDate,
  setFromDate,
  toDate,
  setToDate,
  compare,
  setCompare,
  course,
  setCourse,
  className,
  setClassName,
  updateFilters,
  courses = [],
  classes = [],
  onExport,
  isExporting = false,
  resolvedFilter = null,
}) => {
  const { t, language } = useLanguage()
  const dashT = t.courses?.dashboard || {}
  const filterT = dashT.filters || {}
  const analyticsFilterT = t.courses?.analytics?.filters || {}

  const toDateString = (date) => {
    if (!date) return ""
    if (typeof date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(date)) return date
    const d = date instanceof Date ? date : new Date(date)
    if (isNaN(d.getTime())) return ""
    const m = String(d.getMonth() + 1).padStart(2, "0")
    const day = String(d.getDate()).padStart(2, "0")
    return `${d.getFullYear()}-${m}-${day}`
  }

  const handlePresetChange = (e) => {
    const nextPreset = e.target.value
    if (updateFilters) {
      const patch = { p: nextPreset }
      if (nextPreset === "all") {
        patch.c = "none"
      } else if (nextPreset === "year" && compare === "year") {
        patch.c = "prev"
      }
      updateFilters(patch)
      return
    }
    setPreset(nextPreset)
    if (nextPreset === "all") {
      setCompare("none")
    } else if (nextPreset === "year" && compare === "year") {
      setCompare("prev")
    }
  }

  const computedRange = getPresetDateRange(preset, new Date(), {
    allTime: dashT.periodOptions?.all || "Toàn bộ thời gian",
    selectedPeriod: filterT.currentPeriod || "Theo kỳ đã chọn",
  })
  const displayedDateRange =
    preset === "custom"
      ? (fromDate && toDate ? `${formatDateStr(fromDate)} – ${formatDateStr(toDate)}` : (dashT.periodOptions?.custom || "Tùy chọn ngày"))
      : (resolvedFilter?.startDate && resolvedFilter?.endDate
        ? `${formatDateStr(resolvedFilter.startDate)} – ${formatDateStr(resolvedFilter.endDate)}`
        : computedRange.display)

  const compareOptions = getCompareOptionsForPreset(preset, filterT, language)

  const courseList = courses
    .map((item) => ({ value: String(item.id), label: item.name || item.title }))
    .filter((item) => item.label)

  const handleCourseChange = (e) => {
    const nextCourse = e.target.value
    if (updateFilters) {
      updateFilters({ course: nextCourse, class: ALL_CLASSES_VALUE })
      return
    }
    setCourse(nextCourse)
    setClassName(ALL_CLASSES_VALUE)
  }

  const getClassOptions = () => {
    const allLabel = analyticsFilterT.allClasses || "Tất cả lớp học"
    if (course === ALL_COURSES_VALUE) {
      return [
        { value: ALL_CLASSES_VALUE, label: allLabel },
        ...classes
          .map((item) => ({ value: String(item.id), label: item.name || item.title }))
          .filter((item) => item.label),
      ]
    }
    if (course === UNASSIGNED_VALUE) {
      const unassigned = classes.filter((item) => !item.courseId)
      return [
        { value: ALL_CLASSES_VALUE, label: allLabel },
        ...unassigned
          .map((item) => ({ value: String(item.id), label: item.name || item.title }))
          .filter((item) => item.label),
      ]
    }
    const selectedCourse = courses.find((item) => String(item.id) === String(course))
    const courseClasses = selectedCourse
      ? classes.filter((item) => String(item.courseId) === String(selectedCourse.id))
      : []
    return [
      { value: ALL_CLASSES_VALUE, label: allLabel },
      ...courseClasses
        .map((item) => ({ value: String(item.id), label: item.name || item.title }))
        .filter((item) => item.label),
    ]
  }

  return (
    <section className="bg-white dark:bg-[#1A1A1A] border border-[#DEE0E5] dark:border-[#3F3F3F] rounded-xl p-3.5 mb-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-6 gap-3 items-end shadow-sm">
      {/* Preset selection */}
      <div className="flex flex-col gap-1 text-xs font-normal text-[#6B758A] dark:text-gray-400">
        <label htmlFor="dash-preset">{filterT.timePeriod || "Khoảng thời gian"}</label>
        <select
          id="dash-preset"
          value={preset}
          onChange={handlePresetChange}
          className={selectClass}
        >
          {PRESET_OPTIONS.map((opt) => (
            <option key={opt.value} value={opt.value} className="bg-white dark:bg-[#1A1A1A] text-slate-900 dark:text-white">
              {dashT.periodOptions?.[opt.key] || opt.key}
            </option>
          ))}
        </select>
      </div>

      {/* Date range or Custom Range */}
      {preset === "custom" ? (
        <div className="flex flex-col gap-1 text-xs font-normal text-[#6B758A] dark:text-gray-400">
          <label>{filterT.fromDate || "Kỳ đang xem"}</label>
          <div className="grid grid-cols-2 gap-1.5">
            <DatePicker size="compact" value={fromDate} onChange={(d) => setFromDate(toDateString(d))} />
            <DatePicker size="compact" value={toDate} onChange={(d) => setToDate(toDateString(d))} />
          </div>
        </div>
      ) : (
        <div className="flex flex-col gap-1 text-xs font-normal text-[#6B758A] dark:text-gray-400">
          <label>{filterT.currentPeriod || "Kỳ đang xem"}</label>
          <div className="h-10 border border-[#D6D9E0] dark:border-[#3F3F3F] rounded-lg px-3 text-sm text-[#14171F] dark:text-gray-200 bg-[#FBFBFC] dark:bg-[#222222] flex items-center font-medium truncate" title={displayedDateRange}>
            {displayedDateRange}
          </div>
        </div>
      )}

      {/* Compare selection */}
      <div className="flex flex-col gap-1 text-xs font-normal text-[#6B758A] dark:text-gray-400">
        <label htmlFor="dash-compare">{filterT.compareTo || "So sánh với"}</label>
        <select
          id="dash-compare"
          value={compare}
          onChange={(e) => setCompare(e.target.value)}
          className={selectClass}
          disabled={preset === "all"}
        >
          {compareOptions.map((opt) => (
            <option key={opt.value} value={opt.value} className="bg-white dark:bg-[#1A1A1A] text-slate-900 dark:text-white">
              {opt.label}
            </option>
          ))}
        </select>
      </div>

      {/* Course selection */}
      <div className="flex flex-col gap-1 text-xs font-normal text-[#6B758A] dark:text-gray-400">
        <label htmlFor="dash-course">{filterT.course || "Khóa học"}</label>
        <select
          id="dash-course"
          value={course}
          onChange={handleCourseChange}
          className={selectClass}
        >
          <option value={ALL_COURSES_VALUE} className="bg-white dark:bg-[#1A1A1A] text-slate-900 dark:text-white">{analyticsFilterT.allCourses || "Tất cả khóa học"}</option>
          {courseList.map((item) => (
            <option key={item.value} value={item.value} className="bg-white dark:bg-[#1A1A1A] text-slate-900 dark:text-white">
              {item.label}
            </option>
          ))}
          <option value={UNASSIGNED_VALUE} className="bg-white dark:bg-[#1A1A1A] text-slate-900 dark:text-white">{analyticsFilterT.unassigned || "Không thuộc khóa"}</option>
        </select>
      </div>

      {/* Class selection */}
      <div className="flex flex-col gap-1 text-xs font-normal text-[#6B758A] dark:text-gray-400">
        <label htmlFor="dash-class">{filterT.class || "Lớp học"}</label>
        <select
          id="dash-class"
          value={className}
          onChange={(e) => setClassName(e.target.value)}
          className={selectClass}
        >
          {getClassOptions().map((item) => (
            <option key={item.value} value={item.value} className="bg-white dark:bg-[#1A1A1A] text-slate-900 dark:text-white">
              {item.label}
            </option>
          ))}
        </select>
      </div>

      {/* Export button */}
      <button
        type="button"
        disabled={isExporting}
        onClick={() => onExport && onExport()}
        className="h-10 border border-[#BF0514] dark:border-red-400 text-[#B20514] dark:text-red-400 hover:bg-[#FFEEF0] dark:hover:bg-red-950/30 bg-white dark:bg-[#222222] font-semibold rounded-lg flex items-center justify-center gap-2 text-sm transition-all active:scale-95 cursor-pointer disabled:opacity-50"
      >
        <Download size={16} />
        {isExporting ? (filterT.exporting || "Đang xuất...") : (filterT.exportReport || "Xuất báo cáo")}
      </button>
    </section>
  )
}

export default DashboardFilterBar

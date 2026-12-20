import React, { useEffect, useId, useMemo, useRef, useState } from "react"
import { Check, ChevronDown, Filter, X } from "lucide-react"
import {
  EMPTY_LIST_FILTER,
  LIST_FORMAT_OPTIONS,
  LIST_STATUS_OPTIONS,
  LIST_TYPE_OPTIONS,
  countActiveListFilters,
} from "../../utils/unifiedEventsList"

const DEFAULT_TYPES = ["owned", "draft", "registered", "waitlisted", "saved"]
const DEFAULT_STATUSES = ["upcoming", "past", "cancelled"]
const DEFAULT_FORMATS = ["online", "offline"]
const FOCUS_RING = "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--cath-red-accessible)]"

const toValue = (opt) => (typeof opt === "string" ? opt : opt?.value ?? opt?.key ?? opt?.id ?? String(opt))

const pillClass = (active) =>
  `min-h-[44px] sm:min-h-[40px] px-3 py-1.5 rounded-xl text-xs sm:text-sm font-medium inline-flex items-center gap-1.5 border transition-colors ${FOCUS_RING} ${
    active
      ? "bg-[var(--cath-primary)] text-white border-[var(--cath-primary)]"
      : "bg-zinc-50 dark:bg-zinc-900 text-zinc-700 dark:text-zinc-200 border-zinc-200 dark:border-zinc-700 hover:border-[var(--cath-red-accessible)] hover:text-[var(--cath-red-accessible)]"
  }`

const FilterGroup = ({ legend, options, selected, labels, onToggle, prefix }) => (
  <fieldset>
    <legend className="text-xs font-semibold uppercase tracking-wide text-zinc-500 dark:text-zinc-400 mb-2">
      {legend}
    </legend>
    <div className="flex flex-wrap gap-2">
      {prefix}
      {options.map((val) => {
        const active = selected.includes(val)
        return (
          <button key={val} type="button" onClick={() => onToggle(val)} aria-pressed={active} className={pillClass(active)}>
            {active && <Check className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />}
            <span>{labels[val] || val}</span>
          </button>
        )
      })}
    </div>
  </fieldset>
)

const ListFilterPopover = ({
  filterState = EMPTY_LIST_FILTER,
  onChange,
  onClear,
  isTeacher = false,
  cal = {},
}) => {
  const [open, setOpen] = useState(false)
  const containerRef = useRef(null)
  const triggerRef = useRef(null)
  const popoverId = useId()

  const safeFilter = filterState || EMPTY_LIST_FILTER
  const selectedTypes = Array.isArray(safeFilter.types) ? safeFilter.types : []
  const usesArrayStatuses =
    Array.isArray(safeFilter.statuses) || Array.isArray(EMPTY_LIST_FILTER?.statuses) || !("status" in (EMPTY_LIST_FILTER || {}))
  const usesArrayFormats =
    Array.isArray(safeFilter.formats) || Array.isArray(EMPTY_LIST_FILTER?.formats) || !("format" in (EMPTY_LIST_FILTER || {}))

  const selectedStatuses = useMemo(
    () => (Array.isArray(safeFilter.statuses) ? safeFilter.statuses : safeFilter.status && safeFilter.status !== "all" ? [safeFilter.status] : []),
    [safeFilter.statuses, safeFilter.status],
  )
  const selectedFormats = useMemo(
    () => (Array.isArray(safeFilter.formats) ? safeFilter.formats : safeFilter.format && safeFilter.format !== "all" ? [safeFilter.format] : []),
    [safeFilter.formats, safeFilter.format],
  )
  const activeCount = useMemo(() => Number(countActiveListFilters?.(safeFilter)) || 0, [safeFilter])

  useEffect(() => {
    if (!open) return undefined
    const handleMouseDown = (event) => {
      if (containerRef.current && !containerRef.current.contains(event.target)) setOpen(false)
    }
    const handleKeyDown = (event) => {
      if (event.key === "Escape") {
        setOpen(false)
        triggerRef.current?.focus()
      }
    }
    document.addEventListener("mousedown", handleMouseDown)
    document.addEventListener("keydown", handleKeyDown)
    return () => {
      document.removeEventListener("mousedown", handleMouseDown)
      document.removeEventListener("keydown", handleKeyDown)
    }
  }, [open])

  const typeLabels = {
    owned: cal.workspaceFilterOwned || "Sự kiện của tôi",
    draft: cal.workspaceStatDrafts || cal.workspaceDraftBadge || "Bản nháp",
    registered: cal.workspaceFilterRegistered || "Đã đăng ký",
    waitlisted: cal.workspaceStatWaitlisted || "Danh sách chờ",
    saved: cal.workspaceFilterSaved || "Đã lưu",
  }
  const statusLabels = {
    upcoming: cal.workspaceUpcoming || "Sắp diễn ra",
    past: cal.workspacePast || "Đã qua",
    cancelled: cal.workspaceFilterCancelled || "Đã hủy",
  }
  const formatLabels = {
    online: cal.workspaceFilterOnline || "Trực tuyến",
    offline: cal.discovery?.format?.inPerson || "Trực tiếp",
  }

  const typeOptions = (Array.isArray(LIST_TYPE_OPTIONS) ? LIST_TYPE_OPTIONS : DEFAULT_TYPES)
    .map(toValue)
    .filter((val) => isTeacher || (val !== "owned" && val !== "draft"))
  const statusOptions = (Array.isArray(LIST_STATUS_OPTIONS) ? LIST_STATUS_OPTIONS : DEFAULT_STATUSES).map(toValue)
  const formatOptions = (Array.isArray(LIST_FORMAT_OPTIONS) ? LIST_FORMAT_OPTIONS : DEFAULT_FORMATS).map(toValue)

  const toggleInArray = (arr, value) => (arr.includes(value) ? arr.filter((item) => item !== value) : [...arr, value])
  const handleToggleType = (value) => onChange?.({ ...safeFilter, types: toggleInArray(selectedTypes, value) })
  const handleToggleStatus = (value) =>
    usesArrayStatuses
      ? onChange?.({ ...safeFilter, statuses: toggleInArray(selectedStatuses, value) })
      : onChange?.({ ...safeFilter, status: safeFilter.status === value ? EMPTY_LIST_FILTER?.status ?? "all" : value })
  const handleToggleFormat = (value) =>
    usesArrayFormats
      ? onChange?.({ ...safeFilter, formats: toggleInArray(selectedFormats, value) })
      : onChange?.({ ...safeFilter, format: safeFilter.format === value ? EMPTY_LIST_FILTER?.format ?? "all" : value })
  const handleClearAll = () => (onClear ? onClear() : onChange?.(EMPTY_LIST_FILTER))

  const activeCountText = (cal.workspaceFilterActiveCount || "{{count}} bộ lọc").replace("{{count}}", String(activeCount))

  return (
    <div ref={containerRef} className="relative inline-block max-w-full">
      <button
        ref={triggerRef}
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        aria-haspopup="dialog"
        aria-controls={open ? popoverId : undefined}
        aria-label={cal.workspaceFilterTriggerAria || "Bộ lọc sự kiện"}
        className={`rounded-full min-h-[44px] px-4 inline-flex items-center gap-2 font-medium text-sm bg-[var(--cath-primary)] text-white hover:opacity-90 transition-opacity ${FOCUS_RING} focus-visible:ring-offset-2 dark:focus-visible:ring-offset-zinc-950`}
      >
        <Filter className="w-4 h-4 shrink-0" aria-hidden="true" />
        <span>{cal.workspaceFilterAll || "Tất cả"}</span>
        {activeCount > 0 && (
          <>
            <span aria-hidden="true" className="inline-flex items-center justify-center min-w-[20px] h-5 px-1.5 rounded-full text-xs font-semibold bg-white/20 text-white">
              {activeCount}
            </span>
            <span className="sr-only">({activeCountText})</span>
          </>
        )}
        <ChevronDown className={`w-4 h-4 shrink-0 transition-transform ${open ? "rotate-180" : ""}`} aria-hidden="true" />
      </button>

      {open && (
        <div
          id={popoverId}
          role="dialog"
          aria-label={cal.workspaceFilterTriggerAria || "Bộ lọc sự kiện"}
          className="absolute left-0 top-full mt-2 z-40 w-80 max-w-[calc(100vw-2rem)] rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#1A1A1A] shadow-xl p-4 text-zinc-900 dark:text-zinc-100"
        >
          <div className="flex items-center justify-between gap-2 pb-2 mb-3 border-b border-zinc-200 dark:border-zinc-800">
            <span className="text-sm font-semibold">{cal.workspaceFilterTriggerAria || "Bộ lọc sự kiện"}</span>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label={cal.discovery?.closeFilters || "Đóng bộ lọc"}
              className={`min-h-[44px] min-w-[44px] -mr-2 inline-flex items-center justify-center rounded-full text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800 hover:text-zinc-900 dark:hover:text-white ${FOCUS_RING}`}
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>

          <div className="space-y-4">
            <FilterGroup
              legend={cal.workspaceFilterTypeLabel || "Loại sự kiện"}
              options={typeOptions}
              selected={selectedTypes}
              labels={typeLabels}
              onToggle={handleToggleType}
              prefix={
                <button
                  type="button"
                  onClick={() => onChange?.({ ...safeFilter, types: [] })}
                  aria-pressed={selectedTypes.length === 0}
                  className={pillClass(selectedTypes.length === 0)}
                >
                  {selectedTypes.length === 0 && <Check className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />}
                  <span>{cal.workspaceFilterAll || "Tất cả"}</span>
                </button>
              }
            />
            <FilterGroup
              legend={cal.workspaceFilterStatus || "Trạng thái"}
              options={statusOptions}
              selected={selectedStatuses}
              labels={statusLabels}
              onToggle={handleToggleStatus}
            />
            <FilterGroup
              legend={cal.workspaceFilterFormat || "Hình thức"}
              options={formatOptions}
              selected={selectedFormats}
              labels={formatLabels}
              onToggle={handleToggleFormat}
            />
          </div>

          <div className="mt-4 pt-3 border-t border-zinc-200 dark:border-zinc-800 flex items-center justify-end">
            <button
              type="button"
              onClick={handleClearAll}
              disabled={activeCount === 0}
              className={`min-h-[44px] sm:min-h-[40px] px-3 rounded-xl text-sm font-medium text-[var(--cath-red-accessible)] hover:bg-red-50 dark:hover:bg-red-950/30 disabled:opacity-40 disabled:pointer-events-none ${FOCUS_RING}`}
            >
              {cal.workspaceClearFilters || "Xóa bộ lọc"}
            </button>
          </div>
        </div>
      )}
    </div>
  )
}

export default ListFilterPopover

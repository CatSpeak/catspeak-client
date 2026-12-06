import React, { useState } from "react"
import { Calendar, Check, Filter, RotateCcw } from "lucide-react"
import Modal from "@/shared/components/ui/Modal"
import PillButton from "@/shared/components/ui/buttons/PillButton"
import { useLanguage } from "@/shared/context/LanguageContext"

const MEDIA_TYPE_OPTIONS = [
  { id: 1, labelKey: "mediaImage", fallback: "Hình ảnh", value: 1 },
  { id: 2, labelKey: "mediaVideo", fallback: "Video", value: 2 },
  { id: 3, labelKey: "mediaDocument", fallback: "Tài liệu / Tệp", value: 3 },
]

const SORT_OPTIONS = [
  { id: "createDate", labelKey: "newest", fallback: "Mới nhất" },
  { id: "viewCount", labelKey: "mostViewed", fallback: "Xem nhiều nhất" },
  {
    id: "reactionCount",
    labelKey: "mostReactions",
    fallback: "Tương tác nhiều",
  },
]

const NewsAdvancedFilterModal = ({
  open,
  onClose,
  initialFilters = {},
  onApply,
}) => {
  const { t } = useLanguage()

  const [fromDate, setFromDate] = useState("")
  const [toDate, setToDate] = useState("")
  const [hasComments, setHasComments] = useState(false)
  const [hasMedia, setHasMedia] = useState(false)
  const [mediaTypes, setMediaTypes] = useState([])
  const [sortBy, setSortBy] = useState("createDate")
  const [wasOpen, setWasOpen] = useState(open)

  // Reset the draft from the incoming filters each time the modal opens.
  if (open !== wasOpen) {
    setWasOpen(open)
    if (open) {
      setFromDate(initialFilters.fromDate || "")
      setToDate(initialFilters.toDate || "")
      setHasComments(Boolean(initialFilters.hasComments))
      setHasMedia(Boolean(initialFilters.hasMedia))
      setMediaTypes(
        Array.isArray(initialFilters.mediaTypes)
          ? initialFilters.mediaTypes
          : [],
      )
      setSortBy(initialFilters.sortBy || "createDate")
    }
  }

  const handlePresetDate = (type) => {
    const now = new Date()
    const format = (date) => date.toISOString().split("T")[0]

    if (type === "all") {
      setFromDate("")
      setToDate("")
      return
    }
    if (type === "7days") {
      const past = new Date()
      past.setDate(now.getDate() - 7)
      setFromDate(format(past))
      setToDate(format(now))
      return
    }
    if (type === "month") {
      setFromDate(format(new Date(now.getFullYear(), now.getMonth(), 1)))
      setToDate(format(now))
      return
    }
    if (type === "year") {
      setFromDate(format(new Date(now.getFullYear(), 0, 1)))
      setToDate(format(now))
    }
  }

  const toggleMediaType = (value) => {
    setMediaTypes((previous) =>
      previous.includes(value)
        ? previous.filter((item) => item !== value)
        : [...previous, value],
    )
  }

  const handleReset = () => {
    setFromDate("")
    setToDate("")
    setHasComments(false)
    setHasMedia(false)
    setMediaTypes([])
    setSortBy("createDate")
  }

  const handleApply = () => {
    onApply?.({
      fromDate: fromDate || undefined,
      toDate: toDate || undefined,
      hasComments: hasComments ? true : undefined,
      hasMedia: hasMedia ? true : undefined,
      mediaTypes: mediaTypes.length > 0 ? mediaTypes : undefined,
      sortBy,
    })
    onClose?.()
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={
        <div className="flex items-center gap-2 text-base font-bold text-slate-900 dark:text-neutral-100">
          <Filter className="w-4 h-4 text-cath-red-700 dark:text-rose-400" />
          <span>
            {t.news?.advancedFiltersTitle ||
              t.news?.filters?.advancedFilter ||
              "Bộ lọc nâng cao"}
          </span>
        </div>
      }
      showCloseButton
      fullScreenOnMobile={false}
      className="max-w-md w-full rounded-3xl border border-slate-200 dark:border-neutral-800"
      footer={
        <div className="flex items-center justify-between w-full gap-2">
          <button
            type="button"
            onClick={handleReset}
            className="flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-600 dark:text-neutral-400 hover:text-slate-900 dark:hover:text-white transition-colors"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            {t.news?.reset || "Thiết lập lại"}
          </button>
          <div className="flex gap-2">
            <PillButton variant="secondary" onClick={onClose}>
              {t.news?.close || "Đóng"}
            </PillButton>
            <PillButton variant="primary" onClick={handleApply}>
              {t.news?.apply || "Áp dụng"}
            </PillButton>
          </div>
        </div>
      }
    >
      <div className="flex flex-col gap-5 py-2">
        <div className="flex flex-col gap-2">
          <label className="text-xs font-bold text-slate-700 dark:text-neutral-300 flex items-center gap-1.5">
            <Calendar className="w-3.5 h-3.5 text-slate-500" />
            {t.news?.publishTime || "Thời gian đăng"}
          </label>
          <div className="flex items-center gap-1.5 flex-wrap">
            <button
              type="button"
              onClick={() => handlePresetDate("all")}
              className={`px-2.5 py-1 text-xs rounded-lg border transition-colors ${
                !fromDate && !toDate
                  ? "bg-rose-50 dark:bg-rose-950/40 border-cath-red-700 text-cath-red-700 font-semibold"
                  : "border-slate-200 dark:border-neutral-700 text-slate-600 dark:text-neutral-400 hover:bg-slate-50"
              }`}
            >
              {t.news?.allTime || "Tất cả"}
            </button>
            {[
              { type: "7days", key: "past7Days", fallback: "7 ngày qua" },
              { type: "month", key: "thisMonth", fallback: "Tháng này" },
              { type: "year", key: "thisYear", fallback: "Năm nay" },
            ].map((preset) => (
              <button
                key={preset.type}
                type="button"
                onClick={() => handlePresetDate(preset.type)}
                className="px-2.5 py-1 text-xs rounded-lg border border-slate-200 dark:border-neutral-700 text-slate-600 dark:text-neutral-400 hover:bg-slate-50 transition-colors"
              >
                {t.news?.[preset.key] || preset.fallback}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-2 gap-2 mt-1">
            <label className="block">
              <span className="text-[11px] text-slate-600 dark:text-neutral-400 block mb-0.5">
                {t.news?.fromDate || "Từ ngày:"}
              </span>
              <input
                type="date"
                value={fromDate}
                max={toDate || undefined}
                onChange={(event) => setFromDate(event.target.value)}
                className="w-full text-xs px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-neutral-700 bg-white dark:bg-neutral-800 text-slate-800 dark:text-neutral-200 focus:outline-hidden focus:border-cath-red-700"
              />
            </label>
            <label className="block">
              <span className="text-[11px] text-slate-600 dark:text-neutral-400 block mb-0.5">
                {t.news?.toDate || "Đến ngày:"}
              </span>
              <input
                type="date"
                value={toDate}
                min={fromDate || undefined}
                onChange={(event) => setToDate(event.target.value)}
                className="w-full text-xs px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-neutral-700 bg-white dark:bg-neutral-800 text-slate-800 dark:text-neutral-200 focus:outline-hidden focus:border-cath-red-700"
              />
            </label>
          </div>
        </div>

        <div className="flex flex-col gap-2">
          <span className="text-xs font-bold text-slate-700 dark:text-neutral-300">
            {t.news?.postContentFilter || "Nội dung bài viết"}
          </span>
          <label className="flex items-center gap-2 cursor-pointer text-xs text-slate-700 dark:text-neutral-300">
            <input
              type="checkbox"
              checked={hasComments}
              onChange={(event) => setHasComments(event.target.checked)}
              className="w-4 h-4 rounded-sm accent-cath-red-700 cursor-pointer"
            />
            <span>
              {t.news?.onlyWithComments ||
                "Chỉ hiển thị bài viết có bình luận"}
            </span>
          </label>
          <label className="flex items-center gap-2 cursor-pointer text-xs text-slate-700 dark:text-neutral-300">
            <input
              type="checkbox"
              checked={hasMedia}
              onChange={(event) => setHasMedia(event.target.checked)}
              className="w-4 h-4 rounded-sm accent-cath-red-700 cursor-pointer"
            />
            <span>
              {t.news?.hasMediaAttachment ||
                "Có tệp đính kèm / đa phương tiện"}
            </span>
          </label>
        </div>

        <div className="flex flex-col gap-2">
          <span className="text-xs font-bold text-slate-700 dark:text-neutral-300">
            {t.news?.mediaTypes || "Loại phương tiện"}
          </span>
          <div className="grid grid-cols-2 gap-2">
            {MEDIA_TYPE_OPTIONS.map((option) => {
              const isChecked = mediaTypes.includes(option.value)
              return (
                <button
                  key={option.id}
                  type="button"
                  onClick={() => toggleMediaType(option.value)}
                  className={`flex items-center justify-between px-3 py-1.5 rounded-lg text-xs border transition-colors ${
                    isChecked
                      ? "bg-rose-50 dark:bg-rose-950/30 border-cath-red-700 text-cath-red-700 font-semibold"
                      : "border-slate-200 dark:border-neutral-700 text-slate-600 dark:text-neutral-400 hover:bg-slate-50"
                  }`}
                >
                  <span>{t.news?.[option.labelKey] || option.fallback}</span>
                  {isChecked && (
                    <Check className="w-3.5 h-3.5 text-cath-red-700" />
                  )}
                </button>
              )
            })}
          </div>
        </div>

        <div className="flex flex-col gap-2">
          <span className="text-xs font-bold text-slate-700 dark:text-neutral-300">
            {t.news?.sortBy || t.news?.filters?.sortBy || "Sắp xếp theo"}
          </span>
          <div className="flex items-center gap-2">
            {SORT_OPTIONS.map((option) => (
              <button
                key={option.id}
                type="button"
                onClick={() => setSortBy(option.id)}
                className={`flex-1 py-1.5 text-xs rounded-lg border text-center transition-colors ${
                  sortBy === option.id
                    ? "bg-slate-900 dark:bg-white text-white dark:text-slate-900 border-slate-900 dark:border-white font-semibold"
                    : "border-slate-200 dark:border-neutral-700 text-slate-600 dark:text-neutral-400 hover:bg-slate-50"
                }`}
              >
                {t.news?.filters?.[option.labelKey] || option.fallback}
              </button>
            ))}
          </div>
        </div>
      </div>
    </Modal>
  )
}

export default NewsAdvancedFilterModal

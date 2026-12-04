import React, { useEffect, useId, useMemo, useRef, useState } from "react"
import { createPortal } from "react-dom"
import { useLanguage } from "@/shared/context/LanguageContext"
import { X, SlidersHorizontal, Sparkles, Activity, Globe, ChevronDown, Check } from "lucide-react"
import Dropdown from "@/shared/components/ui/Dropdown"

const ExploreCoursesFilterModal = ({
  open,
  onClose,
  initialEnrollmentStatus = "all",
  initialLanguage = "all",
  initialMinPrice = "",
  initialMaxPrice = "",
  onApply,
}) => {
  const { t } = useLanguage()
  const c = t.courses || {}
  const sc = c.student || {}

  const [localEnrollmentStatus, setLocalEnrollmentStatus] = useState(initialEnrollmentStatus)
  const [localLanguage, setLocalLanguage] = useState(initialLanguage)
  const [localMinPrice, setLocalMinPrice] = useState(initialMinPrice)
  const [localMaxPrice, setLocalMaxPrice] = useState(initialMaxPrice)
  const [wasOpen, setWasOpen] = useState(false)
  const dialogRef = useRef(null)
  const previousFocusRef = useRef(null)
  const onCloseRef = useRef(onClose)
  const titleId = useId()
  const priceErrorId = useId()

  useEffect(() => {
    onCloseRef.current = onClose
  }, [onClose])

  useEffect(() => {
    if (!open) return undefined
    previousFocusRef.current = document.activeElement
    const firstFocusable = dialogRef.current?.querySelector(
      "button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex='-1'])",
    )
    ;(firstFocusable || dialogRef.current)?.focus?.()

    const handleKeyDown = (event) => {
      if (!dialogRef.current) return
      if (event.key === "Escape") {
        event.preventDefault()
        onCloseRef.current?.()
        return
      }
      if (event.key !== "Tab") return
      const focusableElements = Array.from(
        dialogRef.current.querySelectorAll(
          "button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex='-1'])",
        ),
      )
      if (focusableElements.length === 0) {
        event.preventDefault()
        dialogRef.current.focus?.()
        return
      }
      const firstElement = focusableElements[0]
      const lastElement = focusableElements[focusableElements.length - 1]
      if (event.shiftKey && document.activeElement === firstElement) {
        event.preventDefault()
        lastElement.focus?.()
      } else if (!event.shiftKey && document.activeElement === lastElement) {
        event.preventDefault()
        firstElement.focus?.()
      }
    }

    document.addEventListener("keydown", handleKeyDown)
    return () => {
      document.removeEventListener("keydown", handleKeyDown)
      previousFocusRef.current?.focus?.()
      previousFocusRef.current = null
    }
  }, [open])

  // Re-sync local drafts from applied filters each time the modal is opened.
  if (open !== wasOpen) {
    setWasOpen(open)
    if (open) {
      setLocalEnrollmentStatus(initialEnrollmentStatus)
      setLocalLanguage(initialLanguage || "all")
      setLocalMinPrice(initialMinPrice)
      setLocalMaxPrice(initialMaxPrice)
    }
  }

  // ISS-49: validate the range before it reaches the API (400
  // INVALID_PRICE_RANGE) and block negative numbers.
  const priceError = useMemo(() => {
    const min = localMinPrice === "" ? null : Number(localMinPrice)
    const max = localMaxPrice === "" ? null : Number(localMaxPrice)
    const hasInvalidNumber =
      (min !== null && Number.isNaN(min)) || (max !== null && Number.isNaN(max))
    if (
      hasInvalidNumber ||
      (min !== null && min < 0) ||
      (max !== null && max < 0)
    ) {
      return sc.negativePriceError || "Khoảng giá phải là số không âm."
    }
    if (min !== null && max !== null && min > max) {
      return (
        sc.invalidPriceRangeError ||
        "Giá tối thiểu không được lớn hơn giá tối đa."
      )
    }
    return ""
  }, [localMinPrice, localMaxPrice, sc.negativePriceError, sc.invalidPriceRangeError])

  if (!open) return null

  const enrollmentStatusOptions = [
    { value: "all", label: sc.enrollmentStatusAll || "Tất cả" },
    { value: "open", label: sc.enrollmentStatusOpen || "Đang mở đăng ký" },
    { value: "upcoming", label: sc.enrollmentStatusUpcoming || "Chưa mở đăng ký" },
    { value: "closed", label: sc.enrollmentStatusClosed || "Đã đóng đăng ký" },
  ]

  const languageOptions = [
    { value: "all", label: sc.allLanguages || "Tất cả ngôn ngữ" },
    { value: "english", label: sc.languages?.English || "English" },
    { value: "chinese", label: sc.languages?.Chinese || "Chinese" },
    { value: "japanese", label: sc.languages?.Japanese || "Japanese" },
    { value: "vietnamese", label: sc.languages?.Vietnamese || "Vietnamese" },
  ]

  const selectedStatusObj = enrollmentStatusOptions.find((o) => o.value === localEnrollmentStatus) || enrollmentStatusOptions[0]
  const selectedLanguageObj = languageOptions.find((o) => o.value === localLanguage) || languageOptions[0]

  const handlePricePreset = (minVal, maxVal) => {
    setLocalMinPrice(minVal)
    setLocalMaxPrice(maxVal)
  }

  const handleClear = () => {
    setLocalEnrollmentStatus("all")
    setLocalLanguage("all")
    setLocalMinPrice("")
    setLocalMaxPrice("")
  }

  const handleApply = () => {
    if (priceError) return
    onApply({
      enrollmentStatus: localEnrollmentStatus,
      language: localLanguage,
      minPrice: localMinPrice,
      maxPrice: localMaxPrice,
    })
    onClose()
  }

  return createPortal(
    <div className="fixed inset-0 z-[2000] flex items-center justify-center p-3 sm:p-4 md:p-6">
      {/* Backdrop */}
      <div
        role="presentation"
        aria-hidden="true"
        className="absolute inset-0 bg-black/40 backdrop-blur-sm transition-opacity animate-in fade-in duration-200"
        onClick={onClose}
      />

      {/* Modal Container */}
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        className="relative w-full max-w-[540px] max-h-[90vh] bg-white dark:bg-[#1A1A1A] rounded-3xl shadow-2xl border border-border dark:border-[#3F3F3F] overflow-hidden flex flex-col animate-in fade-in zoom-in-95 duration-200"
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-5 border-b border-border/80 dark:border-[#3F3F3F] bg-white dark:bg-[#1A1A1A] shrink-0">
          <div className="flex items-center gap-3">
            <div className="flex items-center justify-center w-10 h-10 rounded-2xl bg-[#FFF0F2] dark:bg-rose-950/40 text-[#b20a1c] dark:text-[#FF6B6B]">
              <SlidersHorizontal size={20} strokeWidth={2.2} aria-hidden="true" />
            </div>
            <div>
              <h2 id={titleId} className="text-lg font-bold text-slate-950 dark:text-white tracking-tight">
                {sc.filterModalTitle || sc.filter || "Bộ lọc"}
              </h2>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 text-slate-500 dark:text-gray-400 hover:bg-slate-100 dark:hover:bg-[#2A2A2A] hover:text-slate-700 dark:hover:text-gray-200 rounded-full transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#b20a1c] dark:focus-visible:ring-red-400"
            aria-label={t.common?.closeDialog || "Close"}
          >
            <X size={20} aria-hidden="true" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">

          {/* Language Filter */}
          <div>
            <div className="flex items-center gap-2 mb-2">
              <Globe size={16} className="text-[#b20a1c] dark:text-[#FF6B6B]" aria-hidden="true" />
              <label className="text-sm font-bold text-slate-900 dark:text-white">
                {sc.languageLabel || "Ngôn ngữ"}
              </label>
            </div>
            <Dropdown
              options={languageOptions}
              value={localLanguage}
              onChange={(val) => setLocalLanguage(val)}
              className="w-full"
              dropdownClassName="w-full min-w-full shadow-xl border border-border/80 dark:border-[#3F3F3F] rounded-2xl p-1.5 z-50 bg-white dark:bg-[#1E1E1E]"
              activeColor="#b20a1c"
              renderOption={(option, isSelected) => (
                <div
                  className={`w-full py-2.5 px-3 text-xs rounded-xl flex items-center justify-between transition-all duration-150 cursor-pointer ${
                    isSelected
                      ? "bg-rose-50 dark:bg-rose-950/40 text-[#b20a1c] dark:text-[#FF6B6B] font-semibold"
                      : "text-slate-700 dark:text-gray-300 hover:bg-slate-50 dark:hover:bg-[#2A2A2A] font-normal"
                  }`}
                >
                  <span>{option.label}</span>
                  {isSelected && <Check size={14} className="text-[#b20a1c] dark:text-[#FF6B6B]" />}
                </div>
              )}
              trigger={(isOpen, _, toggle) => (
                <button
                  type="button"
                  aria-label={sc.languageLabel || "Ngôn ngữ"}
                  onClick={toggle}
                  className={`w-full h-11 px-4 rounded-2xl border text-sm font-normal flex items-center justify-between transition-all cursor-pointer outline-none ${
                    isOpen
                      ? "border-[#b20a1c] dark:border-[#FF6B6B] bg-rose-50/40 dark:bg-rose-950/20 text-slate-900 dark:text-white ring-2 ring-rose-100 dark:ring-rose-950/40"
                      : "border-border dark:border-[#3F3F3F] bg-slate-50 dark:bg-[#242424] hover:bg-slate-100/80 dark:hover:bg-[#2A2A2A] text-slate-800 dark:text-gray-200"
                  }`}
                >
                  <span>{selectedLanguageObj?.label}</span>
                  <ChevronDown
                    size={16}
                    className={`transition-transform duration-200 text-slate-400 dark:text-gray-500 ${
                      isOpen ? "rotate-180 text-[#b20a1c] dark:text-[#FF6B6B]" : ""
                    }`}
                  />
                </button>
              )}
            />
          </div>

          {/* Enrollment Status Filter */}
          <div>
            <div className="flex items-center gap-2 mb-2">
              <Activity size={16} className="text-[#b20a1c] dark:text-[#FF6B6B]" aria-hidden="true" />
              <label className="text-sm font-bold text-slate-900 dark:text-white">
                {sc.enrollmentStatusLabel || "Trạng thái lớp học / khóa học"}
              </label>
            </div>
            <Dropdown
              options={enrollmentStatusOptions}
              value={localEnrollmentStatus}
              onChange={(val) => setLocalEnrollmentStatus(val)}
              className="w-full"
              dropdownClassName="w-full min-w-full shadow-xl border border-border/80 dark:border-[#3F3F3F] rounded-2xl p-1.5 z-50 bg-white dark:bg-[#1E1E1E]"
              activeColor="#b20a1c"
              renderOption={(option, isSelected) => (
                <div
                  className={`w-full py-2.5 px-3 text-xs rounded-xl flex items-center justify-between transition-all duration-150 cursor-pointer ${
                    isSelected
                      ? "bg-rose-50 dark:bg-rose-950/40 text-[#b20a1c] dark:text-[#FF6B6B] font-semibold"
                      : "text-slate-700 dark:text-gray-300 hover:bg-slate-50 dark:hover:bg-[#2A2A2A] font-normal"
                  }`}
                >
                  <span>{option.label}</span>
                  {isSelected && <Check size={14} className="text-[#b20a1c] dark:text-[#FF6B6B]" />}
                </div>
              )}
              trigger={(isOpen, _, toggle) => (
                <button
                  type="button"
                  aria-label={sc.enrollmentStatusLabel || "Trạng thái lớp học / khóa học"}
                  onClick={toggle}
                  className={`w-full h-11 px-4 rounded-2xl border text-sm font-normal flex items-center justify-between transition-all cursor-pointer outline-none focus-visible:ring-2 focus-visible:ring-[#b20a1c] dark:focus-visible:ring-red-400 ${
                    isOpen
                      ? "border-[#b20a1c] dark:border-[#FF6B6B] bg-rose-50/40 dark:bg-rose-950/20 text-slate-900 dark:text-white ring-2 ring-rose-100 dark:ring-rose-950/40"
                      : "border-border dark:border-[#3F3F3F] bg-slate-50 dark:bg-[#242424] hover:bg-slate-100/80 dark:hover:bg-[#2A2A2A] text-slate-800 dark:text-gray-200"
                  }`}
                >
                  <span>{selectedStatusObj?.label}</span>
                  <ChevronDown
                    size={16}
                    aria-hidden="true"
                    className={`transition-transform duration-200 text-slate-400 dark:text-gray-500 ${
                      isOpen ? "rotate-180 text-[#b20a1c] dark:text-[#FF6B6B]" : ""
                    }`}
                  />
                </button>
              )}
            />
          </div>

          {/* Price Range Filter */}
          <div className="space-y-3 pt-1">
            <div className="flex items-center gap-2">
              <Sparkles size={16} className="text-[#b20a1c] dark:text-[#FF6B6B]" aria-hidden="true" />
              <label className="text-sm font-bold text-slate-900 dark:text-white">
                {sc.priceRange || "Khoảng giá"}
              </label>
            </div>

            {/* Quick Presets */}
            <div className="flex flex-col gap-2">
              <span className="text-[11px] font-bold text-slate-600 dark:text-gray-400 uppercase tracking-wider">
                {sc.quickPresets || "Gợi ý nhanh"}
              </span>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  aria-pressed={localMinPrice === "" && localMaxPrice === ""}
                  onClick={() => handlePricePreset("", "")}
                  className={`px-3.5 py-2.5 rounded-xl text-xs font-semibold text-left transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#b20a1c] dark:focus-visible:ring-red-400 ${
                    localMinPrice === "" && localMaxPrice === ""
                      ? "bg-[#b20a1c] text-white shadow-sm"
                      : "bg-slate-50 dark:bg-[#242424] text-slate-700 dark:text-gray-300 hover:bg-slate-100 dark:hover:bg-[#2E2E2E] border border-border/70 dark:border-[#3F3F3F]"
                  }`}
                >
                  {sc.allPrices || "Tất cả giá"}
                </button>
                <button
                  type="button"
                  aria-pressed={localMinPrice === "0" && localMaxPrice === "500000"}
                  onClick={() => handlePricePreset("0", "500000")}
                  className={`px-3.5 py-2.5 rounded-xl text-xs font-semibold text-left transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#b20a1c] dark:focus-visible:ring-red-400 ${
                    localMinPrice === "0" && localMaxPrice === "500000"
                      ? "bg-[#b20a1c] text-white shadow-sm"
                      : "bg-slate-50 dark:bg-[#242424] text-slate-700 dark:text-gray-300 hover:bg-slate-100 dark:hover:bg-[#2E2E2E] border border-border/70 dark:border-[#3F3F3F]"
                  }`}
                >
                  {sc.under500k || "Dưới 500.000 đ"}
                </button>
                <button
                  type="button"
                  aria-pressed={localMinPrice === "500000" && localMaxPrice === "2000000"}
                  onClick={() => handlePricePreset("500000", "2000000")}
                  className={`px-3.5 py-2.5 rounded-xl text-xs font-semibold text-left transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#b20a1c] dark:focus-visible:ring-red-400 ${
                    localMinPrice === "500000" && localMaxPrice === "2000000"
                      ? "bg-[#b20a1c] text-white shadow-sm"
                      : "bg-slate-50 dark:bg-[#242424] text-slate-700 dark:text-gray-300 hover:bg-slate-100 dark:hover:bg-[#2E2E2E] border border-border/70 dark:border-[#3F3F3F]"
                  }`}
                >
                  {sc.range500kTo2M || "500k - 2 triệu"}
                </button>
                <button
                  type="button"
                  aria-pressed={localMinPrice === "2000000" && localMaxPrice === ""}
                  onClick={() => handlePricePreset("2000000", "")}
                  className={`px-3.5 py-2.5 rounded-xl text-xs font-semibold text-left transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#b20a1c] dark:focus-visible:ring-red-400 ${
                    localMinPrice === "2000000" && localMaxPrice === ""
                      ? "bg-[#b20a1c] text-white shadow-sm"
                      : "bg-slate-50 dark:bg-[#242424] text-slate-700 dark:text-gray-300 hover:bg-slate-100 dark:hover:bg-[#2E2E2E] border border-border/70 dark:border-[#3F3F3F]"
                  }`}
                >
                  {sc.above2M || "Trên 2 triệu"}
                </button>
              </div>
            </div>

            {/* Custom Input */}
            <div className="flex flex-col gap-2 pt-2">
              <span className="text-[11px] font-bold text-slate-600 dark:text-gray-400 uppercase tracking-wider">
                {sc.customPriceRange || "Tùy chỉnh khoảng giá"}
              </span>
              <div className="flex items-center gap-2">
                <div className="relative flex-1">
                  <input
                    type="number"
                    min="0"
                    aria-label={sc.priceFrom || "Từ (VNĐ)"}
                    aria-describedby={priceError ? priceErrorId : undefined}
                    placeholder={sc.priceFrom || "Từ (VNĐ)"}
                    value={localMinPrice}
                    onChange={(e) => setLocalMinPrice(e.target.value)}
                    aria-invalid={Boolean(priceError)}
                    className={`w-full h-10 px-3.5 bg-slate-50 dark:bg-[#242424] border rounded-xl text-xs font-semibold text-slate-800 dark:text-white outline-none focus:border-[#b20a1c] focus:bg-white dark:focus:bg-[#1A1A1A] [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none transition-all ${
                      priceError
                        ? "border-red-500 dark:border-red-500"
                        : "border-border dark:border-[#3F3F3F]"
                    }`}
                  />
                </div>
                <span className="text-slate-500 dark:text-gray-500 font-bold text-xs shrink-0" aria-hidden="true">-</span>
                <div className="relative flex-1">
                  <input
                    type="number"
                    min="0"
                    aria-label={sc.priceTo || "Đến (VNĐ)"}
                    aria-describedby={priceError ? priceErrorId : undefined}
                    placeholder={sc.priceTo || "Đến (VNĐ)"}
                    value={localMaxPrice}
                    onChange={(e) => setLocalMaxPrice(e.target.value)}
                    aria-invalid={Boolean(priceError)}
                    className={`w-full h-10 px-3.5 bg-slate-50 dark:bg-[#242424] border rounded-xl text-xs font-semibold text-slate-800 dark:text-white outline-none focus:border-[#b20a1c] focus:bg-white dark:focus:bg-[#1A1A1A] [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none transition-all ${
                      priceError
                        ? "border-red-500 dark:border-red-500"
                        : "border-border dark:border-[#3F3F3F]"
                    }`}
                  />
                </div>
              </div>
              {priceError && (
                <p
                  id={priceErrorId}
                  role="alert"
                  className="text-xs font-semibold text-red-700 dark:text-red-400"
                >
                  {priceError}
                </p>
              )}
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between px-6 py-4 border-t border-border/80 dark:border-[#3F3F3F] bg-slate-50/80 dark:bg-[#1E1E1E] shrink-0">
          <button
            type="button"
            onClick={handleClear}
            className="px-4 py-2.5 text-sm font-semibold text-slate-600 dark:text-gray-400 hover:text-[#b20a1c] dark:hover:text-[#FF6B6B] hover:bg-[#FFF0F2] dark:hover:bg-rose-950/30 rounded-xl transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#b20a1c] dark:focus-visible:ring-red-400"
          >
            {sc.clear || "Xóa"}
          </button>
          <button
            type="button"
            onClick={handleApply}
            disabled={Boolean(priceError)}
            className="flex items-center gap-2 px-6 py-2.5 bg-[#b20a1c] hover:bg-[#960817] text-white text-sm font-bold rounded-xl shadow-md shadow-[#b20a1c]/15 transition-all cursor-pointer disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:bg-[#b20a1c] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#b20a1c] dark:focus-visible:ring-red-400"
          >
            <span>{sc.apply || "Áp dụng"}</span>
          </button>
        </div>
      </div>
    </div>,
    document.body
  )
}

export default ExploreCoursesFilterModal

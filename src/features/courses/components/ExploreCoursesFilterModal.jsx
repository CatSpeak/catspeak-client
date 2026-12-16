import React, { useId, useState } from "react"
import { useLanguage } from "@/shared/context/LanguageContext"
import Dropdown from "@/shared/components/ui/Dropdown"
import Label from "@/shared/components/ui/Label"
import Modal from "@/shared/components/ui/Modal"
import PillButton from "@/shared/components/ui/buttons/PillButton"
import Radio from "@/shared/components/ui/inputs/Radio"
import TextInput from "@/shared/components/ui/inputs/TextInput"
import { getExploreEnrollmentStatusOptions, getExploreLanguageOptions } from "../data/exploreFilterOptions"

const FilterDropdown = ({ label, options, value, onChange }) => (
  <div>
    <Label as="span" className="mb-1 block px-1 dark:!text-gray-200">
      {label}
    </Label>
    <Dropdown
      options={options}
      value={value}
      onChange={onChange}
      fullWidth
      ariaLabel={label}
      triggerClassName="h-14"
      roundedClass="rounded"
    />
  </div>
)

const ExploreCoursesFilterModal = ({
  open,
  onClose,
  initialEnrollmentStatus = "all",
  initialLanguage = "all",
  initialMinPrice = "",
  initialMaxPrice = "",
  isTeachers = false,
  category = isTeachers ? "teachers" : "courses",
  sortOptions,
  initialSort = "default",
  onApply,
}) => {
  const { t } = useLanguage()
  const c = t.courses || {}
  const sc = c.student || {}
  const titles = {
    courses: sc.courseFilterModalTitle || "Bộ lọc khóa học",
    classes: sc.classFilterModalTitle || "Bộ lọc lớp học",
    teachers: sc.teacherFilterModalTitle || "Bộ lọc giảng viên",
  }

  const [localEnrollmentStatus, setLocalEnrollmentStatus] = useState(
    initialEnrollmentStatus,
  )
  const [localLanguage, setLocalLanguage] = useState(initialLanguage)
  const [localMinPrice, setLocalMinPrice] = useState(initialMinPrice)
  const [localMaxPrice, setLocalMaxPrice] = useState(initialMaxPrice)
  const [localSort, setLocalSort] = useState(initialSort)
  const [wasOpen, setWasOpen] = useState(false)
  const priceRangeId = useId()
  const maxPriceId = `${priceRangeId}-to`

  // Re-sync local drafts from applied filters each time the modal is opened.
  if (open !== wasOpen) {
    setWasOpen(open)
    if (open) {
      setLocalEnrollmentStatus(initialEnrollmentStatus)
      setLocalLanguage(initialLanguage || "all")
      setLocalMinPrice(initialMinPrice)
      setLocalMaxPrice(initialMaxPrice)
      setLocalSort(initialSort)
    }
  }

  // ISS-49: validate the range before it reaches the API (400
  // INVALID_PRICE_RANGE) and block negative numbers.
  const min = Number(localMinPrice)
  const max = Number(localMaxPrice)
  const invalidPriceMessage = sc.negativePriceError || "Khoảng giá phải là số không âm."
  const minPriceError = !isTeachers && (Number.isNaN(min) || min < 0)
    ? invalidPriceMessage
    : ""
  let maxPriceError = ""
  if (!isTeachers) {
    if (Number.isNaN(max) || max < 0) {
      maxPriceError = invalidPriceMessage
    } else if (!minPriceError && localMinPrice !== "" && localMaxPrice !== "" && min > max) {
      maxPriceError = sc.invalidPriceRangeError || "Giá tối đa phải lớn hơn hoặc bằng giá tối thiểu."
    }
  }
  const hasPriceError = Boolean(minPriceError || maxPriceError)

  if (typeof document === "undefined") return null

  const enrollmentStatusOptions = getExploreEnrollmentStatusOptions(sc)
  const languageOptions = getExploreLanguageOptions(sc)

  const handlePricePreset = (minVal, maxVal) => {
    setLocalMinPrice(minVal)
    setLocalMaxPrice(maxVal)
  }

  const handleClear = () => {
    setLocalEnrollmentStatus("all")
    setLocalLanguage("all")
    setLocalMinPrice("")
    setLocalMaxPrice("")
    setLocalSort("default")
  }

  const handleApply = () => {
    if (hasPriceError) return
    onApply(
      isTeachers
        ? { language: localLanguage, sort: localSort }
        : {
            enrollmentStatus: localEnrollmentStatus,
            language: localLanguage,
            minPrice: localMinPrice,
            maxPrice: localMaxPrice,
            sort: localSort,
          },
    )
    onClose()
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={
        <h2 className="py-4 pr-1 text-2xl font-bold">
          {titles[category]}
        </h2>
      }
      fullScreenOnMobile={false}
      className="max-w-[540px]"
      headerClassName="flex shrink-0 items-center justify-between pl-4 pr-1"
      bodyClassName="px-4 space-y-4"
      footer={
        <div className="flex items-center gap-2 sm:justify-end">
          <PillButton
            className="max-sm:flex-1"
            variant="secondary"
            onClick={handleClear}
          >
            {sc.clearFilters || "Xóa bộ lọc"}
          </PillButton>
          <PillButton
            className="max-sm:flex-1"
            onClick={handleApply}
            disabled={hasPriceError}
          >
            {sc.apply || "Áp dụng"}
          </PillButton>
        </div>
      }
    >
      <FilterDropdown
        label={sc.languageLabel || "Ngôn ngữ"}
        options={languageOptions}
        value={localLanguage}
        onChange={setLocalLanguage}
      />

      <FilterDropdown
        label={
          isTeachers
            ? sc.teacherSortLabel || "Sort teachers by"
            : sc.catalogSortLabel || "Sort by"
        }
        options={sortOptions}
        value={localSort}
        onChange={setLocalSort}
      />

      {!isTeachers && (
        <>
          <FilterDropdown
            label={sc.enrollmentStatusLabel || "Trạng thái lớp học / khóa học"}
            options={enrollmentStatusOptions}
            value={localEnrollmentStatus}
            onChange={setLocalEnrollmentStatus}
          />

          {/* Price Range Filter */}
          <div role="group" aria-labelledby={priceRangeId}>
            <Label
              as="span"
              id={priceRangeId}
              className="mb-1 block px-1 dark:!text-gray-200"
            >
              {sc.priceRange || "Khoảng giá"}
            </Label>

            <div className="flex flex-col gap-1">
              {[
                { min: "", max: "", label: sc.allPrices || "Tất cả giá" },
                {
                  min: "0",
                  max: "500000",
                  label: sc.under500k || "Dưới 500.000 đ",
                },
                {
                  min: "500000",
                  max: "2000000",
                  label: sc.range500kTo2M || "500.000 – 2.000.000 đ",
                },
                {
                  min: "2000000",
                  max: "",
                  label: sc.above2M || "Trên 2.000.000 đ",
                },
              ].map(({ min, max, label }) => {
                const isSelected =
                  localMinPrice === min && localMaxPrice === max

                return (
                  <label
                    key={min + ":" + max}
                    className="flex h-14 cursor-pointer items-center gap-1 rounded bg-white pl-1 pr-4 text-base text-gray-900 first:rounded-t-xl last:rounded-b-xl hover:bg-slate-50 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-inset has-[:focus-visible]:ring-cath-red-700 dark:bg-[#303030] dark:text-white dark:hover:bg-[#3D3D3D] dark:has-[:focus-visible]:ring-cath-red-1000"
                  >
                    <input
                      className="sr-only"
                      type="radio"
                      name={priceRangeId}
                      checked={isSelected}
                      onChange={() => handlePricePreset(min, max)}
                    />
                    <Radio
                      withWrapper
                      checked={isSelected}
                      aria-hidden="true"
                      className="pointer-events-none"
                    />
                    <span>{label}</span>
                  </label>
                )
              })}
            </div>

            <div className="mt-4 flex flex-col gap-4">
              <div>
                <Label htmlFor={priceRangeId + "-from"} className="mb-1 block px-1 dark:!text-gray-200">
                  {sc.priceFrom || "Từ (VNĐ)"}
                </Label>
                <TextInput
                  id={priceRangeId + "-from"}
                  variant="rounded"
                  type="number"
                  min="0"
                  placeholder="0"
                  value={localMinPrice}
                  onChange={(e) => setLocalMinPrice(e.target.value)}
                  error={minPriceError}
                />
              </div>
              <div>
                <Label htmlFor={maxPriceId} className="mb-1 block px-1 dark:!text-gray-200">
                  {sc.priceTo || "Đến (VNĐ)"}
                </Label>
                <TextInput
                  id={maxPriceId}
                  variant="rounded"
                  type="number"
                  min="0"
                  placeholder="500000"
                  value={localMaxPrice}
                  onChange={(e) => setLocalMaxPrice(e.target.value)}
                  error={maxPriceError}
                />
              </div>
            </div>
          </div>
        </>
      )}
    </Modal>
  )
}

export default ExploreCoursesFilterModal

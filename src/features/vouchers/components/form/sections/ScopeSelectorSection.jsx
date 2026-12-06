import React, { useMemo, useState } from "react"
import { BookOpen, GraduationCap, Layers, Search } from "lucide-react"
import FluentCard from "@/shared/components/ui/FluentCard"
import { Checkbox } from "@/shared/components/ui/inputs"
import { useLanguage } from "@/shared/context/LanguageContext"
import { DISCOUNT_TYPES, SCOPE_TYPES } from "../../../constants/voucherConstants"
import { formatCurrency } from "../../../utils/voucherTransforms"

const scopeOptionClass = (active) =>
  `flex flex-1 items-start gap-2 rounded-xl border p-3 text-left transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#6E0009]/40 ${
    active
      ? "border-[#6E0009] bg-[#FFF5F5] dark:bg-[#6E0009]/20 text-[#6E0009] dark:text-[#FF8A8A]"
      : "border-[#E3BEBA] dark:border-[#3F3F3F] text-[#14171F] dark:text-gray-200 hover:border-[#6E0009]/60 dark:hover:border-[#FF8A8A]/60"
  }`

const searchInputClass =
  "w-full rounded-xl border border-[#E3BEBA] dark:border-[#3F3F3F] bg-white dark:bg-[#1A1A1A] text-[#14171F] dark:text-white py-2 pl-9 pr-3 text-sm focus:outline-none focus:ring-2 focus:ring-[#6E0009]/30 dark:focus:ring-[#FF8A8A]/30"

const toId = (entity) => entity?.id ?? entity?._id

const matchesSearch = (entity, query) => {
  const q = query.trim().toLowerCase()
  if (!q) return true
  return String(entity?.name || entity?.title || "")
    .toLowerCase()
    .includes(q)
}

const TargetMultiSelect = ({
  items,
  selectedIds,
  onToggle,
  search,
  onSearch,
  searchPlaceholder,
  emptyText,
  priceKey,
  error,
}) => {
  const filtered = useMemo(
    () => items.filter((item) => matchesSearch(item, search)),
    [items, search],
  )

  return (
    <div className="space-y-2">
      <div className="relative">
        <Search
          size={16}
          className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 dark:text-neutral-500"
          aria-hidden="true"
        />
        <input
          type="search"
          value={search}
          onChange={(event) => onSearch(event.target.value)}
          placeholder={searchPlaceholder}
          aria-label={searchPlaceholder}
          className={searchInputClass}
        />
      </div>

      <div className="max-h-56 overflow-y-auto rounded-xl border border-[#E3BEBA] dark:border-[#3F3F3F]">
        {filtered.length === 0 ? (
          <p className="px-4 py-6 text-center text-sm text-secondary dark:text-gray-300">
            {emptyText}
          </p>
        ) : (
          <ul className="divide-y divide-[#E3BEBA]/70 dark:divide-[#3F3F3F]">
            {filtered.map((item) => {
              const id = toId(item)
              const checked = selectedIds.includes(id)
              const name = item.name || item.title || `#${id}`
              const price = Number(item[priceKey] ?? item.tuitionFee ?? 0)
              return (
                <li key={id}>
                  <button
                    type="button"
                    role="checkbox"
                    aria-checked={checked}
                    onClick={() => onToggle(id)}
                    className="flex min-h-[52px] w-full items-center gap-3 px-3 py-2 text-left hover:bg-itemHover focus:outline-none focus-visible:bg-itemHover dark:hover:bg-[#272727]"
                  >
                    <Checkbox checked={checked} aria-hidden="true" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium">
                        {name}
                      </span>
                      {price > 0 && (
                        <span className="block text-xs opacity-80">
                          {formatCurrency(price)}
                        </span>
                      )}
                    </span>
                  </button>
                </li>
              )
            })}
          </ul>
        )}
      </div>

      {error && (
        <p className="text-xs font-medium text-rose-600 dark:text-rose-400">
          {error}
        </p>
      )}
    </div>
  )
}

/**
 * ScopeSelectorSection - 3-scope picker (All / Specific courses / Specific
 * classes). Shows on the bare `/workspace/vouchers/create` route and while a
 * Draft or Rejected voucher is being edited, so targets can be re-linked.
 */
export const ScopeSelectorSection = ({
  form,
  errors = {},
  onChange,
  teacherClasses = [],
  teacherCourses = [],
}) => {
  const { t } = useLanguage()
  const formT = t?.vouchers?.form || {}
  const [courseSearch, setCourseSearch] = useState("")
  const [classSearch, setClassSearch] = useState("")

  const scopeType = form.scopeType || SCOPE_TYPES.SPECIFIC_CLASSES
  const isAllScope = scopeType === SCOPE_TYPES.ALL
  const isCourseScope = scopeType === SCOPE_TYPES.SPECIFIC_COURSES
  const isClassScope = !isAllScope && !isCourseScope
  const scopeError = errors.classIds || errors.courseIds

  const courseIds = useMemo(
    () => (Array.isArray(form.courseIds) ? form.courseIds : []),
    [form.courseIds],
  )
  const classIds = useMemo(
    () => (Array.isArray(form.classIds) ? form.classIds : []),
    [form.classIds],
  )

  const lowestTuitionForCourses = React.useCallback(
    (ids) => {
      const prices = teacherClasses
        .filter((c) => ids.some((id) => String(c.courseId) === String(id)))
        .map((c) => Number(c.price ?? c.tuitionFee ?? 0))
        .filter((price) => price > 0)
      return prices.length > 0 ? Math.min(...prices) : 0
    },
    [teacherClasses],
  )

  const lowestTuitionForClasses = React.useCallback(
    (ids) => {
      const prices = teacherClasses
        .filter((c) => ids.some((id) => String(toId(c)) === String(id)))
        .map((c) => Number(c.price ?? c.tuitionFee ?? 0))
        .filter((price) => price > 0)
      return prices.length > 0 ? Math.min(...prices) : 0
    },
    [teacherClasses],
  )

  const handleScopeType = (nextScopeType) => {
    if (nextScopeType === scopeType) return
    onChange("scopeType", nextScopeType)
    onChange("lowestTuition", 0)
    if (nextScopeType === SCOPE_TYPES.SPECIFIC_COURSES) {
      onChange("classIds", [])
      onChange("discountType", DISCOUNT_TYPES.FIXED_AMOUNT)
    } else if (nextScopeType === SCOPE_TYPES.SPECIFIC_CLASSES) {
      onChange("courseIds", [])
      onChange("discountType", DISCOUNT_TYPES.PERCENTAGE)
    } else {
      onChange("courseIds", [])
      onChange("classIds", [])
    }
  }

  const toggleCourse = (id) => {
    const next = courseIds.includes(id)
      ? courseIds.filter((value) => value !== id)
      : [...courseIds, id]
    onChange("courseIds", next)
    onChange("lowestTuition", lowestTuitionForCourses(next))

    const budget = Number(form.maxBudget) || 0
    const discount = Number(form.discountValue) || 0
    if (budget > 0 && discount > 0) {
      onChange("totalUsageLimit", String(Math.floor(budget / discount)))
    }
  }

  const toggleClass = (id) => {
    const next = classIds.includes(id)
      ? classIds.filter((value) => value !== id)
      : [...classIds, id]
    onChange("classIds", next)
    onChange("lowestTuition", lowestTuitionForClasses(next))
  }

  return (
    <FluentCard className="space-y-4" data-testid="scope-selector-section">
      <div>
        <h4 className="font-bold">{formT.scopeLabel || "Phạm vi áp dụng"}</h4>
        <p className="mt-1 text-xs text-secondary dark:text-gray-300">
          {formT.scopeSelectorHint ||
            "Chọn đối tượng áp dụng cho voucher trước khi cấu hình giảm giá."}
        </p>
      </div>

      <div className="flex flex-col gap-3 sm:flex-row">
        <button
          type="button"
          aria-pressed={isAllScope}
          onClick={() => handleScopeType(SCOPE_TYPES.ALL)}
          className={scopeOptionClass(isAllScope)}
        >
          <Layers className="mt-0.5 h-5 w-5 shrink-0" />
          <span>
            <span className="block text-sm font-semibold">
              {formT.scopeAll || "Tất cả khóa học của tôi"}
            </span>
            <span className="block text-xs opacity-80">
              {formT.scopeAllDesc ||
                "Áp dụng cho mọi khóa học và lớp học của bạn."}
            </span>
          </span>
        </button>

        <button
          type="button"
          aria-pressed={isCourseScope}
          onClick={() => handleScopeType(SCOPE_TYPES.SPECIFIC_COURSES)}
          className={scopeOptionClass(isCourseScope)}
        >
          <GraduationCap className="mt-0.5 h-5 w-5 shrink-0" />
          <span>
            <span className="block text-sm font-semibold">
              {formT.scopeCourses || "Khóa học cụ thể"}
            </span>
            <span className="block text-xs opacity-80">
              {formT.scopeCoursesDesc ||
                "Áp dụng cho các khóa học được chọn."}
            </span>
          </span>
        </button>

        <button
          type="button"
          aria-pressed={isClassScope}
          onClick={() => handleScopeType(SCOPE_TYPES.SPECIFIC_CLASSES)}
          className={scopeOptionClass(isClassScope)}
        >
          <BookOpen className="mt-0.5 h-5 w-5 shrink-0" />
          <span>
            <span className="block text-sm font-semibold">
              {formT.scopeClasses || "Lớp học cụ thể"}
            </span>
            <span className="block text-xs opacity-80">
              {formT.scopeClassesDesc ||
                "Áp dụng cho các lớp học được chọn."}
            </span>
          </span>
        </button>
      </div>

      {isAllScope ? (
        <div className="rounded-xl border border-dashed border-[#E3BEBA] bg-[#FFF9F9] px-4 py-5 text-sm text-secondary dark:border-[#3F3F3F] dark:bg-[#202020] dark:text-gray-300">
          {formT.scopeAllDesc ||
            "Voucher sẽ áp dụng cho tất cả khóa học và lớp học hiện có của bạn."}
        </div>
      ) : isCourseScope ? (
        teacherCourses.length === 0 ? (
          <p className="text-sm text-secondary dark:text-gray-300">
            {formT.scopeNoCourses || "Bạn chưa có khóa học nào để áp dụng."}
          </p>
        ) : (
          <>
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm font-medium">
                {formT.scopeSelectCourse || "Chọn khóa học"}
                <span className="ml-1 text-xs font-normal text-secondary dark:text-gray-400">
                  ({courseIds.length})
                </span>
              </span>
              {courseIds.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    onChange("courseIds", [])
                    onChange("lowestTuition", 0)
                  }}
                  className="text-xs font-semibold text-cath-red-700 hover:underline dark:text-red-400"
                >
                  {formT.clearAll || "Xóa tất cả"}
                </button>
              )}
            </div>
            <TargetMultiSelect
              items={teacherCourses}
              selectedIds={courseIds}
              onToggle={toggleCourse}
              search={courseSearch}
              onSearch={setCourseSearch}
              searchPlaceholder={formT.searchCourses || "Tìm kiếm khóa học..."}
              emptyText={
                formT.noCoursesFound || "Không tìm thấy khóa học phù hợp."
              }
              priceKey="price"
              error={errors.courseIds}
            />
          </>
        )
      ) : teacherClasses.length === 0 ? (
        <p className="text-sm text-secondary dark:text-gray-300">
          {formT.scopeNoClasses || "Bạn chưa có lớp học nào để áp dụng."}
        </p>
      ) : (
        <>
          <div className="flex items-center justify-between gap-2">
            <span className="text-sm font-medium">
              {formT.scopeSelectClass || "Chọn lớp học"}
              <span className="ml-1 text-xs font-normal text-secondary dark:text-gray-400">
                ({classIds.length})
              </span>
            </span>
            {classIds.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  onChange("classIds", [])
                  onChange("lowestTuition", 0)
                }}
                className="text-xs font-semibold text-cath-red-700 hover:underline dark:text-red-400"
              >
                {formT.clearAll || "Xóa tất cả"}
              </button>
            )}
          </div>
          <TargetMultiSelect
            items={teacherClasses}
            selectedIds={classIds}
            onToggle={toggleClass}
            search={classSearch}
            onSearch={setClassSearch}
            searchPlaceholder={formT.searchClasses || "Tìm kiếm lớp học..."}
            emptyText={
              formT.noClassesFound || "Không tìm thấy lớp học phù hợp."
            }
            priceKey="price"
            error={errors.classIds}
          />
        </>
      )}

      {scopeError && isAllScope && (
        <p className="text-xs font-medium text-rose-600 dark:text-rose-400">
          {scopeError}
        </p>
      )}
    </FluentCard>
  )
}

export default ScopeSelectorSection

import React, { useMemo, useState } from "react"
import { BookOpen, GraduationCap, Layers, Search } from "lucide-react"
import { toast } from "react-hot-toast"
import Modal from "@/shared/components/ui/Modal"
import Divider from "@/shared/components/ui/Divider"
import { Checkbox } from "@/shared/components/ui/inputs"
import { PillButton } from "@/shared/components/ui/buttons"
import { LoadingSpinner } from "@/shared/components/ui/indicators"
import { useLanguage } from "@/shared/context/LanguageContext"
import {
  useGetAllClassesQuery,
  useGetAllCoursesQuery,
} from "@/store/api/coursesApi"
import { useUpdateVoucherTargetsMutation } from "../api/vouchersApi"
import { SCOPE_TYPES, SCOPE_TYPE_VALUES } from "../constants/voucherConstants"
import { formatCurrency } from "../utils/voucherTransforms"

const toId = (entity) => {
  if (entity === null || entity === undefined) return null
  if (typeof entity === "object") return entity.id ?? entity._id ?? null
  return entity
}

const normalizeScopeType = (scopeType) => {
  if (scopeType === SCOPE_TYPE_VALUES.All || scopeType === SCOPE_TYPES.ALL)
    return SCOPE_TYPE_VALUES.All
  if (
    scopeType === SCOPE_TYPE_VALUES.SpecificCourses ||
    scopeType === SCOPE_TYPES.SPECIFIC_COURSES
  )
    return SCOPE_TYPE_VALUES.SpecificCourses
  if (
    scopeType === SCOPE_TYPE_VALUES.SpecificClasses ||
    scopeType === SCOPE_TYPES.SPECIFIC_CLASSES
  )
    return SCOPE_TYPE_VALUES.SpecificClasses
  return SCOPE_TYPE_VALUES.SpecificClasses
}

const collectIds = (list) =>
  Array.isArray(list) ? list.map(toId).filter((id) => id != null) : []

const filterBySearch = (list, query, nameKeys = ["name", "title"]) => {
  const q = query.trim().toLowerCase()
  if (!q) return list
  return list.filter((item) =>
    nameKeys.some((key) => String(item?.[key] ?? "").toLowerCase().includes(q)),
  )
}

const scopeCardClass = (active) =>
  `flex flex-1 items-start gap-2 rounded-xl border p-3 text-left transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-cath-red-700/40 ${
    active
      ? "border-[#6E0009] bg-[#FFF5F5] dark:bg-[#6E0009]/20 text-[#6E0009] dark:text-[#FF8A8A]"
      : "border-[#E3BEBA] dark:border-[#3F3F3F] text-[#14171F] dark:text-gray-200 hover:border-[#6E0009]/60 dark:hover:border-[#FF8A8A]/60"
  }`

const TargetCheckboxList = ({
  items,
  selectedIds,
  onToggle,
  search,
  onSearch,
  searchPlaceholder,
  loading,
  isError,
  onRetry,
  emptyText,
  priceKey,
  t,
}) => {
  const filtered = filterBySearch(items, search)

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
          className="w-full rounded-xl border border-[#E3BEBA] bg-white py-2.5 pl-9 pr-3 text-sm text-[#14171F] focus:outline-none focus:ring-2 focus:ring-[#6E0009]/30 dark:border-[#3F3F3F] dark:bg-[#1A1A1A] dark:text-white dark:focus:ring-[#FF8A8A]/30"
        />
      </div>

      <div className="max-h-64 overflow-y-auto rounded-xl border border-border dark:border-[#3F3F3F]">
        {loading ? (
          <div className="flex items-center justify-center gap-2 py-8 text-sm text-secondary dark:text-neutral-400">
            <LoadingSpinner className="h-4 w-4" />
            <span>{t?.common?.loading || "Đang tải..."}</span>
          </div>
        ) : isError ? (
          <div
            role="alert"
            className="flex flex-col items-center gap-2 px-4 py-6 text-center text-sm text-secondary dark:text-neutral-400"
          >
            <span>{t?.vouchers?.modals?.loadError || "Không thể tải danh sách."}</span>
            <PillButton type="button" variant="secondary" onClick={onRetry}>
              {t?.vouchers?.retry || t?.retry || "Thử lại"}
            </PillButton>
          </div>
        ) : filtered.length === 0 ? (
          <p className="px-4 py-6 text-center text-sm text-secondary dark:text-neutral-400">
            {emptyText}
          </p>
        ) : (
          <ul className="divide-y divide-border dark:divide-[#3F3F3F]">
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
                    className="flex w-full min-h-[52px] items-center gap-3 px-3 py-2 text-left hover:bg-itemHover focus:outline-none focus-visible:bg-itemHover dark:hover:bg-[#272727]"
                  >
                    <Checkbox checked={checked} aria-hidden="true" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium text-gray-900 dark:text-white">
                        {name}
                      </span>
                      {price > 0 && (
                        <span className="block text-xs text-secondary dark:text-neutral-400">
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
    </div>
  )
}

/**
 * LinkVoucherTargetsModal - Re-link a Draft/Rejected voucher to all courses,
 * specific courses, or specific classes via PUT /api/vouchers/{id}/targets.
 */
const LinkVoucherTargetsModal = ({ open = false, onClose, voucher }) => {
  const { t } = useLanguage()
  const vm = t?.vouchers?.modals || {}
  const formT = t?.vouchers?.form || {}

  // The parent mounts this modal only while a voucher is selected, so the
  // initializers below hydrate exactly once per opened voucher.
  const [scopeType, setScopeType] = useState(() =>
    normalizeScopeType(voucher?.scopeType),
  )
  const [courseIds, setCourseIds] = useState(() => collectIds(voucher?.courses))
  const [classIds, setClassIds] = useState(() => collectIds(voucher?.classes))
  const [courseSearch, setCourseSearch] = useState("")
  const [classSearch, setClassSearch] = useState("")
  const [error, setError] = useState("")

  const [updateTargets, { isLoading: isSaving }] =
    useUpdateVoucherTargetsMutation()

  const {
    data: coursesData,
    isLoading: isLoadingCourses,
    isError: isCoursesError,
    refetch: refetchCourses,
  } = useGetAllCoursesQuery(
    { page: 1, pageSize: 100 },
    { skip: !open || scopeType !== SCOPE_TYPE_VALUES.SpecificCourses },
  )

  const {
    data: classesData,
    isLoading: isLoadingClasses,
    isError: isClassesError,
    refetch: refetchClasses,
  } = useGetAllClassesQuery(
    { page: 1, pageSize: 100 },
    { skip: !open || scopeType !== SCOPE_TYPE_VALUES.SpecificClasses },
  )

  const teacherCourses = useMemo(
    () => (Array.isArray(coursesData?.data) ? coursesData.data : []),
    [coursesData],
  )
  const teacherClasses = useMemo(
    () => (Array.isArray(classesData?.data) ? classesData.data : []),
    [classesData],
  )

  const toggleId = (setter) => (id) => {
    setError("")
    setter((prev) =>
      prev.includes(id) ? prev.filter((value) => value !== id) : [...prev, id],
    )
  }

  const handleSave = async () => {
    if (!voucher?.id) return
    if (scopeType === SCOPE_TYPE_VALUES.SpecificCourses && courseIds.length === 0) {
      setError(
        formT.scopeNoSelectionCourse ||
          "Vui lòng chọn ít nhất 1 khóa học hoặc chọn \"Tất cả khóa học của tôi\".",
      )
      return
    }
    if (scopeType === SCOPE_TYPE_VALUES.SpecificClasses && classIds.length === 0) {
      setError(
        formT.scopeNoSelectionClass ||
          "Vui lòng chọn ít nhất 1 lớp học hoặc chọn \"Tất cả khóa học của tôi\".",
      )
      return
    }

    try {
      await updateTargets({
        id: voucher.id,
        scopeType,
        courseIds:
          scopeType === SCOPE_TYPE_VALUES.SpecificCourses ? courseIds : [],
        classIds:
          scopeType === SCOPE_TYPE_VALUES.SpecificClasses ? classIds : [],
      }).unwrap()
      toast.success(
        vm.linkTargetsSuccess || "Đã cập nhật phạm vi áp dụng cho voucher!",
      )
      onClose?.()
    } catch (err) {
      toast.error(
        err?.data?.message ||
          err?.data?.data?.message ||
          vm.linkTargetsError ||
          "Không thể cập nhật phạm vi voucher. Vui lòng thử lại.",
      )
    }
  }

  const footer = (
    <div className="flex justify-end gap-2">
      <PillButton type="button" variant="secondary" onClick={onClose}>
        {vm.cancel || t?.cancel || "Hủy"}
      </PillButton>
      <PillButton
        type="button"
        variant="primary"
        loading={isSaving}
        disabled={isSaving}
        onClick={handleSave}
      >
        {vm.linkTargetsSave || "Lưu phạm vi"}
      </PillButton>
    </div>
  )

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={vm.linkTargetsTitle || "Liên kết khóa học / lớp học"}
      footer={footer}
      className="md:max-w-2xl"
      bodyClassName="px-4 sm:px-6 overflow-y-auto min-h-0 flex-1"
    >
      <div className="space-y-4 pb-2">
        <p className="text-sm text-secondary dark:text-neutral-400">
          {vm.linkTargetsDesc ||
            "Chọn phạm vi áp dụng mới cho voucher. Chỉ voucher ở trạng thái Bản nháp hoặc Bị từ chối và chưa sử dụng mới có thể đổi phạm vi."}
        </p>

        <div className="flex flex-col gap-3 sm:flex-row">
          <button
            type="button"
            aria-pressed={scopeType === SCOPE_TYPE_VALUES.All}
            onClick={() => setScopeType(SCOPE_TYPE_VALUES.All)}
            className={scopeCardClass(scopeType === SCOPE_TYPE_VALUES.All)}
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
            aria-pressed={scopeType === SCOPE_TYPE_VALUES.SpecificCourses}
            onClick={() => setScopeType(SCOPE_TYPE_VALUES.SpecificCourses)}
            className={scopeCardClass(
              scopeType === SCOPE_TYPE_VALUES.SpecificCourses,
            )}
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
            aria-pressed={scopeType === SCOPE_TYPE_VALUES.SpecificClasses}
            onClick={() => setScopeType(SCOPE_TYPE_VALUES.SpecificClasses)}
            className={scopeCardClass(
              scopeType === SCOPE_TYPE_VALUES.SpecificClasses,
            )}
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

        <Divider />

        {scopeType === SCOPE_TYPE_VALUES.All ? (
          <div className="rounded-xl border border-dashed border-border bg-slate-50 px-4 py-6 text-center text-sm text-secondary dark:border-[#3F3F3F] dark:bg-[#202020] dark:text-neutral-300">
            {formT.scopeAllDesc ||
              "Voucher sẽ áp dụng cho tất cả khóa học và lớp học hiện có của bạn."}
          </div>
        ) : scopeType === SCOPE_TYPE_VALUES.SpecificCourses ? (
          <TargetCheckboxList
            t={t}
            items={teacherCourses}
            selectedIds={courseIds}
            onToggle={toggleId(setCourseIds)}
            search={courseSearch}
            onSearch={setCourseSearch}
            searchPlaceholder={
              formT.searchCourses || "Tìm kiếm khóa học..."
            }
            loading={isLoadingCourses}
            isError={isCoursesError}
            onRetry={refetchCourses}
            emptyText={formT.scopeNoCourses || "Bạn chưa có khóa học nào."}
            priceKey="price"
          />
        ) : (
          <TargetCheckboxList
            t={t}
            items={teacherClasses}
            selectedIds={classIds}
            onToggle={toggleId(setClassIds)}
            search={classSearch}
            onSearch={setClassSearch}
            searchPlaceholder={formT.searchClasses || "Tìm kiếm lớp học..."}
            loading={isLoadingClasses}
            isError={isClassesError}
            onRetry={refetchClasses}
            emptyText={formT.scopeNoClasses || "Bạn chưa có lớp học nào."}
            priceKey="price"
          />
        )}

        {error && (
          <p role="alert" className="text-xs font-medium text-rose-600 dark:text-rose-400">
            {error}
          </p>
        )}
      </div>
    </Modal>
  )
}

export default LinkVoucherTargetsModal

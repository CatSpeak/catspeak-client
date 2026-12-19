import React, { useState, useEffect, useMemo } from "react"
import { useNavigate } from "react-router-dom"
import { Plus } from "lucide-react"
import { useGetVouchersQuery } from "../api/vouchersApi"
import {
  useGetCommissionTiersQuery,
  useGetCourseDetailQuery,
} from "@/store/api/coursesApi"
import VoucherTable from "./VoucherTable"
import VoucherTableSkeleton from "./VoucherTableSkeleton"
import VoucherUsagesModal from "./VoucherUsagesModal"
import {
  SingleClassVoucherNoticeModal,
  NoClassesWarningModal,
} from "./CourseVoucherNoticeModal"
import Banner from "@/shared/components/ui/Banner"
import PillButton from "@/shared/components/ui/buttons/PillButton"
import { SearchInput } from "@/shared/components/ui/inputs"
import Dropdown from "@/shared/components/ui/Dropdown"
import { useLanguage } from "@/shared/context/LanguageContext"

const formatPercent = (value) => {
  if (!Number.isFinite(value)) return ""
  return Number.isInteger(value) ? String(value) : value.toFixed(1)
}

const formatCommissionRate = (range) => {
  if (!range) return "10%"
  if (range.min === range.max) return `${formatPercent(range.min)}%`
  return `${formatPercent(range.min)}%–${formatPercent(range.max)}%`
}

/**
 * VouchersTab - Tab "Ưu đãi" for Class Detail and Course Detail pages.
 * With scope="all" it becomes the teacher's centralized voucher manager.
 */
const VouchersTab = ({ scope = "class", classId, courseId, targetId }) => {
  const { t } = useLanguage()
  const vt = useMemo(() => t.vouchers || {}, [t])
  const navigate = useNavigate()
  const [selectedVoucherForUsages, setSelectedVoucherForUsages] = useState(null)
  const [showSingleClassNoticeModal, setShowSingleClassNoticeModal] =
    useState(false)
  const [showNoClassesModal, setShowNoClassesModal] = useState(false)
  const [search, setSearch] = useState("")
  const [debouncedSearch, setDebouncedSearch] = useState("")
  const [statusFilter, setStatusFilter] = useState("all")
  const [discountTypeFilter, setDiscountTypeFilter] = useState("all")
  const [validityFilter, setValidityFilter] = useState("all")
  const [scopeFilter, setScopeFilter] = useState("all")

  const statusOptions = useMemo(
    () => [
      { value: "all", label: vt.allStatuses || "Tất cả trạng thái" },
      { value: "Active", label: vt.status?.Active || "Đang hoạt động" },
      { value: "Draft", label: vt.status?.Draft || "Bản nháp" },
      {
        value: "PendingDeposit",
        label: vt.status?.PendingDeposit || "Chờ đặt cọc",
      },
      {
        value: "PendingApproval",
        label: vt.status?.PendingApproval || "Chờ duyệt",
      },
      { value: "Expired", label: vt.status?.Expired || "Hết hạn" },
      { value: "Disabled", label: vt.status?.Disabled || "Vô hiệu hóa" },
    ],
    [vt],
  )

  const discountTypeOptions = useMemo(
    () => [
      { value: "all", label: vt.allDiscountTypes || "Tất cả loại" },
      { value: "Percentage", label: vt.table?.percent || "Phần trăm (%)" },
      { value: "FixedAmount", label: vt.table?.fixed || "Số tiền cố định (₫)" },
    ],
    [vt],
  )

  const validityOptions = useMemo(
    () => [
      {
        value: "all",
        label: vt.validityOptions?.all || "Tất cả thời gian",
      },
      {
        value: "upcoming",
        label: vt.validityOptions?.upcoming || "Sắp diễn ra",
      },
      { value: "active", label: vt.validityOptions?.active || "Đang hiệu lực" },
      { value: "expired", label: vt.validityOptions?.expired || "Đã hết hạn" },
      {
        value: "never_expired",
        label: vt.validityOptions?.never_expired || "Không giới hạn",
      },
    ],
    [vt],
  )

  const scopeOptions = useMemo(
    () => [
      { value: "all", label: vt.scopeFilterOptions?.all || "Tất cả phạm vi" },
      {
        value: "All",
        label: vt.scopeFilterOptions?.All || "Tất cả khóa học của tôi",
      },
      {
        value: "SpecificCourses",
        label: vt.scopeFilterOptions?.SpecificCourses || "Khóa học cụ thể",
      },
      {
        value: "SpecificClasses",
        label: vt.scopeFilterOptions?.SpecificClasses || "Lớp học cụ thể",
      },
    ],
    [vt],
  )

  // Dynamic platform commission rate for the revenue warning banner.
  const { data: commissionTiersRaw } = useGetCommissionTiersQuery()
  const commissionRange = useMemo(() => {
    const list = Array.isArray(commissionTiersRaw?.data)
      ? commissionTiersRaw.data
      : Array.isArray(commissionTiersRaw)
        ? commissionTiersRaw
        : []
    const percents = list
      .map((tier) => Number(tier?.commissionPercent))
      .filter((value) => Number.isFinite(value) && value >= 0)
      .map((value) => (value <= 1 ? value * 100 : value))
    if (percents.length === 0) return null
    return { min: Math.min(...percents), max: Math.max(...percents) }
  }, [commissionTiersRaw])
  const commissionLabel = formatCommissionRate(commissionRange)

  useEffect(() => {
    const handler = setTimeout(() => {
      setDebouncedSearch(search)
    }, 300)
    return () => clearTimeout(handler)
  }, [search])

  // Resolve active scope and ID
  const effectiveScope = classId ? "class" : courseId ? "course" : scope
  const effectiveClassId =
    classId || (effectiveScope === "class" ? targetId : null)
  const effectiveCourseId =
    courseId || (effectiveScope === "course" ? targetId : null)
  const isCentralList = effectiveScope === "all"

  // Query params with courseId / classId filter from backend.
  // Course/class tabs include CatSpeak + inherited vouchers so parents and
  // children all show in one clean list.
  const queryParams = useMemo(() => {
    const isClassScope = Boolean(effectiveClassId)
    const isDetailScope = Boolean(effectiveClassId || effectiveCourseId)
    return {
      page: 1,
      pageSize: 100,
      sponsorType: isDetailScope ? "all" : "Instructor",
      includeInherited: isDetailScope ? true : undefined,
      validity: validityFilter !== "all" ? validityFilter : undefined,
      classId: isClassScope ? Number(effectiveClassId) : undefined,
      courseId:
        !isClassScope && effectiveCourseId
          ? Number(effectiveCourseId)
          : undefined,
    }
  }, [effectiveCourseId, effectiveClassId, validityFilter])

  const {
    data: vouchersResponse,
    isLoading,
    isFetching,
    isError,
    refetch,
  } = useGetVouchersQuery(queryParams)

  const rawList = useMemo(() => {
    if (Array.isArray(vouchersResponse?.data)) return vouchersResponse.data
    if (Array.isArray(vouchersResponse?.items)) return vouchersResponse.items
    if (Array.isArray(vouchersResponse)) return vouchersResponse
    return []
  }, [vouchersResponse])

  // Instant in-memory client-side filter (Search, Status, DiscountType,
  // Validity, Scope) so results update without an extra network round-trip.
  const vouchersList = useMemo(() => {
    return rawList.filter((v) => {
      // 1. Search keyword filter
      if (debouncedSearch.trim()) {
        const query = debouncedSearch.trim().toLowerCase()
        const codeMatch = (v.code || "").toLowerCase().includes(query)
        const titleMatch = (v.title || "").toLowerCase().includes(query)
        if (!codeMatch && !titleMatch) return false
      }

      // 2. Status filter
      if (statusFilter !== "all") {
        if (
          v.status !== statusFilter &&
          String(v.status) !== String(statusFilter)
        ) {
          return false
        }
      }

      // 3. Discount Type filter
      if (discountTypeFilter !== "all") {
        if (
          v.discountType !== discountTypeFilter &&
          String(v.discountType) !== String(discountTypeFilter)
        ) {
          return false
        }
      }

      // 4. Validity filter is applied server-side via the `validity` query param.

      // 5. Scope filter (central /workspace/vouchers list only)
      if (scopeFilter !== "all") {
        const scopeValue = String(v.scopeType ?? "").toLowerCase()
        if (scopeValue !== String(scopeFilter).toLowerCase()) return false
      }

      return true
    })
  }, [rawList, debouncedSearch, statusFilter, discountTypeFilter, scopeFilter])

  const { data: courseDetailData } = useGetCourseDetailQuery(effectiveCourseId, {
    skip: !effectiveCourseId,
  })
  const courseClasses = useMemo(() => {
    const raw = courseDetailData?.data || courseDetailData
    return raw?.classes || []
  }, [courseDetailData])

  const courseName = useMemo(() => {
    const raw = courseDetailData?.data || courseDetailData
    return raw?.name || raw?.title || ""
  }, [courseDetailData])

  // Handle navigate to Create Voucher with class/course pre-selected
  const handleCreateVoucher = () => {
    // Centralized manager: no class/course context to pre-select.
    if (isCentralList) {
      navigate("/workspace/vouchers/create")
      return
    }

    if (
      effectiveScope === "course" ||
      (!effectiveClassId && effectiveCourseId)
    ) {
      const classList = courseClasses || []
      if (classList.length === 0) {
        setShowNoClassesModal(true)
        return
      }
      if (classList.length === 1) {
        setShowSingleClassNoticeModal(true)
        return
      }
      navigate(
        `/workspace/vouchers/create?courseId=${effectiveCourseId}&courseName=${encodeURIComponent(courseName)}`,
      )
      return
    }

    // Class context
    const params = new URLSearchParams()
    if (effectiveClassId) params.set("classId", String(effectiveClassId))
    if (effectiveCourseId) params.set("courseId", String(effectiveCourseId))
    if (courseName) params.set("courseName", courseName)
    const query = params.toString()
    navigate(`/workspace/vouchers/create${query ? `?${query}` : ""}`)
  }

  const bannerTemplate =
    vt.tabBannerRate ||
    "Voucher do bạn tạo sẽ được trừ vào doanh thu của bạn. Nền tảng vẫn thu {{rate}} trên học phí gốc."
  const bannerText = bannerTemplate.replace("{{rate}}", commissionLabel)

  return (
    <div className="space-y-4 animate-in fade-in duration-300">
      {/* ─── Revenue Warning Alert Banner (BR-VC-GV-17 & Wireframe 1) ─── */}
      <Banner variant="info">{bannerText}</Banner>

      {/* ─── Actions & Filters Bar ─── */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
        <div className="flex flex-1 flex-wrap items-center gap-2 min-w-0">
          <div className="w-full sm:w-60">
            <SearchInput
              value={search}
              onChange={setSearch}
              placeholder={vt.searchPlaceholder || "Tìm theo mã hoặc tên..."}
            />
          </div>

          <div className="w-full sm:w-auto">
            <Dropdown
              options={statusOptions}
              value={statusFilter}
              onChange={setStatusFilter}
              placeholder={vt.allStatuses || "Tất cả trạng thái"}
              triggerClassName="w-full sm:!min-w-[150px] text-xs"
              dropdownClassName="min-w-[170px]"
            />
          </div>

          <div className="w-full sm:w-auto">
            <Dropdown
              options={discountTypeOptions}
              value={discountTypeFilter}
              onChange={setDiscountTypeFilter}
              placeholder={vt.allDiscountTypes || "Tất cả loại"}
              triggerClassName="w-full sm:!min-w-[130px] text-xs"
              dropdownClassName="min-w-[160px]"
            />
          </div>

          <div className="w-full sm:w-auto">
            <Dropdown
              ariaLabel={vt.validityFilter || "Thời gian hiệu lực"}
              options={validityOptions}
              value={validityFilter}
              onChange={setValidityFilter}
              placeholder={vt.validityFilter || "Thời gian hiệu lực"}
              triggerClassName="w-full sm:!min-w-[140px] text-xs"
              dropdownClassName="min-w-[170px]"
            />
          </div>

          {isCentralList && (
            <div className="w-full sm:w-auto">
              <Dropdown
                ariaLabel={vt.scopeFilter || "Phạm vi"}
                options={scopeOptions}
                value={scopeFilter}
                onChange={setScopeFilter}
                placeholder={vt.scopeFilter || "Phạm vi"}
                triggerClassName="w-full sm:!min-w-[150px] text-xs"
                dropdownClassName="min-w-[180px]"
              />
            </div>
          )}
        </div>

        <PillButton onClick={handleCreateVoucher} startIcon={<Plus />}>
          {vt.createVoucher || "Tạo voucher mới"}
        </PillButton>
      </div>

      {/* ─── Table Content ─── */}
      {isError ? (
        <div
          role="alert"
          className="flex flex-col items-center justify-center gap-3 rounded-xl border border-red-200 bg-white px-6 py-16 text-center dark:border-red-900/50 dark:bg-[#1A1A1A]"
        >
          <p className="text-sm font-semibold text-gray-900 dark:text-white">
            {vt.errors?.loadFailed ||
              "Không thể tải danh sách voucher. Vui lòng thử lại."}
          </p>
          <PillButton onClick={() => refetch?.()}>
            {vt.retry || "Thử lại"}
          </PillButton>
        </div>
      ) : isLoading ? (
        <VoucherTableSkeleton rows={5} />
      ) : (
        <VoucherTable
          vouchers={vouchersList}
          isLoading={isLoading || isFetching}
          onRefresh={refetch}
          onViewDetails={(v) => navigate(`/workspace/vouchers/${v.id}`)}
          onViewUsages={(v) => setSelectedVoucherForUsages(v)}
          onEditDraft={(v) => navigate(`/workspace/vouchers/edit/${v.id}`)}
        />
      )}

      {/* ─── Usages History Modal ─── */}
      {selectedVoucherForUsages && (
        <VoucherUsagesModal
          voucher={selectedVoucherForUsages}
          onClose={() => setSelectedVoucherForUsages(null)}
        />
      )}

      {/* ─── Modal: Single-Class Course Notice ─── */}
      <SingleClassVoucherNoticeModal
        open={showSingleClassNoticeModal}
        onClose={() => setShowSingleClassNoticeModal(false)}
        courseId={effectiveCourseId}
        courseName={courseName}
        courseClasses={courseClasses}
      />

      {/* ─── Modal: No Classes in Course Warning ─── */}
      <NoClassesWarningModal
        open={showNoClassesModal}
        onClose={() => setShowNoClassesModal(false)}
        courseId={effectiveCourseId}
        courseName={courseName}
      />
    </div>
  )
}

export default VouchersTab

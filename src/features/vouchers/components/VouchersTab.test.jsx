// @vitest-environment happy-dom
import React, { act } from "react"
import { createRoot } from "react-dom/client"
import { beforeEach, describe, expect, it, vi } from "vitest"
import VouchersTab from "./VouchersTab"

const mocks = vi.hoisted(() => ({
  navigate: vi.fn(),
  queryArgs: [],
  error: false,
  commissionTiers: [],
}))

vi.mock("react-router-dom", async (importOriginal) => ({
  ...(await importOriginal()),
  useNavigate: () => mocks.navigate,
}))

vi.mock("@/shared/context/LanguageContext", () => ({
  useLanguage: () => ({
    t: {
      vouchers: {
        createVoucher: "Tạo voucher mới",
        allStatuses: "Tất cả trạng thái",
        allDiscountTypes: "Tất cả loại",
        validityFilter: "Thời gian hiệu lực",
        scopeFilter: "Phạm vi",
        validityOptions: {
          all: "Tất cả thời gian",
          upcoming: "Sắp diễn ra",
          active: "Đang hiệu lực",
          expired: "Đã hết hạn",
          never_expired: "Không giới hạn",
        },
        scopeFilterOptions: {
          all: "Tất cả phạm vi",
          All: "Tất cả khóa học của tôi",
          SpecificCourses: "Khóa học cụ thể",
          SpecificClasses: "Lớp học cụ thể",
        },
        tabBannerRate:
          "Nền tảng vẫn thu {{rate}} trên học phí gốc.",
      },
    },
  }),
}))

vi.mock("../api/vouchersApi", () => ({
  useGetVouchersQuery: (params) => {
    mocks.queryArgs.push(params)
    return {
      data: { data: [] },
      isLoading: false,
      isFetching: false,
      isError: mocks.error,
      refetch: vi.fn(),
    }
  },
}))

vi.mock("@/store/api/coursesApi", () => ({
  useGetCourseDetailQuery: () => ({ data: null }),
  useGetCommissionTiersQuery: () => ({ data: { data: mocks.commissionTiers } }),
}))

vi.mock("./VoucherTable", () => ({ default: () => <div data-testid="table" /> }))
vi.mock("./VoucherTableSkeleton", () => ({ default: () => null }))
vi.mock("./VoucherUsagesModal", () => ({ default: () => null }))
vi.mock("./CourseVoucherNoticeModal", () => ({
  SingleClassVoucherNoticeModal: ({ open }) =>
    open ? <div data-testid="single-class-modal" /> : null,
  NoClassesWarningModal: ({ open }) =>
    open ? <div data-testid="no-classes-modal" /> : null,
}))
vi.mock("@/shared/components/ui/Banner", () => ({
  default: ({ children }) => <div data-testid="banner">{children}</div>,
}))
vi.mock("@/shared/components/ui/buttons/PillButton", () => ({
  default: ({ children, onClick }) => (
    <button type="button" onClick={onClick}>
      {children}
    </button>
  ),
}))
vi.mock("@/shared/components/ui/inputs", () => ({
  SearchInput: () => <input />,
}))
vi.mock("@/shared/components/ui/Dropdown", () => ({
  default: ({ options = [], value, onChange, ariaLabel, placeholder }) => (
    <select
      aria-label={ariaLabel || placeholder}
      value={value}
      onChange={(event) => onChange(event.target.value)}
    >
      {options.map((option) => (
        <option key={option.value} value={option.value}>
          {option.label}
        </option>
      ))}
    </select>
  ),
}))

const render = (props = {}) => {
  const container = document.createElement("div")
  const root = createRoot(container)
  act(() => {
    root.render(<VouchersTab scope="all" {...props} />)
  })
  return container
}

const lastQuery = () => mocks.queryArgs[mocks.queryArgs.length - 1]

beforeEach(() => {
  mocks.navigate.mockClear()
  mocks.queryArgs.length = 0
  mocks.error = false
  mocks.commissionTiers = []
})

describe("ISS-22: VouchersTab all-instructor scope", () => {
  it("queries all Instructor vouchers without class/course filters", () => {
    render()

    expect(mocks.queryArgs[0]).toMatchObject({
      sponsorType: "Instructor",
      classId: undefined,
      courseId: undefined,
    })
  })

  it("includes CatSpeak and inherited vouchers on course/class detail tabs", () => {
    render({ scope: "course", courseId: 3 })

    expect(lastQuery()).toMatchObject({
      sponsorType: "all",
      includeInherited: true,
      courseId: 3,
    })
  })

  it("shows a retry state instead of the empty table copy when the vouchers API fails", () => {
    mocks.error = true
    const container = render()

    expect(container.textContent).toContain("Không thể tải danh sách voucher")
    expect(container.textContent).toContain("Thử lại")
    expect(container.querySelector('[data-testid="table"]')).toBeNull()
  })

  it("creates a voucher directly at /workspace/vouchers/create without a warning modal", () => {
    const container = render()

    expect(container.querySelector('[data-testid="no-classes-modal"]')).toBeNull()
    expect(
      container.querySelector('[data-testid="single-class-modal"]'),
    ).toBeNull()

    const createButton = [...container.querySelectorAll("button")].find(
      (button) => button.textContent.includes("Tạo voucher mới"),
    )

    act(() => {
      createButton.dispatchEvent(new MouseEvent("click", { bubbles: true }))
    })

    expect(mocks.navigate).toHaveBeenCalledWith("/workspace/vouchers/create")
  })
})

describe("BA-TASK-02: validity filter and dynamic commission banner", () => {
  it("renders the validity filter and sends the selected value to the API", () => {
    const container = render()
    const validitySelect = container.querySelector(
      'select[aria-label="Thời gian hiệu lực"]',
    )

    expect(validitySelect).toBeTruthy()
    expect(lastQuery().validity).toBeUndefined()

    act(() => {
      validitySelect.value = "expired"
      validitySelect.dispatchEvent(new Event("change", { bubbles: true }))
    })

    expect(lastQuery().validity).toBe("expired")
  })

  it("renders a scope filter only on the centralized list", () => {
    const central = render()
    expect(central.querySelector('select[aria-label="Phạm vi"]')).toBeTruthy()

    const detail = render({ scope: "class", classId: 26 })
    expect(detail.querySelector('select[aria-label="Phạm vi"]')).toBeNull()
  })

  it("replaces the hardcoded 10% banner with the backend commission range", () => {
    mocks.commissionTiers = [
      { minSlot: 1, maxSlot: 5, commissionPercent: 0.05 },
      { minSlot: 6, maxSlot: 20, commissionPercent: 0.1 },
    ]

    const container = render()

    expect(container.textContent).toContain("5%–10%")
  })

  it("falls back to 10% when commission tiers are unavailable", () => {
    const container = render()

    expect(container.textContent).toContain("10%")
  })
})

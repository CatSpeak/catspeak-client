// @vitest-environment happy-dom
import React, { act } from "react"
import { createRoot } from "react-dom/client"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import CreateClassPage from "./CreateClassPage"

globalThis.IS_REACT_ACT_ENVIRONMENT = true

const mocks = vi.hoisted(() => ({
  toastError: vi.fn(),
  createClass: vi.fn(),
}))

vi.mock("react-router-dom", async (importOriginal) => ({
  ...(await importOriginal()),
  useNavigate: () => vi.fn(),
  useLocation: () => ({ search: "", state: null }),
  useParams: () => ({}),
}))

vi.mock("@/shared/context/LanguageContext", () => ({
  useLanguage: () => ({
    language: "vi",
    t: {
      courses: {
        createClass: {
          startDate: "Thời gian bắt đầu",
          teachingSchedule: "Lịch dạy",
          chooseDays: "Chọn các ngày trong tuần",
          detailedSchedule: "Khung giờ chi tiết",
          startDateWeekdayMismatch:
            "Ngày bắt đầu phải trùng với một trong các thứ có lịch dạy đã chọn.",
          toastStartDateMismatchFirstSessionDefault:
            "Ngày bắt đầu lớp học không trùng với ngày buổi học đầu tiên.",
          days: {
            monday: { short: "T2", code: "T2", full: "Thứ Hai" },
            tuesday: { short: "T3", code: "T3", full: "Thứ Ba" },
            wednesday: { short: "T4", code: "T4", full: "Thứ Tư" },
            thursday: { short: "T5", code: "T5", full: "Thứ Năm" },
            friday: { short: "T6", code: "T6", full: "Thứ Sáu" },
            saturday: { short: "T7", code: "T7", full: "Thứ Bảy" },
            sunday: { short: "CN", code: "CN", full: "Chủ Nhật" },
          },
        },
      },
    },
  }),
}))

vi.mock("@/shared/context/ThemeContext", () => ({
  useTheme: () => ({ isDark: false, resolvedTheme: "light" }),
}))

vi.mock("@/shared/hooks/useTimezone", () => ({
  useTimezone: () => ({
    userTimeZone: "Asia/Ho_Chi_Minh",
    toIsoInZone: (d, t) => `${d}T${t || "00:00"}:00+07:00`,
    formatDate: (v) => String(v || ""),
    formatScheduleTime: (v) => String(v || ""),
    getZoneDateStr: (v) => String(v || ""),
  }),
}))

vi.mock("react-hot-toast", () => ({
  toast: { error: mocks.toastError, success: vi.fn() },
}))

vi.mock("@tinymce/tinymce-react", () => ({ Editor: () => null }))

vi.mock("@/store/api/coursesApi", () => ({
  useGetAllCoursesQuery: () => ({
    currentData: { data: [] },
    isLoading: false,
    isFetching: false,
    error: null,
    refetch: vi.fn(),
  }),
  useCreateClassMutation: () => [mocks.createClass, { isLoading: false }],
  useGetClassDetailQuery: () => ({
    currentData: undefined,
    isLoading: false,
    isFetching: false,
    error: null,
    refetch: vi.fn(),
  }),
  useUpdateClassMutation: () => [vi.fn(), { isLoading: false }],
  useDeleteClassMutation: () => [vi.fn(), { isLoading: false }],
  useGetCommissionTiersQuery: () => ({ data: [] }),
  useGetTuitionFeeConfigQuery: () => ({
    data: { baseFee: 100000, perSessionFee: 50000 },
  }),
}))

vi.mock("@/store/api/instructorApi", () => ({
  useGetInstructorProfileQuery: () => ({
    data: { languages: [{ name: "English", levels: ["A1"] }] },
  }),
}))

vi.mock("@/shared/components/ui/inputs", () => ({
  DatePicker: () => null,
  DateTimePicker: ({ dateValue, onChange, error }) => (
    <div>
      <button
        type="button"
        data-testid={`dtp-${dateValue || "empty"}`}
        aria-invalid={error ? "true" : undefined}
        onClick={() => onChange("2099-01-06", "08:00")}
      >
        pick-tuesday-2099-01-06
      </button>
    </div>
  ),
}))

vi.mock("@/shared/components/ui/Dropdown", () => ({ default: () => null }))
vi.mock("@/shared/components/ui/ConfirmationModal", () => ({ default: () => null }))
vi.mock("@/shared/components/ui/navigation/Breadcrumb", () => ({ default: () => null }))
vi.mock("@/shared/components/ui/InfoTooltip", () => ({ default: () => null }))
vi.mock("../components/ClassScheduleCalendarPreview", () => ({ default: () => null }))
vi.mock("../components/ClassCreationOptions", () => ({ default: () => null }))

let root = null

const mount = () => {
  const container = document.createElement("div")
  document.body.appendChild(container)
  root = createRoot(container)
  act(() => {
    root.render(<CreateClassPage />)
  })
  return container
}

beforeEach(() => {
  mocks.toastError.mockClear()
  mocks.createClass.mockClear()
  Element.prototype.scrollIntoView = vi.fn()
})

afterEach(() => {
  if (root) {
    act(() => root.unmount())
    root = null
  }
  document.body.innerHTML = ""
})

describe("BUG-14: CreateClassPage startDate weekday mismatch inline validation", () => {
  it("shows an inline alert beneath startDate when startDate weekday is not in checkedDays, and clears when toggled on", () => {
    const container = mount()

    // Default checkedDays has monday/wednesday/friday enabled; tuesday is off.
    // The 3rd DateTimePicker on the page is startDate (after admissionStart and admissionEnd).
    const pickers = Array.from(container.querySelectorAll('[data-testid="dtp-empty"]'))
    expect(pickers.length).toBeGreaterThanOrEqual(3)
    const startPicker = pickers[2]

    act(() => {
      startPicker.dispatchEvent(new MouseEvent("click", { bubbles: true }))
    })

    // 2099-01-06 is a Tuesday; mismatch alert must appear immediately
    const alert = container.querySelector('[role="alert"]')
    expect(alert).toBeTruthy()
    expect(alert.textContent).toContain(
      "Ngày bắt đầu phải trùng với một trong các thứ có lịch dạy đã chọn.",
    )
    expect(
      container
        .querySelector('[data-testid="dtp-2099-01-06"]')
        ?.getAttribute("aria-invalid"),
    ).toBe("true")

    // Toggle Tuesday ("T3") on -> mismatch error disappears
    const tuesdayBtn = Array.from(container.querySelectorAll("button")).find(
      (b) => b.textContent.includes("T3"),
    )
    expect(tuesdayBtn).toBeTruthy()

    act(() => {
      tuesdayBtn.dispatchEvent(new MouseEvent("click", { bubbles: true }))
    })

    expect(container.querySelector('[role="alert"]')).toBeNull()
    expect(
      container
        .querySelector('[data-testid="dtp-2099-01-06"]')
        ?.getAttribute("aria-invalid"),
    ).toBeNull()
  })

  it("blocks data:image/svg+xml upload previews and permits valid data:image/png previews with error fallback", () => {
    const OriginalFileReader = window.FileReader
    let nextResult = "data:image/svg+xml,<svg onload=alert(1)>"
    window.FileReader = class MockFileReader {
      readAsDataURL() {
        this.result = nextResult
        this.onload?.({ target: { result: nextResult } })
        this.onloadend?.()
      }
      abort() {}
    }

    try {
      const container = mount()
      const fileInput = container.querySelector('input[type="file"]')
      expect(fileInput).toBeTruthy()
      const file = new File(["fake"], "class.png", { type: "image/png" })
      Object.defineProperty(fileInput, "files", { value: [file], configurable: true })

      act(() => {
        fileInput.dispatchEvent(new Event("change", { bubbles: true }))
      })
      expect(container.querySelector('img[alt="Class thumbnail preview"]')).toBeNull()
      expect(container.innerHTML).not.toContain("data:image/svg+xml")

      nextResult = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAAB"
      act(() => {
        fileInput.dispatchEvent(new Event("change", { bubbles: true }))
      })
      const img = container.querySelector('img[alt="Class thumbnail preview"]')
      expect(img?.getAttribute("src")).toBe(nextResult)

      act(() => {
        img.dispatchEvent(new Event("error"))
      })
      expect(container.querySelector('img[alt="Class thumbnail preview"]')).toBeNull()
    } finally {
      window.FileReader = OriginalFileReader
    }
  })
})

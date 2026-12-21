// @vitest-environment happy-dom
import React, { act } from "react"
import { createRoot } from "react-dom/client"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

globalThis.IS_REACT_ACT_ENVIRONMENT = true

const state = vi.hoisted(() => ({
  isAuthenticated: false,
  templateId: "7",
  detailQuery: {},
  overviewQuery: {},
  redeemVoucher: vi.fn(),
  t: {},
  language: "vi",
}))

const navigate = vi.hoisted(() => vi.fn())
const openAuthModal = vi.hoisted(() => vi.fn())
const refetchDetail = vi.hoisted(() => vi.fn())
const refetchOverview = vi.hoisted(() => vi.fn())
const mockDetailQuery = vi.hoisted(() => vi.fn())
const mockOverviewQuery = vi.hoisted(() => vi.fn())
const mockRedeemVoucherMutation = vi.hoisted(() => vi.fn())

vi.mock("@/shared/context/LanguageContext", () => ({
  useLanguage: () => ({ t: state.t, language: state.language }),
}))

vi.mock("@/shared/context/AuthModalContext", () => ({
  useAuthModal: () => ({ openAuthModal }),
}))

vi.mock("@/features/auth", () => ({
  useAuth: () => ({ isAuthenticated: state.isAuthenticated }),
}))

vi.mock("react-router-dom", async (importOriginal) => ({
  ...(await importOriginal()),
  useNavigate: () => navigate,
  useParams: () => ({ templateId: state.templateId }),
}))

vi.mock("react-redux", () => ({
  useSelector: () => null,
}))

vi.mock("react-hot-toast", () => ({
  default: { success: vi.fn(), error: vi.fn() },
}))

vi.mock("@/shared/hooks/useSubmitLock", () => ({
  useSubmitLock: () => ({ runLocked: (fn) => fn() }),
}))

vi.mock("../api/pointApi", () => ({
  useGetVoucherTemplateDetailQuery: (...args) => mockDetailQuery(...args),
  useGetPointsOverviewQuery: (...args) => mockOverviewQuery(...args),
  useRedeemVoucherMutation: (...args) => mockRedeemVoucherMutation(...args),
}))

vi.mock("@/shared/components/ui/Modal", () => ({
  default: ({ open, children }) =>
    open ? <div role="dialog">{children}</div> : null,
}))

import VoucherDetailPage from "./VoucherDetailPage"
import { en } from "../i18n/en"
import {
  readPendingVoucherIntent,
  savePendingVoucherIntent,
} from "../utils/pendingVoucherIntent"

const baseDetail = {
  templateId: 7,
  name: "Voucher giảm 50K",
  description: "Mô tả công khai của voucher",
  benefitSummary: "Tiết kiệm 50K",
  discountType: "Fixed",
  discountValue: 50000,
  pointsRequired: 300,
  stock: 10,
  status: "Available",
  isRedeemable: true,
  notRedeemableReason: null,
  missingPoints: null,
  limitPerUser: 0,
  userRedeemedCount: 0,
  validityDays: 30,
  isNeverExpired: false,
  conditions: "Áp dụng cho tất cả khóa học",
  usageInstructions: ["Bước 1: Đến trung tâm"],
  code: "SECRET-CODE-123",
  voucherCode: "SECRET-CODE-456",
}

const detailDefaults = {
  data: baseDetail,
  isLoading: false,
  isFetching: false,
  isError: false,
  error: null,
  refetch: refetchDetail,
}

const overviewDefaults = {
  data: undefined,
  isLoading: false,
  isFetching: false,
  refetch: refetchOverview,
}

describe("VoucherDetailPage", () => {
  let container
  let root

  const renderPage = () => {
    container = document.createElement("div")
    document.body.appendChild(container)
    root = createRoot(container)
    act(() => {
      root.render(<VoucherDetailPage />)
    })
  }

  const findButtonByText = (text) =>
    [...document.querySelectorAll("button")].find(
      (button) => button.textContent.trim() === text,
    )

  const queryButtonsByText = (text) =>
    [...document.querySelectorAll("button")].filter(
      (button) => button.textContent.trim() === text,
    )

  beforeEach(() => {
    sessionStorage.clear()
    state.isAuthenticated = false
    state.templateId = "7"
    state.t = {}
    state.language = "vi"
    state.detailQuery = { ...detailDefaults }
    state.overviewQuery = { ...overviewDefaults }
    state.redeemVoucher = vi.fn().mockResolvedValue({ voucherId: "v1" })
    navigate.mockClear()
    openAuthModal.mockClear()
    refetchDetail.mockClear()
    refetchOverview.mockClear()
    mockDetailQuery.mockReset()
    mockOverviewQuery.mockReset()
    mockRedeemVoucherMutation.mockReset()
    mockDetailQuery.mockImplementation(() => state.detailQuery)
    mockOverviewQuery.mockImplementation(() => state.overviewQuery)
    mockRedeemVoucherMutation.mockImplementation(() => [state.redeemVoucher])
  })

  afterEach(() => {
    act(() => root?.unmount())
    container?.remove()
    document.body.innerHTML = ""
  })

  it.each(["abc", "0", "-1", "1.5"])(
    "shows not-found with a back action for invalid route id %s",
    (templateId) => {
      state.templateId = templateId
      state.detailQuery = { ...detailDefaults, data: undefined }
      renderPage()

      expect(document.body.textContent).toContain("Không tìm thấy ưu đãi")
      const backButtons = queryButtonsByText("Quay lại")
      expect(backButtons.length).toBeGreaterThan(0)

      act(() => {
        backButtons[0].click()
      })
      expect(navigate).toHaveBeenCalledWith("/workspace/points-and-offers")
    },
  )

  it("shows the API error state and retries via refetch only", () => {
    state.detailQuery = {
      ...detailDefaults,
      data: undefined,
      isError: true,
      error: { status: 500 },
    }
    renderPage()

    expect(document.body.textContent).toContain("Chưa tải được ưu đãi")
    const retryButton = findButtonByText("Thử lại")
    expect(retryButton).toBeTruthy()

    act(() => {
      retryButton.click()
    })

    expect(refetchDetail).toHaveBeenCalledTimes(1)
    expect(refetchOverview).not.toHaveBeenCalled()
    expect(state.redeemVoucher).not.toHaveBeenCalled()
    expect(navigate).not.toHaveBeenCalled()
  })

  it("guest sees public metadata without private codes and opens the guest login prompt", () => {
    renderPage()

    expect(document.body.textContent).toContain("Voucher giảm 50K")
    expect(document.body.textContent).toContain("Mô tả công khai của voucher")
    expect(document.body.textContent).toContain("300 điểm")
    expect(document.body.textContent).toContain("Áp dụng cho tất cả khóa học")
    expect(document.body.textContent).not.toContain("SECRET-CODE-123")
    expect(document.body.textContent).not.toContain("SECRET-CODE-456")
    expect(document.querySelector('[role="dialog"]')).toBeNull()

    const redeemButton = findButtonByText("Đổi voucher")
    expect(redeemButton).toBeTruthy()
    act(() => {
      redeemButton.click()
    })

    expect(document.body.textContent).toContain("Đăng nhập để đổi voucher")
    expect(document.body.textContent).toContain(
      "Sau khi đăng nhập, bạn sẽ quay lại voucher này.",
    )
    expect(state.redeemVoucher).not.toHaveBeenCalled()

    act(() => {
      findButtonByText("Đăng nhập").click()
    })
    expect(openAuthModal).toHaveBeenCalledWith(
      "login",
      "/workspace/points-and-offers/7",
    )
    expect(readPendingVoucherIntent()?.templateId).toBe(7)
  })

  it.each([
    ["Expired", "Hết hạn", "Ưu đãi đã hết hạn đổi"],
    ["OutOfStock", "Hết lượt", "Ưu đãi đã hết lượt đổi"],
    ["Paused", "Tạm ngừng", "Ưu đãi hiện tạm ngừng áp dụng"],
  ])(
    "shows status %s and hides the redeem button (BR-UD-23)",
    (status, statusLabel, blockedTitle) => {
      state.detailQuery = {
        ...detailDefaults,
        data: { ...baseDetail, status, isRedeemable: false },
      }
      renderPage()

      expect(document.body.textContent).toContain(statusLabel)
      expect(document.body.textContent).toContain(blockedTitle)
      expect(findButtonByText("Đổi voucher")).toBeUndefined()
    },
  )

  it("authenticated ineligible detail shows reason and missing points (BR-UD-24)", () => {
    state.isAuthenticated = true
    state.overviewQuery = { ...overviewDefaults, data: { balance: 100 } }
    state.detailQuery = {
      ...detailDefaults,
      data: {
        ...baseDetail,
        isRedeemable: false,
        notRedeemableReason: "Tài khoản chưa đủ điều kiện đổi ưu đãi này.",
        missingPoints: 200,
      },
    }
    renderPage()

    expect(document.body.textContent).toContain(
      "Tài khoản chưa đủ điều kiện đổi ưu đãi này.",
    )
    expect(document.body.textContent).toContain("Bạn còn thiếu 200 điểm.")

    const redeemButton = findButtonByText("Đổi voucher")
    expect(redeemButton).toBeTruthy()
    act(() => {
      redeemButton.click()
    })

    expect(document.body.textContent).toContain(
      "Chưa đủ điều kiện đổi voucher",
    )
    expect(document.body.textContent).toContain(
      "Tài khoản chưa đủ điều kiện đổi ưu đãi này.",
    )
    expect(state.redeemVoucher).not.toHaveBeenCalled()
  })

  it("renders all detail labels, benefit, conditions, and instructions in English with zero Vietnamese leaks", () => {
    state.isAuthenticated = true
    state.language = "en"
    state.t = en
    state.overviewQuery = { ...overviewDefaults, data: { balance: 100 } }
    state.detailQuery = {
      ...detailDefaults,
      data: {
        ...baseDetail,
        isRedeemable: false,
        isOnlyNewUser: false,
        sponsorType: "CatSpeak",
        notRedeemableReasonCode: "INSUFFICIENT_POINTS",
        notRedeemableReason: "Cần thêm 200 điểm",
        missingPoints: 200,
        targetAudienceLabel: "Tất cả học viên CatSpeak",
        benefitSummary: "Giảm 50.000 đ",
        conditions: "Áp dụng cho CatSpeak",
        usageInstructions: ["Dùng điểm để đổi"],
      },
    }
    renderPage()

    const text = document.body.textContent
    for (const english of [
      "Available",
      "Conditions & Validity",
      "How to use",
      "Eligible audience",
      "Redeem by",
      "Valid until",
      "Redemption limit",
      "Remaining stock",
      "You are 200 points short.",
      "Redeem voucher",
    ]) {
      expect(text).toContain(english)
    }

    for (const leaked of [
      "Khả dụng",
      "Điều kiện & Thời hạn",
      "Hướng dẫn sử dụng",
      "Đối tượng áp dụng",
      "Hạn đổi",
      "Hạn sử dụng",
      "Giới hạn lượt đổi",
      "Lượt còn lại",
      "Cần thêm 200 điểm",
      "Tất cả học viên CatSpeak",
      "Áp dụng cho CatSpeak",
      "Dùng điểm để đổi",
      "Đổi voucher",
      "Điểm hiện có",
    ]) {
      expect(text).not.toContain(leaked)
    }
  })

  it("renders Expired blocked reason in English when status is Expired", () => {
    state.language = "en"
    state.t = en
    state.detailQuery = {
      ...detailDefaults,
      data: {
        ...baseDetail,
        status: "Expired",
        isRedeemable: false,
        notRedeemableReasonCode: "EXPIRED",
        notRedeemableReason: "Ưu đãi đã hết hạn đổi",
      },
    }
    renderPage()

    const text = document.body.textContent
    expect(text).toContain("Expired")
    expect(text).toContain("This offer has expired")
    expect(findButtonByText("Redeem voucher")).toBeUndefined()
    expect(findButtonByText("Đổi voucher")).toBeUndefined()
    expect(text).not.toContain("Ưu đãi đã hết hạn đổi")
  })

  it("post-auth resume matching pending intent opens confirm without auto-redeeming", () => {
    state.isAuthenticated = true
    state.overviewQuery = { ...overviewDefaults, data: { balance: 1000 } }
    savePendingVoucherIntent({
      templateId: 7,
      sourcePath: "/workspace/points-and-offers/7",
      voucherTitle: baseDetail.name,
    })

    renderPage()

    expect(document.body.textContent).toContain("Xác nhận đổi")
    expect(readPendingVoucherIntent()).toBeNull()
    expect(state.redeemVoucher).not.toHaveBeenCalled()
  })
})

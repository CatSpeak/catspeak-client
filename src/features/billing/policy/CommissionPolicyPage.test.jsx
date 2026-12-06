// @vitest-environment happy-dom
import React, { act } from "react"
import { createRoot } from "react-dom/client"
import { MemoryRouter } from "react-router-dom"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

const api = vi.hoisted(() => ({
  flags: {
    isLoading: false,
    isError: false,
    error: null,
    data: null,
  },
  refetch: vi.fn(),
  cp: {
    brand: "CatSpeak",
    title: "Chính sách phí hoa hồng & phí mở lớp",
    effectiveNotice: "Áp dụng từ 01/12/2026.",
    back: "Quay lại",
    download: "Tải tài liệu chính sách",
    downloadHint: "Mở hộp thoại in để lưu PDF.",
    loading: "Đang tải chính sách...",
    errorTitle: "Không thể tải chính sách",
    errorDesc: "Đã xảy ra lỗi khi tải dữ liệu chính sách hoa hồng.",
    retry: "Thử lại",
    notFoundTitle: "Trang không tìm thấy",
    notFoundDesc: "Dữ liệu chính sách hoa hồng hiện không khả dụng.",
    backHome: "Về trang chủ",
    tiersTitle: "Bảng hoa hồng theo quy mô lớp",
    tiersIntro: "Phí mở lớp thu một lần.",
    colSlots: "Quy mô lớp (slots)",
    colOpeningFee: "Phí mở lớp",
    colCommission: "Tỷ lệ hoa hồng",
    colExample: "Ví dụ học phí 1.000.000đ (Thực nhận GV)",
    unlimited: "Không giới hạn",
    free: "Miễn phí",
    minimumTuitionTitle: "Học phí tối thiểu",
    minimumTuitionDesc: "Phí cơ bản cộng phí theo số buổi.",
    baseFeeLabel: "Phí cơ bản",
    perSessionFeeLabel: "Phí mỗi buổi học",
    minimumFormula: "Học phí tối thiểu = {{baseFee}} + ({{perSessionFee}} × số buổi)",
    sections: {
      scope: {
        title: "Phạm vi & thời điểm khấu trừ",
        body: ["Hoa hồng tính trên học phí thực thu."],
      },
      vouchers: {
        title: "Quy định tương tác với Voucher",
        body: ["Voucher CatSpeak được đối soát riêng."],
      },
      refunds: {
        title: "Hoàn tiền & đối soát thanh toán",
        body: ["Hoàn tiền toàn phần hoàn lại hoa hồng."],
      },
      tierChange: {
        title: "Lưu ý thay đổi bậc phí khi sửa lớp",
        body: ["Bậc phí theo sĩ số khi tạo lớp."],
      },
    },
    footerNote: "CatSpeak có thể cập nhật chính sách này.",
  },
}))

vi.mock("@/store/api/coursesApi", () => ({
  useGetPublicCommissionTiersQuery: () => ({
    data: api.flags.data,
    isLoading: api.flags.isLoading,
    isError: api.flags.isError,
    error: api.flags.error,
    refetch: api.refetch,
  }),
}))

vi.mock("@/shared/context/LanguageContext", () => ({
  useLanguage: () => ({
    language: "vi",
    t: { courses: { commissionPolicy: api.cp } },
  }),
}))

import CommissionPolicyPage from "../../policy/pages/CommissionPolicyPage"

const liveData = {
  tiers: [
    { id: 1, minSlot: 1, maxSlot: 6, openingFee: 0, commissionPercent: 5 },
    { id: 2, minSlot: 7, maxSlot: null, openingFee: 200000, commissionPercent: 8 },
  ],
  tuitionFeeConfig: { baseFee: 100000, perSessionFee: 50000 },
}

const findButton = (label) =>
  Array.from(document.body.querySelectorAll("button")).find((button) =>
    button.textContent.includes(label),
  )

describe("CommissionPolicyPage", () => {
  let container
  let root

  beforeEach(() => {
    globalThis.IS_REACT_ACT_ENVIRONMENT = true
    api.flags.isLoading = false
    api.flags.isError = false
    api.flags.error = null
    api.flags.data = liveData
    api.refetch.mockClear()
    document.body.innerHTML = ""
    container = document.createElement("div")
    document.body.appendChild(container)
    root = createRoot(container)
  })

  afterEach(() => {
    act(() => root.unmount())
    container.remove()
    document.body.innerHTML = ""
  })

  const renderPage = async () => {
    await act(async () => {
      root.render(
        <MemoryRouter initialEntries={["/vi/commission-policy"]}>
          <CommissionPolicyPage />
        </MemoryRouter>,
      )
    })
  }

  it("renders live commission tiers and the minimum tuition rule", async () => {
    await renderPage()

    const text = document.body.textContent
    expect(text).toContain("Chính sách phí hoa hồng & phí mở lớp")
    expect(text).toContain("1 – 6")
    expect(text).toContain("7+")
    expect(text).toContain("5%")
    expect(text).toContain("8%")
    expect(text).toContain("Miễn phí")
    // 1,000,000 with 5% commission leaves 950,000 for the teacher.
    expect(text).toContain("950.000")
    // 1,000,000 with 8% commission leaves 920,000 for the teacher.
    expect(text).toContain("920.000")
    expect(text).toContain("Học phí tối thiểu")
    expect(text).toContain("100.000")
    expect(text).toContain("50.000")
    expect(text).toContain("Phạm vi & thời điểm khấu trừ")
    expect(text).toContain("Quy định tương tác với Voucher")
    expect(text).toContain("Hoàn tiền & đối soát thanh toán")
    expect(text).toContain("Lưu ý thay đổi bậc phí khi sửa lớp")
  })

  it("shows a retry card for network/server errors", async () => {
    api.flags.isError = true
    api.flags.error = { status: 500 }
    await renderPage()

    expect(document.body.textContent).toContain("Không thể tải chính sách")
    const retry = findButton("Thử lại")
    expect(retry).toBeTruthy()
    await act(async () => {
      retry.click()
    })
    expect(api.refetch).toHaveBeenCalledTimes(1)
  })

  it('shows the "Trang không tìm thấy" state for a 404 response', async () => {
    api.flags.isError = true
    api.flags.error = { status: 404 }
    await renderPage()

    expect(document.body.textContent).toContain("Trang không tìm thấy")
    const homeLink = Array.from(document.body.querySelectorAll("a")).find(
      (link) => link.textContent.includes("Về trang chủ"),
    )
    expect(homeLink).toBeTruthy()
    expect(homeLink.getAttribute("href")).toBe("/")
  })

  it('shows the "Trang không tìm thấy" state when the policy payload is empty', async () => {
    api.flags.data = { tiers: [], tuitionFeeConfig: null }
    await renderPage()

    expect(document.body.textContent).toContain("Trang không tìm thấy")
  })

  it("exports a printable document through the browser print dialog", async () => {
    const print = vi.fn()
    const originalPrint = window.print
    window.print = print
    try {
      await renderPage()
      const download = findButton("Tải tài liệu chính sách")
      expect(download).toBeTruthy()
      await act(async () => {
        download.click()
      })
      expect(print).toHaveBeenCalledTimes(1)
    } finally {
      window.print = originalPrint
    }
  })
})

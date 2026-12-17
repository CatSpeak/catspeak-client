// @vitest-environment happy-dom
import React, { act } from "react"
import { createRoot } from "react-dom/client"
import { renderToStaticMarkup } from "react-dom/server"
import { Provider } from "react-redux"
import { MemoryRouter } from "react-router-dom"
import { afterEach, describe, expect, it, vi } from "vitest"
import { createBillingTestStore } from "@/features/billing/test/billingTestUtils"
import CourseTable from "./CourseTable"
import ClassTable from "./ClassTable"
import BulletinBoardTable from "./lecture-hall/components/ui/BulletinBoardTable"
import TeachingTasksTable from "./assignments/TeachingTasksTable"
import AssignmentSubmissionsTable from "./assignments/submissions/AssignmentSubmissionsTable"
import VoucherTable from "@/features/vouchers/components/VoucherTable"
import VoucherStatusBadge from "@/features/vouchers/components/VoucherStatusBadge"
import DataTable from "@/shared/components/ui/DataTable"

globalThis.IS_REACT_ACT_ENVIRONMENT = true

let root = null

afterEach(() => {
  if (root) {
    act(() => root.unmount())
    root = null
  }
  document.body.innerHTML = ""
})

vi.mock("@/shared/context/LanguageContext", () => ({
  useLanguage: () => ({ t: { courses: {}, vouchers: {} }, language: "vi" }),
}))

vi.mock("@/shared/hooks/useTimezone", () => ({
  useTimezone: () => ({
    formatDate: () => "01/09/2026",
    formatTime: () => "10:00",
    formatScheduleTime: () => "19:00",
    formatRelative: () => "1 giờ trước",
  }),
}))

vi.mock("@/store/api/userApi", () => ({
  useGetPublicProfileQuery: () => ({ data: null }),
}))

vi.mock("@/features/vouchers/api/vouchersApi", () => ({
  useStopVoucherMutation: () => [vi.fn(), { isLoading: false }],
  useDeleteVoucherMutation: () => [vi.fn(), { isLoading: false }],
  useUpdateVoucherTargetsMutation: () => [vi.fn(), { isLoading: false }],
}))

describe("M3A Desktop 1280px tables fit container without excess clipping", () => {
  it("CourseTable uses compact min-w-[780px] and >= 4.5:1 level badges", () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <CourseTable
          t={{ courses: {} }}
          courses={[
            {
              id: 1,
              title: "HSK 2 Complete",
              level: "HSK 2",
              status: "ACTIVE",
              price: "500.000đ",
              studentCount: 12,
            },
          ]}
        />
      </MemoryRouter>,
    )

    expect(html).toContain("min-w-[780px]")
    expect(html).toContain("bg-amber-100 text-amber-900")
  })

  it("ClassTable uses compact min-w-[820px] and >= 4.5:1 level badges", () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <ClassTable
          t={{ courses: {} }}
          classes={[
            {
              id: 2,
              title: "Class A",
              classTitle: "Class A",
              courseTitle: "HSK 2",
              level: "HSK 2",
              status: "TEACHING",
              price: "0đ",
              isFree: true,
              studentCount: 5,
            },
          ]}
        />
      </MemoryRouter>,
    )

    expect(html).toContain("min-w-[820px]")
    expect(html).toContain("bg-amber-100 text-amber-900")
  })

  it("BulletinBoardTable uses compact min-w-[790px] and preserves layout only", () => {
    const html = renderToStaticMarkup(
      <BulletinBoardTable
        posts={[]}
        dict={{}}
        language="vi"
        isStudent={false}
        onRowClick={vi.fn()}
        onAction={vi.fn()}
      />,
    )

    expect(html).toContain("min-w-[790px]")
    expect(html).toContain("Ghim")
  })

  it("TeachingTasksTable uses compact min-w-[780px]", () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <TeachingTasksTable
          tasks={[
            {
              id: 10,
              classId: 2,
              className: "IELTS Speaking",
              taskName: "Essay 1",
              pendingCount: 3,
              totalCount: 10,
              submittedCount: 7,
              deadlineUtc: "2026-09-10T10:00:00Z",
            },
          ]}
        />
      </MemoryRouter>,
    )

    expect(html).toContain("min-w-[780px]")
  })

  it("AssignmentSubmissionsTable pins the action column in light/dark and reserves FAB clearance", () => {
    const html = renderToStaticMarkup(
      <AssignmentSubmissionsTable
        students={[
          {
            id: 21,
            name: "Nguyen Minh Anh",
            status: "Submitted",
            score: 8,
            submittedAt: "2026-09-01T10:00:00Z",
          },
        ]}
        qg={{}}
        submissionStatusOptions={[]}
        submittedTimeOptions={[]}
        gradingStatusOptions={[]}
        scoreOptions={[]}
        openColumnFilter={null}
        setOpenColumnFilter={vi.fn()}
      />,
    )

    expect(html).toContain("overflow-x-auto")
    expect(html).toContain("sticky right-0")
    expect(html).toContain("bg-gray-50 dark:bg-[#222222]")
    expect(html).toContain("bg-white dark:bg-[#1A1A1A]")
    expect(html).toContain("pl-3.5 pr-12")
    expect(html).toContain("min-w-[128px]")
    expect(html).toContain("pb-24")
  })

  it("VoucherTable + DataTable enable overflow-x-auto and nowrap status header; VoucherStatusBadge maps numeric 1..9", () => {
    const container = document.createElement("div")
    document.body.appendChild(container)
    root = createRoot(container)

    act(() => {
      root.render(
        <Provider store={createBillingTestStore()}>
          <MemoryRouter>
            <VoucherTable
              vouchers={[
                {
                  id: 5,
                  code: "CAT50",
                  discountType: "Fixed",
                  discountValue: 50000,
                  status: 3,
                  startDate: "2026-09-01T00:00:00Z",
                  endDate: "2026-09-30T00:00:00Z",
                },
              ]}
            />
          </MemoryRouter>
        </Provider>,
      )
    })

    const html = container.innerHTML
    expect(html).toContain("overflow-x-auto")
    expect(html).toContain("min-w-[140px] whitespace-nowrap")

    const numericBadgeHtml = renderToStaticMarkup(<VoucherStatusBadge status={3} />)
    expect(numericBadgeHtml).toContain("whitespace-nowrap shrink-0")
    expect(numericBadgeHtml).not.toContain(">3<")

    const tableHtml = renderToStaticMarkup(
      <DataTable
        columns={[{ key: "name", label: "Name" }]}
        data={[{ id: 1, name: "Row 1" }]}
      />,
    )
    expect(tableHtml).toContain("overflow-x-auto")
  })
})

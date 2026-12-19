// @vitest-environment happy-dom
import React from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { describe, expect, it, vi } from "vitest"
import MobileSubmissionsFilterModal from "./MobileSubmissionsFilterModal"

describe("MobileSubmissionsFilterModal dark mode contrast & Tailwind v3 backdrop", () => {
  it("uses dark:bg-[#B20514] text-white on active filter badge and backdrop-blur-sm", () => {
    const html = renderToStaticMarkup(
      <MobileSubmissionsFilterModal
        isOpen
        onClose={vi.fn()}
        qg={{ filterModalTitle: "Bộ lọc", submissionStatus: "Trạng thái", gradingStatus: "Chấm", score: "Điểm" }}
        submissionStatusFilter="submitted"
        onSelectSubmissionStatus={vi.fn()}
        gradingStatusFilter="all"
        onSelectGradingStatus={vi.fn()}
        scoreFilter="all"
        onSelectScore={vi.fn()}
        submissionStatusOptions={[{ value: "all", label: "All" }, { value: "submitted", label: "Submitted" }]}
        gradingStatusOptions={[{ value: "all", label: "All" }]}
        scoreOptions={[{ value: "all", label: "All" }]}
        onReset={vi.fn()}
      />,
    )

    expect(html).toContain("dark:bg-[#B20514] text-white")
    expect(html).not.toContain("dark:bg-[#FF6B6B] text-white")
    expect(html).toContain("backdrop-blur-sm")
    expect(html).not.toContain("backdrop-blur-xs")
  })
})

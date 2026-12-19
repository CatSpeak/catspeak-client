// @vitest-environment happy-dom
import React from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { describe, expect, it, vi } from "vitest"
import CourseTabs from "./CourseTabs"

describe("M3A CourseTabs mobile 390px responsiveness & accessibility", () => {
  it("uses compact mobile spacing, shrink-0 buttons, aria-pressed, and focus-visible rings", () => {
    const html = renderToStaticMarkup(
      <CourseTabs
        activeTab="courses"
        onChange={vi.fn()}
        tabs={[
          { value: "courses", label: "Khóa học", badge: 3 },
          { value: "classes", label: "Lớp học" },
        ]}
      />,
    )

    expect(html).toContain("gap-3 sm:gap-6")
    expect(html).toContain("text-xs sm:text-sm")
    expect(html).toContain("min-w-0 flex-1")
    expect(html).toContain("shrink-0")
    expect(html).toContain('aria-pressed="true"')
    expect(html).toContain('aria-pressed="false"')
    expect(html).toContain("focus-visible:ring-2")
  })
})

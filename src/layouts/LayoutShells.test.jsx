// @vitest-environment happy-dom
import React from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { MemoryRouter, Route, Routes } from "react-router-dom"
import { describe, expect, it, vi } from "vitest"
import WorkspaceLayout from "@/features/workspace/layouts/WorkspaceLayout"
import UserPagesLayout from "@/features/user/layouts/UserPagesLayout"

vi.mock("@/features/courses/components/RoleSwitcher", () => ({
  useRoleOverride: () => ({
    isTeacher: true,
    isRoleResolved: true,
    isLoading: false,
    error: null,
    retry: vi.fn(),
  }),
}))

describe("M3A LayoutShells horizontal gutters and dark surface", () => {
  it("applies responsive horizontal gutters and FAB bottom clearance in WorkspaceLayout", () => {
    const html = renderToStaticMarkup(
      <MemoryRouter initialEntries={["/workspace/courses"]}>
        <Routes>
          <Route path="/workspace/*" element={<WorkspaceLayout />}>
            <Route path="courses" element={<div>workspace-content</div>} />
          </Route>
        </Routes>
      </MemoryRouter>,
    )

    expect(html).toContain("px-4 sm:px-6")
    expect(html).toContain("py-4 sm:py-6")
    expect(html).toContain("pb-24")
    expect(html).toContain("workspace-content")
  })

  it("applies dark:#0F0F0F surface and consistent gutters in UserPagesLayout", () => {
    const html = renderToStaticMarkup(
      <MemoryRouter initialEntries={["/profile"]}>
        <Routes>
          <Route path="/profile" element={<UserPagesLayout />}>
            <Route index element={<div>user-content</div>} />
          </Route>
        </Routes>
      </MemoryRouter>,
    )

    expect(html).toContain("dark:bg-[#0F0F0F]")
    expect(html).toContain("px-4 sm:px-6")
    expect(html).toContain("py-4 sm:py-6")
    expect(html).toContain("pb-24")
    expect(html).toContain("user-content")
  })
})

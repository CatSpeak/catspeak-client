// @vitest-environment happy-dom
import React from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { createMemoryRouter, RouterProvider } from "react-router-dom"
import { afterEach, describe, expect, it, vi } from "vitest"
import WorkspaceLayout from "./WorkspaceLayout"

const roleState = vi.hoisted(() => ({
  isTeacher: false,
  isRoleResolved: true,
  isLoading: false,
  error: null,
  retry: vi.fn(),
}))

vi.mock("@/features/courses/components/RoleSwitcher", () => ({
  useRoleOverride: () => roleState,
}))

vi.mock("@/shared/context/LanguageContext", () => ({
  useLanguage: () => ({ t: {} }),
}))

vi.mock("@/shared/pages", () => ({
  PageNotFound: () => <div>page-not-found</div>,
}))

const renderWorkspacePath = (initialEntry) => {
  const router = createMemoryRouter(
    [
      {
        path: "/workspace",
        element: <WorkspaceLayout />,
        children: [
          {
            path: "courses/schedule",
            element: <div>schedule-redirect-outlet</div>,
          },
          {
            path: "courses",
            element: <div>teacher-only-outlet</div>,
          },
          {
            path: "courses/*",
            element: <div>teacher-only-outlet</div>,
          },
        ],
      },
    ],
    { initialEntries: [initialEntry] },
  )

  return renderToStaticMarkup(<RouterProvider router={router} />)
}

describe("WorkspaceLayout course schedule redirect access", () => {
  afterEach(() => {
    roleState.isTeacher = false
    roleState.isRoleResolved = true
    roleState.isLoading = false
    roleState.error = null
  })

  it("allows /workspace/courses/schedule with or without trailing slash for Students/Guests", () => {
    for (const path of [
      "/workspace/courses/schedule",
      "/workspace/courses/schedule/",
    ]) {
      const html = renderWorkspacePath(path)
      expect(html).toContain("schedule-redirect-outlet")
      expect(html).not.toContain("page-not-found")
    }
  })

  it("keeps all other /workspace/courses/* routes blocked for non-Teachers", () => {
    for (const path of [
      "/workspace/courses",
      "/workspace/courses/123",
      "/workspace/courses/schedule/extra",
    ]) {
      const html = renderWorkspacePath(path)
      expect(html).toContain("page-not-found")
      expect(html).not.toContain("teacher-only-outlet")
    }
  })
})

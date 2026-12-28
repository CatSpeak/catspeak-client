import React from "react"
import { Outlet, useLocation, useMatches } from "react-router-dom"
import { useRoleOverride } from "@/features/courses/components/RoleSwitcher"
import { PageNotFound } from "@/shared/pages"
import { LoadingSpinner } from "@/shared/components/ui/indicators"

import { useLanguage } from "@/shared/context/LanguageContext"

const TEACHER_ONLY_PREFIXES = [
  "/workspace/courses",
  "/workspace/classes",
  "/workspace/analytics",
  "/workspace/trust-score",
  "/workspace/teaching-tasks",
  "/workspace/vouchers",
  "/workspace/materials",
  "/workspace/events/create",
]

const PUBLIC_WORKSPACE_REDIRECT_PATHS = new Set(["/workspace/courses/schedule"])

const WorkspaceLayout = () => {
  const { isTeacher, isRoleResolved, isLoading, error, retry } =
    useRoleOverride()
  const location = useLocation()
  const matches = useMatches()
  const isFlush = matches.some((match) => match.handle?.flush)
  const { t } = useLanguage()
  const ui = t?.courses?.workspaceUi || {}

  const normalizedPath = location.pathname.replace(/\/+$/, "") || "/"
  const isTeacherOnlyPath =
    !PUBLIC_WORKSPACE_REDIRECT_PATHS.has(normalizedPath) &&
    TEACHER_ONLY_PREFIXES.some(
      (prefix) =>
        normalizedPath === prefix || normalizedPath.startsWith(`${prefix}/`),
    )

  if (isTeacherOnlyPath) {
    if (isLoading) {
      return (
        <div className="flex min-h-[240px] items-center justify-center">
          <LoadingSpinner />
        </div>
      )
    }
    if (!isRoleResolved && error) {
      return (
        <div
          role="alert"
          className="flex min-h-[240px] flex-col items-center justify-center gap-3 px-4 text-center"
        >
          <p className="text-sm font-medium text-slate-600 dark:text-neutral-300">
            {ui.roleLoadError ||
              "Không thể tải vai trò tài khoản. Vui lòng thử lại."}
          </p>
          <button
            type="button"
            onClick={retry}
            className="rounded-full border border-[#990011] px-4 py-2 text-sm font-semibold text-[#990011] transition-colors hover:bg-red-50 dark:border-[#FF6B6B] dark:text-[#FF6B6B] dark:hover:bg-red-950/30"
          >
            {ui.retry || "Thử lại"}
          </button>
        </div>
      )
    }
    // Fail-closed: an unresolved role never grants access to teacher routes.
    if (!isRoleResolved || !isTeacher) {
      return <PageNotFound />
    }
  }

  return (
    <div className="flex-1 h-full overflow-x-clip flex flex-col bg-primaryBg dark:bg-[#0F0F0F] relative">
      <div
        className={`mx-auto w-full min-w-0 flex-1 flex flex-col ${
          isFlush ? "" : "px-4 sm:px-6 py-4 sm:py-6 pb-24"
        }`}
      >
        <Outlet />
      </div>
    </div>
  )
}

export default WorkspaceLayout

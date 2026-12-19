import React from "react"
import { RefreshCw, GraduationCap, ArrowRightLeft } from "lucide-react"
import { useLanguage } from "@/shared/context/LanguageContext"
import Breadcrumb from "@/shared/components/ui/navigation/Breadcrumb"
import { useRoleOverride } from "@/features/courses/components/RoleSwitcher"

const LearnerDashboardHeader = ({ onRefresh, isRefreshing }) => {
  const { t } = useLanguage()
  const d = t.courses?.learnerDashboardHeader || {}
  const { isTeacherProfile, switchRole, isSwitching } = useRoleOverride()

  const breadcrumbItems = [
    { label: d.home, href: "/" },
    { label: d.workspace, href: "/workspace" },
    { label: d.dashboard, href: "/workspace/dashboard" },
  ]

  return (
    <header className="mb-6 flex flex-col gap-3">
      {/* Breadcrumb */}
      <Breadcrumb items={breadcrumbItems} />

      {/* Title & Action Row */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="h-11 w-11 rounded-xl bg-gradient-to-br from-[#72000D] to-[#B80514] flex items-center justify-center text-white shadow-sm shrink-0">
            <GraduationCap className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-xl sm:text-2xl font-bold text-[#14171F] dark:text-white tracking-tight">
              {d.title}
            </h1>
            <p className="text-xs sm:text-sm text-[#6E788C] dark:text-neutral-400 mt-0.5">
              {d.subtitle}
            </p>
          </div>
        </div>

        {/* Header Actions */}
        <div className="flex items-center gap-2 self-start sm:self-auto">
          {/* Dual-role switcher button for Teachers in student view */}
          {isTeacherProfile && (
            <button
              type="button"
              disabled={isSwitching}
              onClick={() => switchRole("Teacher")}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-[#72000D] dark:text-red-400 bg-white dark:bg-[#242424] border border-[#DEE0E5] dark:border-[#3F3F3F] hover:border-[#72000D] dark:hover:border-red-400 rounded-lg shadow-sm transition-colors cursor-pointer"
              title={d.switchToTeacherWorkspace}
            >
              <ArrowRightLeft className={`w-3.5 h-3.5 ${isSwitching ? "animate-spin" : ""}`} />
              <span className="hidden sm:inline">{d.teacherWorkspace}</span>
            </button>
          )}

          {/* Refresh Action */}
          <button
            type="button"
            onClick={onRefresh}
            disabled={isRefreshing}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-[#14171F] dark:text-neutral-200 bg-white dark:bg-[#242424] border border-[#DEE0E5] dark:border-[#3F3F3F] hover:bg-gray-50 dark:hover:bg-[#2C2C2C] rounded-lg shadow-sm transition-colors cursor-pointer"
            aria-label={d.refreshDashboard}
          >
            <RefreshCw className={`w-3.5 h-3.5 text-[#6E788C] dark:text-neutral-400 ${isRefreshing ? "animate-spin" : ""}`} />
            <span>{d.refresh}</span>
          </button>
        </div>
      </div>
    </header>
  )
}

export default LearnerDashboardHeader

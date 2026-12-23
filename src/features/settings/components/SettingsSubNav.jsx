import React from "react"
import { NavLink, useLocation } from "react-router-dom"
import { GraduationCap, SlidersHorizontal, User } from "lucide-react"
import { useAuth } from "@/features/auth"
import { useLanguage } from "@/shared/context/LanguageContext"
import {
  SETTINGS_PAGE_SINGLE_COL,
  SETTINGS_PAGE_WIDE_COL,
} from "@/shared/constants/settingsTokens"

const SETTINGS_TABS = [
  {
    key: "account",
    to: "/setting/account",
    labelKey: "accountInfo",
    icon: User,
    requiresAuth: true,
  },
  {
    key: "instructor",
    to: "/setting/instructor",
    labelKey: "instructor",
    icon: GraduationCap,
    requiresAuth: true,
  },
  {
    key: "system",
    to: "/setting/system",
    labelKey: "systemConfig",
    icon: SlidersHorizontal,
    requiresAuth: false,
  },
]

const tabClassName = ({ isActive }) =>
  `whitespace-nowrap shrink-0 inline-flex items-center gap-2 min-h-[44px] sm:min-h-[40px] rounded-lg px-3.5 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#990011]/30 dark:focus-visible:ring-red-400/40 ${
    isActive
      ? "border border-[#990011]/20 bg-[#990011]/10 text-[#990011] dark:border-red-400/30 dark:bg-red-500/15 dark:text-red-300"
      : "text-[#475467] hover:bg-gray-200/70 hover:text-[#101828] dark:text-neutral-300 dark:hover:bg-[#242424] dark:hover:text-white"
  }`

const SettingsSubNav = () => {
  const { isAuthenticated } = useAuth()
  const { t } = useLanguage()
  const { pathname } = useLocation()
  const containerClass = pathname.startsWith("/setting/instructor")
    ? SETTINGS_PAGE_WIDE_COL
    : SETTINGS_PAGE_SINGLE_COL

  // Fail-closed: guests only see the public system settings tab.
  const visibleTabs =
    isAuthenticated === true
      ? SETTINGS_TABS
      : SETTINGS_TABS.filter((tab) => !tab.requiresAuth)

  return (
    <nav
      aria-label={t.nav?.settings || "Settings"}
      className={`mb-5 w-full ${containerClass}`}
    >
      <div className="inline-flex w-fit max-w-full flex-wrap items-center gap-1.5 rounded-xl border border-gray-200/80 bg-white/80 p-1 dark:border-[#2A2A2A] dark:bg-[#1A1A1A]">
        {visibleTabs.map(({ key, to, labelKey, icon }) => {
          const Icon = icon
          const label = t.nav?.[labelKey] || labelKey
          return (
            <NavLink key={key} to={to} className={tabClassName}>
              <Icon size={16} aria-hidden="true" />
              <span>{label}</span>
            </NavLink>
          )
        })}
      </div>
    </nav>
  )
}

export default SettingsSubNav
export { SettingsSubNav }

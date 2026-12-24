import React from "react"
import { NavLink } from "react-router-dom"
import { GraduationCap, SlidersHorizontal, User } from "lucide-react"
import { useAuth } from "@/features/auth"
import { useLanguage } from "@/shared/context/LanguageContext"
import PageTitle from "@/shared/components/ui/PageTitle"
import { SETTINGS_PAGE_CONTAINER } from "@/shared/constants/settingsTokens"
import { useSetSettingsHeaderSlot } from "../context/SettingsHeaderContext"

const SETTINGS_TABS = [
  {
    key: "account",
    to: "/setting/account",
    labelKey: "accountInfo",
    icon: User,
  },
  {
    key: "instructor",
    to: "/setting/instructor",
    labelKey: "instructor",
    icon: GraduationCap,
  },
  {
    key: "system",
    to: "/setting/system",
    labelKey: "systemConfig",
    icon: SlidersHorizontal,
  },
]

const tabClassName = ({ isActive }) =>
  `whitespace-nowrap shrink-0 inline-flex items-center gap-2 min-h-[44px] py-2.5 px-1 border-b-2 text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#990011]/30 dark:focus-visible:ring-red-400/40 rounded-t-md ${
    isActive
      ? "border-[#990011] text-[#990011] font-semibold dark:border-red-400 dark:text-red-300"
      : "border-transparent font-medium text-[#475467] hover:text-[#101828] hover:border-gray-300 dark:text-neutral-400 dark:hover:text-neutral-100 dark:hover:border-neutral-600"
  }`

const SettingsSubNav = () => {
  const { isAuthenticated } = useAuth()
  const { t } = useLanguage()
  const setSlotEl = useSetSettingsHeaderSlot()
  const containerClass = SETTINGS_PAGE_CONTAINER

  // Fail-closed: guests only see the anchored System Settings header (no redundant single tab).
  if (isAuthenticated !== true) {
    return (
      <header
        className={`mb-6 w-full ${containerClass} border-b border-gray-200 dark:border-[#2E2E2E] pb-4`}
      >
        <PageTitle>{t.nav?.systemConfig || "Thiết lập hệ thống"}</PageTitle>
      </header>
    )
  }

  return (
    <header className={`mb-6 w-full ${containerClass}`}>
      <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
        <PageTitle>{t.nav?.settings || "Cài đặt"}</PageTitle>
        <div ref={setSlotEl} className="shrink-0 empty:hidden" />
      </div>

      <nav
        aria-label={t.nav?.settings || "Settings"}
        className="w-full border-b border-gray-200 dark:border-[#2E2E2E]"
      >
        <div className="flex items-center gap-4 sm:gap-6 overflow-x-auto -mb-px [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {SETTINGS_TABS.map(({ key, to, labelKey, icon }) => {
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
    </header>
  )
}

export default SettingsSubNav
export { SettingsSubNav }

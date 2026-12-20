import React from "react"
import { Link, useLocation } from "react-router-dom"
import { LogIn, UserRound } from "lucide-react"
import Avatar from "@/shared/components/ui/Avatar"
import { getUserAvatarUrl, getUserDisplayName } from "@/shared/utils/userIdentity"
import { useLanguage } from "@/shared/context/LanguageContext"
import { useAuthModal } from "@/shared/context/AuthModalContext"
import { useAuth } from "@/features/auth"
import { useGetProfileQuery } from "@/store/api/authApi"
import { useGetUserProfileQuery } from "@/store/api/userApi"
import { useRoleOverride } from "@/features/courses/components/RoleSwitcher"
import { useSidebarBadges } from "../hooks/useSidebarBadges"

const normalizePath = (path) => path.replace(/^\/(?:zh|en|vi|ja)(?=\/|$)/, "")

const SidebarAccountCard = () => {
  const { pathname } = useLocation()
  const { t } = useLanguage()
  const { isAuthenticated, user: authUser } = useAuth()
  const { isTeacher } = useRoleOverride()
  const { openAuthModal } = useAuthModal()
  const { isPro, isOnline } = useSidebarBadges({ isAuthenticated, isTeacher })
  const { data: accountProfileResponse } = useGetProfileQuery(undefined, {
    skip: !isAuthenticated,
  })
  const { data: userProfileResponse } = useGetUserProfileQuery(undefined, {
    skip: !isAuthenticated,
  })

  const nav = t.nav || {}

  if (!isAuthenticated) {
    return (
      <div
        data-testid="sidebar-account-card"
        data-variant="guest"
        className="mx-3 my-3 rounded-2xl border border-border bg-white p-3 dark:border-darkBorder dark:bg-[#151515]"
      >
        <div className="flex items-center gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-neutral-100 text-neutral-500 dark:bg-[#272727] dark:text-neutral-400">
            <UserRound size={20} strokeWidth={1.6} />
          </span>
          <span className="min-w-0 flex-1 truncate text-sm font-semibold text-gray-900 dark:text-white">
            {nav.guest || "Khách"}
          </span>
        </div>
        <button
          type="button"
          onClick={() => openAuthModal?.("login", pathname)}
          className="mt-3 inline-flex h-9 w-full items-center justify-center gap-2 rounded-full bg-[#990011] px-4 text-sm font-bold text-white transition-colors hover:bg-[#80000e] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#990011]/40 dark:bg-[#b20a1c] dark:hover:bg-[#c9182b]"
        >
          <LogIn size={16} />
          {nav.login || t.workspaceGuest?.login || "Đăng nhập"}
        </button>
      </div>
    )
  }

  const accountProfile =
    accountProfileResponse?.data ?? accountProfileResponse ?? null
  const detailedProfile =
    userProfileResponse?.data ?? userProfileResponse ?? null
  const authAccountId = authUser?.accountId ?? authUser?.id ?? authUser?.userId
  const matchesAuthAccount = (candidate) => {
    if (!candidate || typeof candidate !== "object") return false
    const candidateId = candidate.accountId ?? candidate.id ?? candidate.userId
    if (authAccountId == null || candidateId == null) return true
    return String(candidateId) === String(authAccountId)
  }
  const user = {
    ...(authUser ?? {}),
    ...(matchesAuthAccount(accountProfile) ? accountProfile : {}),
    ...(matchesAuthAccount(detailedProfile) ? detailedProfile : {}),
  }

  const accountId = user?.accountId ?? user?.id ?? user?.userId ?? ""
  const displayName = getUserDisplayName(user, nav.account || "User")
  const avatarUrl = getUserAvatarUrl(user)
  const profilePath = accountId
    ? `/workspace/profile/${accountId}`
    : "/workspace/profile"
  const isProfileActive = normalizePath(pathname).startsWith("/workspace/profile")
  const isTeacherView =
    isTeacher === true ||
    (isTeacher == null && user?.accountType === "Teacher")
  const roleLabel = isTeacherView
    ? nav.roleTeacher || "Giáo viên"
    : nav.roleStudent || "Học viên"

  return (
    <Link
      to={profilePath}
      data-testid="sidebar-account-card"
      data-variant="authenticated"
      aria-current={isProfileActive ? "page" : undefined}
      className={`mx-2 my-3 flex items-center gap-3 rounded-2xl px-2 py-2 no-underline transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-cath-red-700/40 ${
        isProfileActive
          ? "bg-itemActive text-gray-900 dark:bg-[#272727] dark:text-white"
          : "text-gray-900 hover:bg-neutral-100 dark:text-white dark:hover:bg-[#272727]"
      }`}
    >
      <span className="relative inline-flex shrink-0">
        <Avatar
          size={40}
          src={avatarUrl}
          name={displayName}
          alt={displayName}
          clickable={false}
          hoverScale={false}
          isTeacher={isTeacherView}
        />
        {isOnline && (
          <span
            data-testid="sidebar-online-dot"
            aria-label={nav.online || "Online"}
            className="absolute bottom-0 right-0 h-3 w-3 rounded-full border-2 border-white bg-emerald-500 dark:border-[#0F0F0F]"
          />
        )}
      </span>

      <span className="flex min-w-0 flex-1 flex-col">
        <span className="flex min-w-0 items-center gap-2">
          <span className="truncate text-sm font-semibold">{displayName}</span>
          {isPro && (
            <span
              data-testid="sidebar-pro-badge"
              className="shrink-0 rounded-full bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold uppercase leading-none tracking-wide text-amber-700 dark:bg-amber-500/20 dark:text-amber-300"
            >
              {nav.proBadge || "PRO"}
            </span>
          )}
        </span>
        <span className="truncate text-xs text-gray-500 dark:text-neutral-400">
          {roleLabel}
        </span>
      </span>
    </Link>
  )
}

export default SidebarAccountCard

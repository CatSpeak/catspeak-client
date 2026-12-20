/* eslint-disable react-refresh/only-export-components */
import React, { useEffect, useState } from "react"
import { Link, useSearchParams } from "react-router-dom"
import { ChevronRight } from "lucide-react"
import { useAuth } from "@/features/auth"
import { useLanguage } from "@/shared/context/LanguageContext"
import { useGetExploreTeacherDetailQuery } from "@/store/api/exploreTeachersApi"
import ProfileMaterialsTab from "@/features/profile/components/ProfileMaterialsTab"
import CompletedClass from "@/features/profile/components/CompletedClass"
import TeacherProfileHeader from "./TeacherProfileHeader"
import TeacherOverviewTab from "./TeacherOverviewTab"
import TeacherHomeTab from "./TeacherHomeTab"
import TeacherCoursesTab from "./TeacherCoursesTab"
import TeacherFriendsTab from "./TeacherFriendsTab"

export const TEACHER_PROFILE_TABS = ["overview", "home", "courses", "friends"]

const TEACHER_PROFILE_TAB_ALIASES = {
  posts: "home",
  activity: "home",
}

export const resolveTeacherProfileTab = (searchParams) => {
  const requested = searchParams?.get?.("tab")
  const normalized = TEACHER_PROFILE_TAB_ALIASES[requested] || requested
  return TEACHER_PROFILE_TABS.includes(normalized) ? normalized : "overview"
}

const TeacherProfileView = ({
  slugOrId,
  showBreadcrumbs = true,
  accountIdOverride = null,
  isOwnProfileOverride = null,
}) => {
  const { t } = useLanguage()
  const { user: authUser, isAuthenticated } = useAuth()
  const [searchParams, setSearchParams] = useSearchParams()

  const {
    data: response,
    isLoading,
    isError,
    refetch,
  } = useGetExploreTeacherDetailQuery(slugOrId, { skip: !slugOrId })

  // Navigating from a friend card to another teacher keeps the previous
  // scroll position; start each teacher profile at the top.
  useEffect(() => {
    if (typeof window !== "undefined" && typeof window.scrollTo === "function") {
      window.scrollTo(0, 0)
    }
  }, [slugOrId])

  const teacher = response?.data ?? response ?? null
  const authAccountId = authUser?.accountId ?? authUser?.id
  const authSourceAccountId = authUser?.sourceAccountId
  const rawTeacherAccountId = teacher?.accountId

  const derivedIsOwnProfile =
    Boolean(isAuthenticated && (accountIdOverride || rawTeacherAccountId)) &&
    (
      (accountIdOverride != null &&
        Number(authAccountId) === Number(accountIdOverride)) ||
      (rawTeacherAccountId != null &&
        Number(authAccountId) === Number(rawTeacherAccountId)) ||
      (authSourceAccountId != null &&
        rawTeacherAccountId != null &&
        authUser?.accountType === "Teacher" &&
        Number(authSourceAccountId) === Number(rawTeacherAccountId))
    )

  const isOwnProfile =
    typeof isOwnProfileOverride === "boolean"
      ? isOwnProfileOverride && Boolean(isAuthenticated)
      : derivedIsOwnProfile

  const socialAccountId =
    accountIdOverride ??
    (isOwnProfile && authUser?.accountType === "Teacher" && authAccountId != null
      ? Number(authAccountId)
      : rawTeacherAccountId)

  const activeTab = resolveTeacherProfileTab(searchParams)
  const sharedMaterialToken = searchParams.get("sharedMaterialToken")
  const [hasMaterialSession, setHasMaterialSession] = useState(
    Boolean(sharedMaterialToken),
  )
  const [prevMaterialToken, setPrevMaterialToken] = useState(sharedMaterialToken)

  if (sharedMaterialToken !== prevMaterialToken) {
    setPrevMaterialToken(sharedMaterialToken)
    if (sharedMaterialToken) setHasMaterialSession(true)
  }

  const handleTabChange = (nextTab) => {
    if (!TEACHER_PROFILE_TABS.includes(nextTab)) return
    const nextParams = new URLSearchParams(searchParams)
    nextParams.set("tab", nextTab)
    // Push (not replace) so browser Back/Forward walk through the 4 tabs.
    setSearchParams(nextParams)
  }

  if (isLoading) {
    return (
      <div className="min-h-[60vh] bg-[#F8F9FA] px-4 py-8 dark:bg-[#121212] sm:px-6 lg:px-8">
        <div className="mx-auto flex max-w-6xl animate-pulse flex-col gap-6">
          <div className="h-4 w-48 rounded bg-slate-200 dark:bg-[#2A2A2A]" />
          <div className="h-80 rounded-2xl border border-slate-200 bg-white dark:border-[#3F3F3F] dark:bg-[#1A1A1A]" />
          <div className="h-48 rounded-2xl border border-slate-200 bg-white dark:border-[#3F3F3F] dark:bg-[#1A1A1A]" />
        </div>
      </div>
    )
  }

  if (isError || !teacher) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center bg-[#F8F9FA] px-4 dark:bg-[#121212]">
        <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm dark:border-[#3F3F3F] dark:bg-[#1A1A1A]">
          <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-red-50 text-2xl font-bold text-red-600 dark:bg-red-950/40 dark:text-[#FF6B6B]">
            !
          </div>
          <h2 className="mb-2 text-xl font-black text-slate-900 dark:text-white">
            {t?.profile?.teacherProfile?.notFound || "Không tìm thấy giảng viên"}
          </h2>
          <p className="mb-6 text-sm text-slate-500 dark:text-gray-400">
            {t?.profile?.teacherProfile?.notFoundDesc ||
              "Giảng viên bạn đang tìm kiếm không tồn tại hoặc đã ngừng hoạt động."}
          </p>
          <div className="flex justify-center gap-3">
            <button
              type="button"
              onClick={() => refetch()}
              className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 dark:border-[#3F3F3F] dark:text-gray-300 dark:hover:bg-[#222222]"
            >
              {t?.profile?.teacherProfile?.retry || "Thử lại"}
            </button>
            <Link
              to="/explore-courses"
              className="rounded-xl bg-[#990011] px-4 py-2 text-xs font-bold text-white transition-colors hover:bg-[#80000e] dark:bg-[#B20514]"
            >
              {t?.profile?.teacherProfile?.backToExplore || "Khám phá khóa học"}
            </Link>
          </div>
        </div>
      </div>
    )
  }

  const tabs = [
    { id: "overview", label: t?.profile?.teacherProfile?.tabs?.overview || "Tổng quan" },
    { id: "home", label: t?.profile?.teacherProfile?.tabs?.home || "Nhà" },
    { id: "courses", label: t?.profile?.teacherProfile?.tabs?.courses || "Khoá học" },
    { id: "friends", label: t?.profile?.teacherProfile?.tabs?.friends || "Bạn bè" },
  ]

  return (
    <div className="min-h-screen bg-[#F6F7F8] pb-16 dark:bg-[#121212]">
      {showBreadcrumbs && (
        <div className="mx-auto max-w-6xl px-4 pb-4 pt-6 sm:px-6">
          <nav className="flex select-none items-center gap-2 text-xs font-medium text-slate-500 dark:text-gray-400">
            <Link to="/" className="transition-colors hover:text-slate-900 dark:hover:text-white">
              {t?.profile?.teacherProfile?.home || "Trang chủ"}
            </Link>
            <ChevronRight size={13} className="shrink-0 text-slate-400" />
            <Link
              to="/explore-courses?type=teachers"
              className="transition-colors hover:text-slate-900 dark:hover:text-white"
            >
              {t?.profile?.teacherProfile?.teachers || "Giảng viên"}
            </Link>
            <ChevronRight size={13} className="shrink-0 text-slate-400" />
            <span className="truncate font-bold text-[#990011] dark:text-[#FF6B6B]">
              {teacher.fullName ||
                t?.profile?.teacherProfile?.defaultTeacherName ||
                t?.courses?.student?.defaultTeacherHeadline ||
                "Giảng viên"}
            </span>
          </nav>
        </div>
      )}

      <div className="mx-auto flex max-w-6xl flex-col gap-6 px-4 pt-6 sm:px-6">
        <TeacherProfileHeader teacher={teacher} t={t} isOwnProfile={isOwnProfile} />

        <div
          role="tablist"
          className="flex items-center gap-2 overflow-x-auto border-b border-slate-200 dark:border-[#2E2E2E]"
        >
          {tabs.map((tab) => {
            const isActive = activeTab === tab.id
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => handleTabChange(tab.id)}
                className={`relative flex-1 whitespace-nowrap px-4 py-3.5 text-sm font-bold transition-colors ${
                  isActive
                    ? "text-[#990011] dark:text-[#FF6B6B]"
                    : "text-slate-500 hover:text-slate-800 dark:text-gray-400 dark:hover:text-white"
                }`}
              >
                {tab.label}
                {isActive && (
                  <span className="absolute inset-x-0 bottom-0 h-[3px] rounded-t-full bg-[#990011] dark:bg-[#FF6B6B]" />
                )}
              </button>
            )
          })}
        </div>

        {activeTab === "overview" && (
          <TeacherOverviewTab
            teacher={teacher}
            slugOrId={slugOrId}
            isOwnProfile={isOwnProfile}
            t={t}
          />
        )}

        {activeTab === "home" && (
          <TeacherHomeTab
            teacherAccountId={socialAccountId}
            isOwnProfile={isOwnProfile}
            onNavigateToFriends={() => {
              handleTabChange("friends")
            }}
          />
        )}

        {activeTab === "courses" && (
          <div className="flex flex-col gap-8">
            <TeacherCoursesTab
              slugOrId={slugOrId}
              isOwnProfile={isOwnProfile}
              t={t}
            />
            <CompletedClass
              targetAccountId={socialAccountId}
              isOwnProfile={isOwnProfile}
            />
          </div>
        )}

        {activeTab === "friends" && (
          <TeacherFriendsTab
            teacherAccountId={socialAccountId}
            isOwnProfile={isOwnProfile}
            t={t}
          />
        )}

        {/* Q7: keep shared-material deep links working without adding a 5th tab. */}
        {hasMaterialSession && (
          <div className="hidden">
            <ProfileMaterialsTab
              targetAccountId={socialAccountId}
              isOwnProfile={isOwnProfile}
            />
          </div>
        )}
      </div>
    </div>
  )
}

export default TeacherProfileView

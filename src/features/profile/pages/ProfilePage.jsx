/* eslint-disable react-refresh/only-export-components */
import React, { useState, useEffect } from "react"
import {
  useParams,
  useNavigate,
  useLocation,
  useSearchParams,
} from "react-router-dom"
import { useAuth } from "@/features/auth"
import { useLanguage } from "@/shared/context/LanguageContext"
import { useGetPublicProfileQuery } from "@/store/api/userApi"
import { useGetFriendshipCountsQuery } from "../../../store/api/social/friendshipApi"

import SocialProfileHeader from "../components/SocialProfileHeader"
import Tabs, { TabContent } from "@/shared/components/ui/navigation/Tabs"
import FluentAnimation from "@/shared/components/ui/animations/FluentAnimation"
import { LoadingSpinner } from "@/shared/components/ui/indicators"
import ProfilePageSkeleton from "../components/ProfilePageSkeleton"
import ProfileHomeTab from "../components/ProfileHomeTab"
import ProfileMediaTab from "../components/ProfileMediaTab"
import ProfileFriendsTab from "../components/ProfileFriendsTab"
import ProfileMaterialsTab from "../components/ProfileMaterialsTab"
import CompletedClass from "../components/CompletedClass"
import SavedPostsPage from "./SavedPostsPage"
import useRoleOverride from "@/features/courses/components/RoleSwitcher"
import TeacherProfileView from "@/features/courses/components/teacher-profile/TeacherProfileView"

export const PROFILE_TAB_ALIASES = {
  home: "home",
  posts: "home",
  activity: "home",
  friends: "friends",
  media: "media",
  savedPosts: "savedPosts",
  documents: "documents",
  completedClass: "completedClass",
}

/**
 * ISS-13: resolves the active profile tab from the URL. A shared material
 * token always opens the documents tab, and legacy tab names
 * ("posts"/"activity") fall back to "home" (the post timeline).
 */
export const resolveProfileTab = (
  searchParams,
  { allowDocuments = true, allowSavedPosts = true } = {},
) => {
  if (searchParams.get("sharedMaterialToken")) return "documents"
  const resolved = PROFILE_TAB_ALIASES[searchParams.get("tab")] || "home"
  // ISS-15: students have no personal material library, so ?tab=documents
  // falls back to the home timeline instead of an empty documents pane.
  if (resolved === "documents" && !allowDocuments) return "home"
  if (resolved === "savedPosts" && !allowSavedPosts) return "home"
  return resolved
}

const ProfilePage = () => {
  const { user, isAuthenticated } = useAuth()
  const { t } = useLanguage()
  const navigate = useNavigate()
  const location = useLocation()
  const { accountId: urlAccountId } = useParams()
  // ISS-15: personal materials belong to an approved Teacher profile, so the
  // documents tab only makes sense on another user's profile or as a teacher.
  const { isTeacher, isTeacherProfile } = useRoleOverride()

  // Since URL params are strings, ensure we convert accountId to number for comparison
  const targetAccountId = urlAccountId
    ? parseInt(urlAccountId, 10)
    : user?.accountId
  const isOwnProfile =
    !urlAccountId || parseInt(urlAccountId, 10) === user?.accountId
  const canShowDocumentsTab =
    !isOwnProfile || Boolean(isTeacher && isTeacherProfile)
  const canShowSavedPostsTab = isOwnProfile

  useEffect(() => {
    if (!urlAccountId && user?.accountId) {
      navigate(`/workspace/profile/${user.accountId}${location.search}`, {
        replace: true,
      })
    }
  }, [urlAccountId, user, navigate, location.search])

  // Single centralized query for social profile (/api/Account/{id})
  const { data: publicProfileResponse, isLoading } = useGetPublicProfileQuery(
    targetAccountId,
    { skip: !targetAccountId },
  )

  const profile = publicProfileResponse?.data ?? publicProfileResponse ?? null

  // Lightweight counts for header badges. Lists are lazy-loaded inside ProfileFriendsTab.
  const {
    data: countsResponse,
    isError: isCountsError,
    refetch: refetchCounts,
  } = useGetFriendshipCountsQuery(
    targetAccountId,
    {
      skip: !targetAccountId,
      refetchOnFocus: true,
      refetchOnReconnect: true,
      refetchOnMountOrArgChange: true,
    },
  )

  const counts = countsResponse?.data ?? countsResponse ?? null
  const friendsCount = isCountsError ? "—" : counts?.friends ?? counts?.Friends ?? 0
  const followersCount = isCountsError ? "—" : counts?.followers ?? counts?.Followers ?? 0
  const friendsBadge = !isCountsError && friendsCount > 0 ? friendsCount.toString() : null

  const [searchParams, setSearchParams] = useSearchParams()
  // R1-1: track the tab query and the shared-material token separately. When
  // ProfileMaterialsTab finishes and removes the token, the removed token must
  // NOT pull the active tab from "documents" back to "home" (that would unmount
  // the tab and kill the material modal that was just opened).
  const tabParam = searchParams.get("tab")
  const currentToken = searchParams.get("sharedMaterialToken")
  const initialTab = resolveProfileTab(searchParams, {
    allowDocuments: canShowDocumentsTab,
    allowSavedPosts: canShowSavedPostsTab,
  })

  const [activeTab, setActiveTab] = useState(initialTab)
  const [friendsSubTab, setFriendsSubTab] = useState(null)

  // Render-time sync avoids an extra effect pass.
  const [prevTabParam, setPrevTabParam] = useState(tabParam)
  const [prevToken, setPrevToken] = useState(currentToken)
  const [prevCanShowDocuments, setPrevCanShowDocuments] = useState(
    canShowDocumentsTab,
  )
  const [prevCanShowSavedPosts, setPrevCanShowSavedPosts] = useState(
    canShowSavedPostsTab,
  )

  // A newly seen (truthy) token always opens the documents tab.
  if (currentToken !== prevToken) {
    setPrevToken(currentToken)
    if (currentToken) {
      setActiveTab("documents")
    }
    // currentToken === null: keep the current tab untouched.
  }

  // Only an actual ?tab= change updates the active tab (posts/activity → home).
  if (tabParam !== prevTabParam) {
    setPrevTabParam(tabParam)
    setActiveTab(
      resolveProfileTab(searchParams, {
        allowDocuments: canShowDocumentsTab,
        allowSavedPosts: canShowSavedPostsTab,
      }),
    )
  }

  // Teacher capability resolves asynchronously; keep a documents deep link
  // working once it does, and drop a hidden documents tab when it goes away.
  if (canShowDocumentsTab !== prevCanShowDocuments) {
    setPrevCanShowDocuments(canShowDocumentsTab)
    if (canShowDocumentsTab) {
      const resolved = resolveProfileTab(searchParams, {
        allowDocuments: true,
      })
      if (resolved === "documents" && !currentToken) {
        setActiveTab("documents")
      }
    } else if (activeTab === "documents" && !currentToken) {
      setActiveTab("home")
    }
  }

  if (canShowSavedPostsTab !== prevCanShowSavedPosts) {
    setPrevCanShowSavedPosts(canShowSavedPostsTab)
    if (canShowSavedPostsTab) {
      if (searchParams.get("tab") === "savedPosts" && !currentToken) {
        setActiveTab("savedPosts")
      }
    } else if (activeTab === "savedPosts") {
      setActiveTab("home")
    }
  }

  const handleTabChange = (nextTab) => {
    setActiveTab(nextTab)
    const nextParams = new URLSearchParams(searchParams)
    nextParams.set("tab", nextTab)
    if (nextTab !== "documents") nextParams.delete("sharedMaterialToken")
    setSearchParams(nextParams, { replace: true })
  }

  if (isLoading) return <ProfilePageSkeleton />

  // Q1: a Teacher account renders the unified 4-tab TeacherProfileView on both
  // /workspace/profile/:accountId and /explore/teachers/:slugOrId.
  if (
    targetAccountId &&
    Boolean(profile?.isTeacher || profile?.accountType === "Teacher")
  ) {
    return (
      <TeacherProfileView
        slugOrId={profile?.teacherSlug || String(targetAccountId)}
        showBreadcrumbs={false}
      />
    )
  }

  // ISS-78: never flash an empty own-profile ("U" avatar) while the auth user
  // is still being hydrated from `/Account/profile`.
  if (isAuthenticated && !urlAccountId && !user?.accountId) {
    return (
      <div className="flex min-h-[300px] w-full items-center justify-center">
        <LoadingSpinner />
      </div>
    )
  }

  const tabs = [
    { id: "home", label: t.profile?.tabs?.home || "Nhà" },
    {
      id: "friends",
      label: t.profile?.tabs?.friends || "Bạn bè",
      badge: friendsBadge,
    },
    { id: "media", label: t.profile?.tabs?.media || "Video/Ảnh" },
    ...(canShowSavedPostsTab
      ? [
          {
            id: "savedPosts",
            label: t.profile?.tabs?.savedPosts || "Đã lưu",
          },
        ]
      : []),
    ...(canShowDocumentsTab
      ? [{ id: "documents", label: t.profile?.tabs?.documents || "Tài liệu" }]
      : []),
    {
      id: "completedClass",
      label: t.profile?.tabs?.completedClass || "Lớp học đã hoàn thành",
    },
  ]

  return (
    <FluentAnimation
      duration={0.28}
      direction="up"
      distance={12}
      className="pb-4 w-full min-h-[calc(100vh-70px)] bg-primaryBg dark:bg-[#0F0F0F]"
    >
      <div className="w-full max-w-[1200px] mx-auto flex flex-col min-w-0 relative z-10">
        {/* Top Header Section */}
        <SocialProfileHeader
          profile={profile}
          t={t}
          targetAccountId={targetAccountId}
          isOwnProfile={isOwnProfile}
          friendsCount={friendsCount}
          followersCount={followersCount}
        />

        {isCountsError && (
          <div
            role="alert"
            className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-200 dark:border-amber-900/50 bg-amber-50 dark:bg-amber-950/30 px-4 py-2.5 text-sm text-amber-800 dark:text-amber-300"
          >
            <span>
              {t.profile?.friends?.countsError || "Không thể tải số liệu bạn bè."}
            </span>
            <button
              type="button"
              onClick={() => refetchCounts()}
              className="rounded-full border border-amber-300 dark:border-amber-800 px-3 py-1 text-xs font-semibold hover:bg-amber-100 dark:hover:bg-amber-900/40"
            >
              {t.profile?.friends?.retry || t.common?.retry || "Thử lại"}
            </button>
          </div>
        )}

        {/* Tab Navigation */}
        <Tabs
          tabs={tabs}
          activeTab={activeTab}
          onChange={handleTabChange}
          fullWidth={false}
          className="overflow-x-auto scrollbar-hidden mb-4"
        />

        {/* Tab Content with M3 Motion Transition */}
        <TabContent
          activeTab={activeTab}
          tabs={tabs}
          className="w-full"
        >
          {activeTab === "home" && (
            <ProfileHomeTab
              targetAccountId={targetAccountId}
              isOwnProfile={isOwnProfile}
              onNavigateToFriends={(sub) => {
                setFriendsSubTab(sub)
                handleTabChange("friends")
              }}
            />
          )}
          {activeTab === "media" && (
            <ProfileMediaTab
              targetAccountId={targetAccountId}
              isOwnProfile={isOwnProfile}
            />
          )}
          {activeTab === "savedPosts" && canShowSavedPostsTab && (
            <SavedPostsPage />
          )}
          {activeTab === "friends" && (
            <ProfileFriendsTab
              targetAccountId={targetAccountId}
              isOwnProfile={isOwnProfile}
              defaultSubTab={friendsSubTab}
            />
          )}
          {activeTab === "documents" && (
            // ISS-73 / R1-1: this stays mounted while a sharedMaterialToken is
            // being resolved, even when the tab itself is hidden for students.
            <ProfileMaterialsTab
              targetAccountId={targetAccountId}
              isOwnProfile={isOwnProfile}
            />
          )}
          {activeTab === "completedClass" && (
            <CompletedClass
              targetAccountId={targetAccountId}
              isOwnProfile={isOwnProfile}
            />
          )}
        </TabContent>
      </div>
    </FluentAnimation>
  )
}

export default ProfilePage

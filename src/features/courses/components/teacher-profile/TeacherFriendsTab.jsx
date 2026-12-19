import React, { useContext, useEffect, useMemo, useRef, useState } from "react"
import { useLocation, useNavigate } from "react-router-dom"
import toast from "react-hot-toast"
import { Check, Loader2, Search, X } from "lucide-react"
import { useAuth } from "@/features/auth"
import AuthModalContext from "@/shared/context/AuthModalContext"
import {
  useFollowUserMutation,
  useGetFollowersQuery,
  useGetFollowingQuery,
  useGetFriendsQuery,
  useGetFriendshipCountsQuery,
  useGetPendingFriendRequestsQuery,
  useRespondFriendRequestMutation,
  useUnfollowUserMutation,
} from "@/store/api/social/friendshipApi"
import TeacherFriendCard from "./TeacherFriendCard"
import FriendRequestsModal from "./FriendRequestsModal"
import FilterSelect from "../FilterSelect"
import { getSafeMediaUrl } from "@/shared/utils/imageUtils"

const SafeFriendImage = ({ src, alt, className, fallback = null }) => {
  const safeSrc = getSafeMediaUrl(src)
  const [failedSrc, setFailedSrc] = useState(null)
  const imgError = Boolean(safeSrc) && failedSrc === safeSrc

  if (safeSrc && !imgError) {
    return (
      <img
        src={safeSrc}
        alt={alt}
        onError={() => setFailedSrc(safeSrc)}
        className={className}
      />
    )
  }

  return fallback
}

const RELATION_TABS = ["friends", "following", "followers"]
const PAGE_SIZE = 12

const TeacherFriendsTab = ({ teacherAccountId, isOwnProfile, t }) => {
  const { isAuthenticated, user: authUser } = useAuth()
  const location = useLocation()
  const navigate = useNavigate()
  const authModalCtx = useContext(AuthModalContext)

  const [searchInput, setSearchInput] = useState("")
  const [searchKeyword, setSearchKeyword] = useState("")
  const [relation, setRelation] = useState("friends")
  const [role, setRole] = useState("all")
  const [page, setPage] = useState(1)
  const [isRequestsModalOpen, setIsRequestsModalOpen] = useState(false)
  const [pendingRequestIds, setPendingRequestIds] = useState(() => new Set())
  const [handledRequestIds, setHandledRequestIds] = useState(() => new Set())
  const [followPendingIds, setFollowPendingIds] = useState(() => new Set())
  const sentinelRef = useRef(null)

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setSearchKeyword(searchInput.trim().replace(/\s+/g, " "))
    }, 300)
    return () => window.clearTimeout(timer)
  }, [searchInput])

  useEffect(() => {
    setPage(1)
  }, [searchKeyword, relation, role])

  const isTeacherFilter =
    role === "teacher" ? true : role === "student" ? false : undefined

  const listArg = {
    accountId: teacherAccountId,
    searchKeyword,
    isTeacher: isTeacherFilter,
    page,
    pageSize: PAGE_SIZE,
  }

  const friendsQuery = useGetFriendsQuery(listArg, {
    skip: !teacherAccountId || relation !== "friends",
  })
  const followingQuery = useGetFollowingQuery(listArg, {
    skip: !teacherAccountId || relation !== "following",
  })
  const followersQuery = useGetFollowersQuery(listArg, {
    skip: !teacherAccountId || relation !== "followers",
  })

  const activeQuery =
    relation === "following"
      ? followingQuery
      : relation === "followers"
        ? followersQuery
        : friendsQuery

  const users = activeQuery.data?.data || []
  const total = activeQuery.data?.total ?? users.length
  const hasMore =
    activeQuery.data?.hasMore ?? (users.length > 0 && users.length < total)

  const { data: countsResponse } = useGetFriendshipCountsQuery(
    teacherAccountId,
    { skip: !teacherAccountId },
  )
  const counts = countsResponse?.data ?? countsResponse ?? {}
  const counters = {
    friends: Number(counts.friends ?? counts.Friends ?? 0),
    following: Number(counts.following ?? counts.Following ?? 0),
    followers: Number(counts.followers ?? counts.Followers ?? 0),
  }

  // Owner-only incoming requests preview (max 3).
  const { data: requestsResponse } = useGetPendingFriendRequestsQuery(
    { page: 1, pageSize: 3 },
    { skip: !isOwnProfile },
  )
  const allRequests = requestsResponse?.data || []
  const requests = allRequests.filter(
    (request) => !handledRequestIds.has(request.friendshipId),
  )
  const [respond] = useRespondFriendRequestMutation()

  const [followUser] = useFollowUserMutation()
  const [unfollowUser] = useUnfollowUserMutation()

  useEffect(() => {
    if (!hasMore || activeQuery.isFetching) return undefined

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) setPage((prev) => prev + 1)
      },
      { root: null, rootMargin: "160px", threshold: 0.1 },
    )
    const element = sentinelRef.current
    if (element) observer.observe(element)
    return () => {
      if (element) observer.unobserve(element)
    }
  }, [hasMore, activeQuery.isFetching, users.length])

  const handleOpenCard = (user) => {
    if (!user?.accountId) return
    if (isAuthenticated || isOwnProfile) {
      navigate(`/workspace/profile/${user.accountId}`)
      return
    }
    if (user.isTeacher) navigate(`/explore/teachers/${user.accountId}`)
    else authModalCtx?.openAuthModal?.("login", location.pathname)
  }

  const handleFollowToggle = async (user) => {
    if (!isAuthenticated) {
      authModalCtx?.openAuthModal?.("login", location.pathname)
      return
    }
    if (!user?.accountId || followPendingIds.has(user.accountId)) return

    setFollowPendingIds((prev) => new Set(prev).add(user.accountId))
    try {
      if (user.isFollowing) await unfollowUser(user.accountId).unwrap()
      else await followUser(user.accountId).unwrap()
    } catch {
      toast.error(
        t?.profile?.teacherProfile?.actionError ||
          "Có lỗi xảy ra, vui lòng thử lại.",
      )
    } finally {
      setFollowPendingIds((prev) => {
        const next = new Set(prev)
        next.delete(user.accountId)
        return next
      })
    }
  }

  const handleRespondPreview = async (friendshipId, action) => {
    if (pendingRequestIds.has(friendshipId)) return
    setPendingRequestIds((prev) => new Set(prev).add(friendshipId))
    try {
      await respond({ friendshipId, action }).unwrap()
      setHandledRequestIds((prev) => new Set(prev).add(friendshipId))
    } catch {
      toast.error(
        t?.profile?.teacherProfile?.actionError ||
          "Có lỗi xảy ra, vui lòng thử lại.",
      )
    } finally {
      setPendingRequestIds((prev) => {
        const next = new Set(prev)
        next.delete(friendshipId)
        return next
      })
    }
  }

  const relationTabs = useMemo(
    () => [
      {
        id: "friends",
        label: t?.profile?.friends?.subTabs?.all || "Tất cả",
        count: counters.friends,
      },
      {
        id: "following",
        label: t?.profile?.friends?.subTabs?.following || "Đang theo dõi",
        count: counters.following,
      },
      {
        id: "followers",
        label: t?.profile?.friends?.subTabs?.followers || "Người theo dõi",
        count: counters.followers,
      },
    ],
    [counters.followers, counters.following, counters.friends, t],
  )

  return (
    <div className="flex flex-col gap-6">
      {/* Owner requests */}
      {isOwnProfile && requests.length > 0 && (
        <section className="flex flex-col gap-3 rounded-2xl border border-slate-200/90 bg-white p-5 shadow-sm dark:border-[#3F3F3F] dark:bg-[#1A1A1A]">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-lg font-extrabold text-slate-900 dark:text-white">
              {t?.profile?.teacherProfile?.friendRequests || "Lời mời kết bạn"}
            </h2>
            <button
              type="button"
              onClick={() => setIsRequestsModalOpen(true)}
              className="text-xs font-bold text-[#990011] hover:underline dark:text-[#FF6B6B]"
            >
              {t?.profile?.teacherProfile?.viewAll || "Xem tất cả"}
            </button>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            {requests.slice(0, 3).map((request) => {
              const requester = request.requester || {}
              const name = requester.fullName || requester.username || "Người dùng"
              const isPending = pendingRequestIds.has(request.friendshipId)
              return (
                <div
                  key={request.friendshipId}
                  className="flex flex-col overflow-hidden rounded-xl border border-slate-100 dark:border-[#333333]"
                >
                  <div className="relative">
                    <div
                      role="button"
                      tabIndex={0}
                      onClick={() => handleOpenCard(requester)}
                      onKeyDown={(event) => {
                        if (event.key === "Enter") handleOpenCard(requester)
                      }}
                      aria-label={name}
                      className="relative h-16 cursor-pointer overflow-hidden bg-gradient-to-r from-slate-800 to-zinc-900"
                    >
                      <SafeFriendImage
                        src={requester.coverImageUrl}
                        alt=""
                        className="absolute inset-0 h-full w-full object-cover"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() => handleOpenCard(requester)}
                      className="absolute -bottom-4 left-3 h-9 w-9 overflow-hidden rounded-full border-2 border-white bg-slate-200 text-left dark:border-[#1A1A1A] dark:bg-[#2A2A2A]"
                      aria-label={name}
                    >
                      <SafeFriendImage
                        src={requester.avatarImageUrl}
                        alt={name}
                        className="h-full w-full object-cover"
                        fallback={
                          <span className="flex h-full w-full items-center justify-center text-xs font-bold text-slate-500 dark:text-gray-300">
                            {name.slice(0, 1).toUpperCase()}
                          </span>
                        }
                      />
                    </button>
                  </div>
                  <div className="flex flex-1 flex-col gap-1 p-3 pt-5">
                    <button
                      type="button"
                      onClick={() => handleOpenCard(requester)}
                      className="truncate text-left text-xs font-bold text-slate-900 hover:underline dark:text-white"
                    >
                      {name}
                    </button>
                    <span className="text-[10px] text-slate-500 dark:text-gray-400">
                      {requester.mutualFriendsCount ?? 0}{" "}
                      {t?.profile?.teacherProfile?.mutualFriendsShort ||
                        "bạn chung"}
                    </span>
                    <div className="mt-2 flex items-center gap-1.5">
                      <button
                        type="button"
                        disabled={isPending}
                        onClick={(event) => {
                          event.stopPropagation()
                          handleRespondPreview(request.friendshipId, "decline")
                        }}
                        aria-label={
                          t?.profile?.teacherProfile?.decline || "Từ chối"
                        }
                        title={t?.profile?.teacherProfile?.decline || "Từ chối"}
                        className="inline-flex flex-1 items-center justify-center gap-1 rounded-lg border border-slate-200 px-2 py-1 text-[10px] font-bold text-slate-600 disabled:opacity-60 dark:border-[#3F3F3F] dark:text-gray-300"
                      >
                        <X size={11} />
                        {t?.profile?.teacherProfile?.decline || "Từ chối"}
                      </button>
                      <button
                        type="button"
                        disabled={isPending}
                        onClick={(event) => {
                          event.stopPropagation()
                          handleRespondPreview(request.friendshipId, "accept")
                        }}
                        aria-label={
                          t?.profile?.teacherProfile?.accept || "Chấp nhận"
                        }
                        className="inline-flex flex-1 items-center justify-center gap-1 rounded-lg bg-[#990011] px-2 py-1 text-[10px] font-bold text-white disabled:opacity-60 dark:bg-[#B20514]"
                      >
                        <Check size={11} />
                        {t?.profile?.teacherProfile?.accept || "Chấp nhận"}
                      </button>
                    </div>
                  </div>
                </div>
              )
            })}
          </div>
        </section>
      )}

      {/* Friend list */}
      <section className="flex flex-col gap-4">
        <div className="flex flex-col gap-3 rounded-2xl border border-slate-200/90 bg-white p-4 shadow-sm dark:border-[#3F3F3F] dark:bg-[#1A1A1A]">
          <div className="relative">
            <Search
              size={15}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
            />
            <input
              type="search"
              value={searchInput}
              onChange={(event) => setSearchInput(event.target.value)}
              placeholder={
                t?.profile?.teacherProfile?.searchFriends ||
                "Tìm kiếm tên người dùng"
              }
              className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50/50 pl-9 pr-3 text-sm font-medium text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#990011]/20 dark:border-[#3F3F3F] dark:bg-[#242424] dark:text-white"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {relationTabs.map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setRelation(tab.id)}
                className={`rounded-full border px-3 py-1 text-xs font-bold transition ${
                  relation === tab.id
                    ? "border-[#990011] bg-[#990011] text-white dark:border-[#B20514] dark:bg-[#B20514]"
                    : "border-slate-200 text-slate-600 hover:border-[#990011]/40 dark:border-[#3F3F3F] dark:text-gray-300"
                }`}
              >
                {tab.label} ({tab.count})
              </button>
            ))}

            <FilterSelect
              value={role}
              onChange={setRole}
              options={[
                {
                  value: "all",
                  label:
                    t?.profile?.teacherProfile?.roles?.all ||
                    "Giảng viên và học viên",
                },
                {
                  value: "teacher",
                  label:
                    t?.profile?.teacherProfile?.roles?.teacher || "Giảng viên",
                },
                {
                  value: "student",
                  label:
                    t?.profile?.teacherProfile?.roles?.student || "Học viên",
                },
              ]}
              ariaLabel={t?.profile?.teacherProfile?.roleFilter || "Vai trò"}
              compact
              placement="bottom-right"
              className="ml-auto"
            />
          </div>
        </div>

        {activeQuery.isError && users.length === 0 ? (
          <div className="flex flex-col items-center gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-10 text-center dark:border-[#3F3F3F] dark:bg-[#1A1A1A]">
            <p className="text-sm font-semibold text-slate-500 dark:text-gray-400">
              {t?.profile?.teacherProfile?.loadError ||
                "Không thể tải dữ liệu. Vui lòng thử lại."}
            </p>
            <button
              type="button"
              onClick={() => activeQuery.refetch()}
              className="rounded-full bg-[#990011] px-4 py-1.5 text-xs font-bold text-white dark:bg-[#B20514]"
            >
              {t?.profile?.teacherProfile?.retry || "Thử lại"}
            </button>
          </div>
        ) : activeQuery.isLoading && users.length === 0 ? (
          <div className="flex items-center justify-center gap-2 py-12 text-sm font-semibold text-slate-400">
            <Loader2 size={16} className="animate-spin" />
            {t?.profile?.teacherProfile?.loading || "Đang tải..."}
          </div>
        ) : users.length === 0 ? (
          <p className="rounded-2xl border border-dashed border-slate-200 bg-white px-4 py-10 text-center text-sm text-slate-500 dark:border-[#3F3F3F] dark:bg-[#1A1A1A] dark:text-gray-400">
            {t?.profile?.teacherProfile?.noFriends ||
              "Không tìm thấy người dùng phù hợp."}
          </p>
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {users.map((user) => (
              <TeacherFriendCard
                key={user.accountId}
                user={user}
                t={t}
                isAuthenticated={isAuthenticated}
                isOwnProfile={isOwnProfile}
                onOpen={handleOpenCard}
                onFollowToggle={handleFollowToggle}
                onAuthRequired={() =>
                  authModalCtx?.openAuthModal?.("login", location.pathname)
                }
                isFollowPending={followPendingIds.has(user.accountId)}
                viewerAccountId={authUser?.accountId ?? authUser?.id}
              />
            ))}
          </div>
        )}

        <div ref={sentinelRef} className="h-2" />
        {activeQuery.isError && users.length > 0 && (
          <div className="flex items-center justify-center gap-2 py-2">
            <button
              type="button"
              onClick={() => activeQuery.refetch()}
              className="rounded-full border border-slate-200 px-3 py-1 text-xs font-semibold text-slate-600 dark:border-[#3F3F3F] dark:text-gray-300"
            >
              {t?.profile?.teacherProfile?.retry || "Thử lại"}
            </button>
          </div>
        )}
        {activeQuery.isFetching && users.length > 0 && (
          <div className="flex items-center justify-center py-3 text-xs font-semibold text-slate-400">
            <Loader2 size={14} className="animate-spin" />
          </div>
        )}
      </section>

      <FriendRequestsModal
        open={isRequestsModalOpen}
        onClose={() => setIsRequestsModalOpen(false)}
        t={t}
      />
    </div>
  )
}

export default TeacherFriendsTab

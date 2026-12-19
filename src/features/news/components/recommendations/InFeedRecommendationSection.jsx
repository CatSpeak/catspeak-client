import React, { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { Link, useNavigate, useParams } from "react-router-dom"
import {
  BadgeCheck,
  ChevronLeft,
  ChevronRight,
  Sparkles,
  Star,
  Users,
} from "lucide-react"
import { toast } from "react-hot-toast"
import { useLanguage } from "@/shared/context/LanguageContext"
import { useAuthModal } from "@/shared/context/AuthModalContext"
import {
  RECOMMENDATION_IN_FEED_PAGE_SIZE,
  useGetRecommendationsQuery,
  useLazyGetRecommendationsQuery,
} from "@/store/api/social/recommendationsApi"
import { useSendFriendRequestMutation } from "@/store/api/social/friendshipApi"
import {
  formatRecommendationCount,
  getLanguageLabel,
  getRecommendationInitials,
  getRecommendationItemKey,
  getRoomThumbnail,
  getSafeRecommendationImageUrl,
  getTeacherRecommendationPath,
  getUserRecommendationPath,
} from "../../utils/recommendationUtils"

const TYPE_CONTENT = {
  teacher: {
    titleKey: "inFeedTeacherTitle",
    subtitleKey: "inFeedTeacherSubtitle",
    viewAllKey: "viewAllTeacher",
    titleFallback: "Giảng viên dành cho bạn",
    subtitleFallback: "Những giảng viên phù hợp với mục tiêu học tập của bạn.",
    viewAllFallback: "Xem tất cả Giảng viên →",
  },
  group: {
    titleKey: "inFeedGroupTitle",
    subtitleKey: "inFeedGroupSubtitle",
    viewAllKey: "viewAllGroup",
    titleFallback: "Khám phá phòng học",
    subtitleFallback: "Tham gia phòng học đang có người trò chuyện.",
    viewAllFallback: "Xem tất cả Phòng học →",
  },
  user: {
    titleKey: "inFeedUserTitle",
    subtitleKey: "inFeedUserSubtitle",
    viewAllKey: "viewAllUser",
    titleFallback: "Những người bạn có thể biết",
    subtitleFallback: "Kết nối với những người có cùng sở thích.",
    viewAllFallback: "Xem tất cả Cá nhân →",
  },
}

const InitialsAvatar = ({ name, className = "", square = false }) => (
  <div
    className={`flex items-center justify-center bg-rose-50 dark:bg-rose-950/40 text-cath-red-700 dark:text-rose-400 font-bold ${
      square ? "rounded-xl" : "rounded-full"
    } ${className}`}
  >
    {getRecommendationInitials(name)}
  </div>
)

const TeacherCard = ({ item, labels, onSelect }) => {
  const [failed, setFailed] = useState(false)
  const name = item?.fullName || labels.unnamedTeacher || "Giáo viên"
  const avatarUrl = getSafeRecommendationImageUrl(item?.avatarUrl)
  const languages = Array.isArray(item?.languagesTeach)
    ? item.languagesTeach.slice(0, 2)
    : []
  const rating = Number(item?.rating) || 0
  const reviewCount = Number(item?.reviewCount) || 0
  const studentCount = Number(item?.studentCount) || 0
  const activeClassCount = Number(item?.activeClassCount) || 0

  return (
    <div
      role="button"
      tabIndex={0}
      data-testid="in-feed-teacher-card"
      onClick={() => onSelect(item)}
      onKeyDown={(event) => {
        if (event.key === "Enter" || event.key === " ") onSelect(item)
      }}
      className="w-[220px] sm:w-[240px] shrink-0 snap-start rounded-2xl border border-slate-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 p-3 flex flex-col gap-2 cursor-pointer hover:shadow-md transition-shadow"
    >
      <div className="flex items-center gap-2 min-w-0">
        {avatarUrl && !failed ? (
          <img
            src={avatarUrl}
            alt={name}
            onError={() => setFailed(true)}
            className="w-12 h-12 rounded-full object-cover shrink-0"
          />
        ) : (
          <InitialsAvatar name={name} className="w-12 h-12 text-sm" />
        )}
        <div className="flex flex-col min-w-0">
          <span className="flex items-center gap-1 min-w-0">
            <span className="text-sm font-semibold text-slate-800 dark:text-neutral-100 truncate">
              {name}
            </span>
            {item?.isVerified && (
              <BadgeCheck className="w-3.5 h-3.5 text-sky-500 shrink-0" />
            )}
          </span>
          {languages.length > 0 && (
            <span className="flex flex-wrap gap-1 mt-0.5">
              {languages.map((language, index) => (
                <span
                  key={`${language?.language ?? "lang"}-${index}`}
                  className="rounded-full bg-slate-100 dark:bg-neutral-800 px-1.5 py-0.5 text-[10px] text-slate-600 dark:text-neutral-300"
                >
                  {getLanguageLabel(language?.language, labels.languages)}
                </span>
              ))}
            </span>
          )}
        </div>
      </div>

      {(item?.headline || item?.introduction) && (
        <p className="text-xs text-slate-500 dark:text-neutral-400 line-clamp-2">
          {item.headline || item.introduction}
        </p>
      )}

      <div className="flex items-center gap-2 text-[11px] text-slate-500 dark:text-neutral-400">
        <span className="flex items-center gap-0.5">
          <Star className="w-3 h-3 fill-amber-400 text-amber-400" />
          {rating > 0 ? rating.toFixed(1) : "—"}
          {reviewCount > 0 && (
            <span className="text-slate-400 dark:text-neutral-500">
              ({formatRecommendationCount(reviewCount)})
            </span>
          )}
        </span>
        <span className="flex items-center gap-0.5">
          <Users className="w-3 h-3" />
          {formatRecommendationCount(studentCount)}
        </span>
        {activeClassCount > 0 && (
          <span className="truncate">
            {activeClassCount} {labels.classes || "lớp"}
          </span>
        )}
      </div>

    </div>
  )
}

const RoomCard = ({ item, labels, onJoin, currentLang }) => {
  const [failed, setFailed] = useState(false)
  const name = item?.name || labels.unnamedRoom || "Phòng học"
  const thumbnailUrl = getRoomThumbnail(
    failed ? null : item,
    item?.languageType || currentLang,
  )
  const current = Number(item?.currentParticipantCount) || 0
  const max = Number(item?.maxParticipants) || 0

  return (
    <div
      role="button"
      tabIndex={0}
      data-testid="in-feed-room-card"
      onClick={() => onJoin(item)}
      onKeyDown={(event) => {
        if (event.key === "Enter" || event.key === " ") onJoin(item)
      }}
      className="w-[220px] sm:w-[240px] shrink-0 snap-start rounded-2xl border border-slate-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 overflow-hidden cursor-pointer hover:shadow-md transition-shadow"
    >
      <img
        src={thumbnailUrl}
        alt={name}
        onError={() => setFailed(true)}
        className="w-full h-24 object-cover"
      />
      <div className="p-3 flex flex-col gap-1.5">
        <span className="text-sm font-semibold text-slate-800 dark:text-neutral-100 line-clamp-2 leading-snug">
          {name}
        </span>
        <div className="flex items-center gap-1.5 flex-wrap text-[10px] text-slate-600 dark:text-neutral-300">
          <span className="rounded-full bg-slate-100 dark:bg-neutral-800 px-1.5 py-0.5">
            {getLanguageLabel(item?.languageType, labels.languages)}
          </span>
          {item?.topic && (
            <span className="rounded-full bg-slate-100 dark:bg-neutral-800 px-1.5 py-0.5 truncate max-w-[110px]">
              {item.topic}
            </span>
          )}
          {item?.requiredLevel && (
            <span className="rounded-full bg-slate-100 dark:bg-neutral-800 px-1.5 py-0.5">
              {item.requiredLevel}
            </span>
          )}
        </div>
        <div className="flex items-center justify-between gap-2">
          <span className="flex items-center gap-1 text-[11px] text-slate-500 dark:text-neutral-400">
            <Users className="w-3 h-3" />
            {current}/{max || current}
          </span>
          <button
            type="button"
            onClick={(event) => {
              event.stopPropagation()
              onJoin(item)
            }}
            className="rounded-lg bg-cath-red-700 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-cath-red-800 dark:bg-cath-red-600 disabled:opacity-50"
          >
            {labels.joinRoom || "Vào phòng"}
          </button>
        </div>
      </div>
    </div>
  )
}

const UserCard = ({
  item,
  labels,
  onOpenProfile,
  onFriendRequest,
  isRequestSent,
}) => {
  const [failed, setFailed] = useState(false)
  const name = item?.displayName || item?.username || labels.unnamedUser || "Cá nhân"
  const avatarUrl = getSafeRecommendationImageUrl(item?.avatarUrl)
  const mutualFriendCount = Number(item?.mutualFriendCount) || 0
  const postCount = Number(item?.postCount) || 0

  return (
    <div
      role="button"
      tabIndex={0}
      data-testid="in-feed-user-card"
      onClick={() => onOpenProfile(item)}
      onKeyDown={(event) => {
        if (event.key === "Enter" || event.key === " ") onOpenProfile(item)
      }}
      className="w-[220px] sm:w-[240px] shrink-0 snap-start rounded-2xl border border-slate-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 p-3 flex flex-col items-center gap-2 text-center cursor-pointer hover:shadow-md transition-shadow"
    >
      <div className="relative">
        {avatarUrl && !failed ? (
          <img
            src={avatarUrl}
            alt={name}
            onError={() => setFailed(true)}
            className="w-14 h-14 rounded-full object-cover"
          />
        ) : (
          <InitialsAvatar name={name} className="w-14 h-14 text-base" />
        )}
        {item?.isOnline && (
          <span className="absolute bottom-0 right-0 w-3.5 h-3.5 rounded-full bg-emerald-500 ring-2 ring-white dark:ring-neutral-900" />
        )}
      </div>

      <span className="text-sm font-semibold text-slate-800 dark:text-neutral-100 truncate w-full">
        {name}
      </span>

      <span className="text-[11px] text-slate-500 dark:text-neutral-400 truncate w-full">
        {getLanguageLabel(item?.preferredLanguage, labels.languages)}
        {item?.level ? ` · ${item.level}` : ""}
      </span>

      <span className="text-[11px] text-slate-500 dark:text-neutral-400 line-clamp-1 w-full">
        {item?.roleTag || getLanguageLabel(item?.preferredLanguage, labels.languages)}
      </span>

      <span className="text-[11px] text-slate-500 dark:text-neutral-400 line-clamp-1 w-full">
        {mutualFriendCount > 0
          ? `${mutualFriendCount} ${labels.mutualFriends || "bạn chung"}`
          : `${postCount} ${labels.posts || "bài viết"}`}
      </span>

      <button
        type="button"
        disabled={isRequestSent}
        onClick={(event) => {
          event.stopPropagation()
          onFriendRequest(item)
        }}
        className="w-full rounded-lg bg-cath-red-700 px-2.5 py-1.5 text-[11px] font-semibold text-white hover:bg-cath-red-800 dark:bg-cath-red-600 disabled:opacity-60 disabled:cursor-not-allowed"
      >
        {isRequestSent
          ? labels.requestSent || "Đã gửi lời mời"
          : labels.addFriend || "Kết bạn"}
      </button>
    </div>
  )
}

const InFeedRecommendationSection = ({
  type = "teacher",
  languageCommunity = 1,
  isAuthenticated = false,
  onRequireAuth = null,
}) => {
  const navigate = useNavigate()
  const { lang } = useParams()
  const { t } = useLanguage()
  const { openAuthModal } = useAuthModal()
  const labels = t?.news?.recommendations || {}
  const currentLang = lang || "en"
  const content = TYPE_CONTENT[type] || TYPE_CONTENT.teacher
  const queryKey = `${type}:${languageCommunity}`

  const { data, isLoading, isError } = useGetRecommendationsQuery({
    type,
    languageCommunity,
    page: 1,
    pageSize: RECOMMENDATION_IN_FEED_PAGE_SIZE,
  })
  const [fetchPage, { isFetching: isFetchingMore }] =
    useLazyGetRecommendationsQuery()
  const [sendFriendRequest] = useSendFriendRequestMutation()

  const [extra, setExtra] = useState({
    key: queryKey,
    items: [],
    page: 1,
    hasMore: true,
  })
  if (extra.key !== queryKey) {
    setExtra({ key: queryKey, items: [], page: 1, hasMore: true })
  }

  const [sentIds, setSentIds] = useState({})
  const pendingTargetRef = useRef(null)
  const moreLockRef = useRef(false)
  const scrollRef = useRef(null)
  const [canScrollLeft, setCanScrollLeft] = useState(false)
  const [canScrollRight, setCanScrollRight] = useState(false)

  const initialItems = useMemo(
    () => (Array.isArray(data?.data) ? data.data : []),
    [data],
  )

  const items = useMemo(() => {
    if (extra.page === 1) return initialItems
    const seen = new Set()
    const merged = []
    for (const item of [...initialItems, ...extra.items]) {
      const id = item?.accountId ?? item?.roomId ?? item?.id
      const key = id ?? `anon-${merged.length}`
      if (seen.has(key)) continue
      seen.add(key)
      merged.push(item)
    }
    return merged
  }, [initialItems, extra.items, extra.page])

  const hasMore = extra.page === 1 ? Boolean(data?.hasMore) : extra.hasMore

  const updateScrollState = useCallback(() => {
    const el = scrollRef.current
    if (!el) return
    setCanScrollLeft(el.scrollLeft > 4)
    setCanScrollRight(el.scrollLeft + el.clientWidth < el.scrollWidth - 4)
  }, [])

  useEffect(() => {
    updateScrollState()
  }, [items.length, updateScrollState])

  const loadMore = useCallback(async () => {
    if (moreLockRef.current) return
    moreLockRef.current = true
    const nextPage = extra.page + 1
    try {
      const response = await fetchPage({
        type,
        languageCommunity,
        page: nextPage,
        pageSize: RECOMMENDATION_IN_FEED_PAGE_SIZE,
      }).unwrap()
      setExtra((previous) => {
        if (previous.key !== queryKey) return previous
        return {
          key: queryKey,
          items: [...previous.items, ...(response?.data ?? [])],
          page: nextPage,
          hasMore: Boolean(response?.hasMore),
        }
      })
    } catch {
      // BR-DX-15: recommendation failures stay silent.
    } finally {
      moreLockRef.current = false
    }
  }, [extra.page, fetchPage, languageCommunity, queryKey, type])

  const handleScroll = () => {
    updateScrollState()
    const el = scrollRef.current
    if (!el || !hasMore || isFetchingMore || moreLockRef.current) return
    if (el.scrollLeft + el.clientWidth >= el.scrollWidth - 120) {
      void loadMore()
    }
  }

  const scrollByPage = (direction) => {
    const el = scrollRef.current
    if (!el || typeof el.scrollBy !== "function") return
    el.scrollBy({
      left: direction * Math.max(el.clientWidth * 0.8, 200),
      behavior: "smooth",
    })
  }

  const requireAuth = () => {
    if (typeof onRequireAuth === "function") onRequireAuth()
    else if (typeof openAuthModal === "function") openAuthModal("login")
  }

  const submitFriendRequest = useCallback(
    (accountId) => {
      setSentIds((previous) => ({ ...previous, [accountId]: true }))
      sendFriendRequest(accountId)
        .unwrap()
        .catch(() => {
          setSentIds((previous) => {
            const next = { ...previous }
            delete next[accountId]
            return next
          })
          toast.error(
            labels.actionError || "Không thể thực hiện. Vui lòng thử lại.",
          )
        })
    },
    [labels.actionError, sendFriendRequest],
  )

  useEffect(() => {
    if (!isAuthenticated) return
    const target = pendingTargetRef.current
    if (target == null) return
    pendingTargetRef.current = null
    submitFriendRequest(target)
  }, [isAuthenticated, submitFriendRequest])

  const handleFriendRequest = (item) => {
    const accountId = item?.accountId
    if (accountId == null) return
    if (!isAuthenticated) {
      pendingTargetRef.current = accountId
      requireAuth()
      return
    }
    if (sentIds[accountId]) return
    submitFriendRequest(accountId)
  }

  if (isLoading || isError || items.length === 0) return null

  const handleTeacherSelect = (item) => {
    const path = getTeacherRecommendationPath(currentLang, item)
    if (path) navigate(path)
  }

  const handleUserSelect = (item) => {
    const path = getUserRecommendationPath(currentLang, item)
    if (path) navigate(path)
  }

  const handleJoinRoom = (item) => {
    if (!isAuthenticated) {
      requireAuth()
      return
    }
    if (item?.isFull) {
      toast.error(labels.roomFull || "Phòng học đã đầy.")
      return
    }
    if (item?.roomId) {
      navigate(`/${currentLang}/meet/${encodeURIComponent(item.roomId)}`)
    }
  }

  return (
    <section
      data-testid="in-feed-recommendation-section"
      className="rounded-2xl border border-slate-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 p-4 flex flex-col gap-3"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex flex-col gap-1 min-w-0">
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1 rounded-full bg-rose-50 dark:bg-rose-950/40 px-2 py-0.5 text-[10px] font-semibold text-cath-red-700 dark:text-rose-400">
              <Sparkles className="w-3 h-3" />
              {labels.badge || "Đề xuất"}
            </span>
            <h3 className="font-bold text-sm text-slate-800 dark:text-neutral-100 truncate">
              {labels[content.titleKey] || content.titleFallback}
            </h3>
          </div>
          <p className="text-xs text-slate-500 dark:text-neutral-400">
            {labels[content.subtitleKey] || content.subtitleFallback}
          </p>
        </div>

        <div className="hidden sm:flex items-center gap-1 shrink-0">
          {canScrollLeft && (
            <button
              type="button"
              aria-label={labels.scrollLeft || "Cuộn sang trái"}
              onClick={() => scrollByPage(-1)}
              className="p-1.5 rounded-full border border-slate-200 dark:border-neutral-700 text-slate-600 dark:text-neutral-300 hover:bg-slate-50 dark:hover:bg-neutral-800"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
          )}
          {canScrollRight && (
            <button
              type="button"
              aria-label={labels.scrollRight || "Cuộn sang phải"}
              onClick={() => scrollByPage(1)}
              className="p-1.5 rounded-full border border-slate-200 dark:border-neutral-700 text-slate-600 dark:text-neutral-300 hover:bg-slate-50 dark:hover:bg-neutral-800"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      <div
        ref={scrollRef}
        onScroll={handleScroll}
        className="flex gap-3 overflow-x-auto scrollbar-hidden snap-x snap-mandatory pb-1"
      >
        {items.map((item, index) => {
          const key = getRecommendationItemKey(type, item, index)
          if (type === "teacher") {
            return (
              <TeacherCard
                key={key}
                item={item}
                labels={labels}
                onSelect={handleTeacherSelect}
              />
            )
          }
          if (type === "group") {
            return (
              <RoomCard
                key={key}
                item={item}
                labels={labels}
                currentLang={currentLang}
                onJoin={handleJoinRoom}
              />
            )
          }
          return (
            <UserCard
              key={key}
              item={item}
              labels={labels}
              onOpenProfile={handleUserSelect}
              onFriendRequest={handleFriendRequest}
              isRequestSent={Boolean(sentIds[item?.accountId])}
            />
          )
        })}
      </div>

      <Link
        to={`/${currentLang}/cat-speak/recommendations?tab=${type}`}
        className="text-xs font-semibold text-cath-red-700 dark:text-rose-400 hover:underline self-start"
      >
        {labels[content.viewAllKey] || content.viewAllFallback}
      </Link>
    </section>
  )
}

export default InFeedRecommendationSection

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { useNavigate, useParams, useSearchParams } from "react-router-dom"
import { ArrowLeft, BadgeCheck, Sparkles, Star, Users } from "lucide-react"
import { toast } from "react-hot-toast"
import { useLanguage } from "@/shared/context/LanguageContext"
import { useAuth } from "@/features/auth/hooks/useAuth"
import { useAuthModal } from "@/shared/context/AuthModalContext"
import {
  RECOMMENDATION_PAGE_SIZE,
  useGetRecommendationsQuery,
  useLazyGetRecommendationsQuery,
} from "@/store/api/social/recommendationsApi"
import {
  formatRecommendationCount,
  getLanguageLabel,
  getRecommendationInitials,
  getRecommendationItemKey,
  getRoomThumbnail,
  getSafeRecommendationImageUrl,
  getTeacherRecommendationPath,
  getUserRecommendationPath,
} from "../utils/recommendationUtils"

const PAGE_SIZE = RECOMMENDATION_PAGE_SIZE

const TABS = [
  { key: "teacher", labelKey: "tabTeachers", fallback: "Giảng viên" },
  { key: "group", labelKey: "tabRooms", fallback: "Phòng học" },
  { key: "user", labelKey: "tabUsers", fallback: "Cá nhân" },
]

const LANGUAGE_FILTERS = [
  { value: 0, labelKey: "all", fallback: "Tất cả" },
  { value: 1, labelKey: "en", fallback: "Tiếng Anh" },
  { value: 2, labelKey: "zh", fallback: "Tiếng Trung" },
  { value: 3, labelKey: "ja", fallback: "Tiếng Nhật" },
  { value: 4, labelKey: "vi", fallback: "Tiếng Việt" },
]

const InitialsAvatar = ({ name, className = "", square = false }) => (
  <div
    className={`flex items-center justify-center bg-rose-50 dark:bg-rose-950/40 text-cath-red-700 dark:text-rose-400 font-bold ${
      square ? "rounded-xl" : "rounded-full"
    } ${className}`}
  >
    {getRecommendationInitials(name)}
  </div>
)

const CardShell = ({ children, onClick, testId }) => (
  <div
    role="button"
    tabIndex={0}
    data-testid={testId}
    onClick={onClick}
    onKeyDown={(event) => {
      if (event.key === "Enter" || event.key === " ") onClick()
    }}
    className="rounded-2xl border border-slate-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 p-4 flex flex-col gap-3 cursor-pointer hover:shadow-md transition-shadow"
  >
    {children}
  </div>
)

const TeacherCard = ({ item, labels, onSelect }) => {
  const [failed, setFailed] = useState(false)
  const name = item?.fullName || labels.unnamedTeacher || "Giáo viên"
  const avatarUrl = getSafeRecommendationImageUrl(item?.avatarUrl)
  const languages = Array.isArray(item?.languagesTeach)
    ? item.languagesTeach.slice(0, 3)
    : []
  const rating = Number(item?.rating) || 0
  const reviewCount = Number(item?.reviewCount) || 0

  return (
    <CardShell testId="recommendation-teacher-card" onClick={() => onSelect(item)}>
      <div className="flex items-center gap-3 min-w-0">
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
          <span className="text-[11px] text-slate-500 dark:text-neutral-400 truncate">
            {item?.headline || getLanguageLabel(languages[0]?.language, labels.languages)}
          </span>
        </div>
      </div>

      {item?.introduction && (
        <p className="text-xs text-slate-500 dark:text-neutral-400 line-clamp-2">
          {item.introduction}
        </p>
      )}

      {languages.length > 0 && (
        <div className="flex flex-wrap gap-1">
          {languages.map((language, index) => (
            <span
              key={`${language?.language ?? "lang"}-${index}`}
              className="rounded-full bg-slate-100 dark:bg-neutral-800 px-1.5 py-0.5 text-[10px] text-slate-600 dark:text-neutral-300"
            >
              {getLanguageLabel(language?.language, labels.languages)}
              {language?.level ? ` · ${language.level}` : ""}
            </span>
          ))}
        </div>
      )}

      <div className="flex items-center gap-3 text-[11px] text-slate-500 dark:text-neutral-400">
        <span className="flex items-center gap-0.5">
          <Star className="w-3 h-3 fill-amber-400 text-amber-400" />
          {rating > 0 ? rating.toFixed(1) : "—"}
          <span className="text-slate-400 dark:text-neutral-500">
            ({formatRecommendationCount(reviewCount)})
          </span>
        </span>
        <span className="flex items-center gap-0.5">
          <Users className="w-3 h-3" />
          {formatRecommendationCount(item?.studentCount)}
        </span>
      </div>
    </CardShell>
  )
}

const RoomCard = ({ item, labels, currentLang, onSelect }) => {
  const [failed, setFailed] = useState(false)
  const name = item?.name || labels.unnamedRoom || "Phòng học"
  const thumbnailUrl = getRoomThumbnail(
    failed ? null : item,
    item?.languageType || currentLang,
  )
  const current = Number(item?.currentParticipantCount) || 0
  const max = Number(item?.maxParticipants) || 0

  return (
    <CardShell testId="recommendation-room-card" onClick={() => onSelect(item)}>
      <img
        src={thumbnailUrl}
        alt={name}
        onError={() => setFailed(true)}
        className="w-full h-28 rounded-xl object-cover"
      />
      <span className="text-sm font-semibold text-slate-800 dark:text-neutral-100 line-clamp-2 leading-snug">
        {name}
      </span>
      <div className="flex items-center gap-1.5 flex-wrap text-[10px] text-slate-600 dark:text-neutral-300">
        <span className="rounded-full bg-slate-100 dark:bg-neutral-800 px-1.5 py-0.5">
          {getLanguageLabel(item?.languageType, labels.languages)}
        </span>
        {item?.topic && (
          <span className="rounded-full bg-slate-100 dark:bg-neutral-800 px-1.5 py-0.5 truncate max-w-[130px]">
            {item.topic}
          </span>
        )}
        {item?.requiredLevel && (
          <span className="rounded-full bg-slate-100 dark:bg-neutral-800 px-1.5 py-0.5">
            {item.requiredLevel}
          </span>
        )}
      </div>
      <span className="flex items-center gap-1 text-[11px] text-slate-500 dark:text-neutral-400">
        <Users className="w-3 h-3" />
        {current}/{max || current}
        {item?.creatorName ? ` · ${item.creatorName}` : ""}
      </span>
    </CardShell>
  )
}

const UserCard = ({ item, labels, onSelect }) => {
  const [failed, setFailed] = useState(false)
  const name = item?.displayName || item?.username || labels.unnamedUser || "Cá nhân"
  const avatarUrl = getSafeRecommendationImageUrl(item?.avatarUrl)
  const mutualFriendCount = Number(item?.mutualFriendCount) || 0
  const postCount = Number(item?.postCount) || 0

  return (
    <CardShell testId="recommendation-user-card" onClick={() => onSelect(item)}>
      <div className="flex items-center gap-3 min-w-0">
        <div className="relative shrink-0">
          {avatarUrl && !failed ? (
            <img
              src={avatarUrl}
              alt={name}
              onError={() => setFailed(true)}
              className="w-12 h-12 rounded-full object-cover"
            />
          ) : (
            <InitialsAvatar name={name} className="w-12 h-12 text-sm" />
          )}
          {item?.isOnline && (
            <span className="absolute bottom-0 right-0 w-3 h-3 rounded-full bg-emerald-500 ring-2 ring-white dark:ring-neutral-900" />
          )}
        </div>
        <div className="flex flex-col min-w-0">
          <span className="text-sm font-semibold text-slate-800 dark:text-neutral-100 truncate">
            {name}
          </span>
          <span className="text-[11px] text-slate-500 dark:text-neutral-400 truncate">
            {item?.roleTag || getLanguageLabel(item?.preferredLanguage, labels.languages)}
            {item?.level ? ` · ${item.level}` : ""}
          </span>
        </div>
      </div>

      <span className="flex items-center gap-3 text-[11px] text-slate-500 dark:text-neutral-400">
        {mutualFriendCount > 0 && (
          <span>
            {mutualFriendCount} {labels.mutualFriends || "bạn chung"}
          </span>
        )}
        <span>
          {postCount} {labels.posts || "bài viết"}
        </span>
      </span>
    </CardShell>
  )
}

const RecommendationSkeletonCard = () => (
  <div className="rounded-2xl border border-slate-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 p-4 flex flex-col gap-3 animate-pulse">
    <div className="flex items-center gap-3">
      <div className="w-12 h-12 rounded-full bg-slate-200 dark:bg-neutral-800" />
      <div className="flex flex-col gap-1.5 flex-1">
        <div className="h-3.5 bg-slate-200 dark:bg-neutral-800 rounded-sm w-3/4" />
        <div className="h-3 bg-slate-200 dark:bg-neutral-800 rounded-sm w-1/2" />
      </div>
    </div>
    <div className="h-3 bg-slate-200 dark:bg-neutral-800 rounded-sm w-full" />
    <div className="h-3 bg-slate-200 dark:bg-neutral-800 rounded-sm w-2/3" />
  </div>
)

const RecommendationsPage = () => {
  const navigate = useNavigate()
  const { lang } = useParams()
  const { t } = useLanguage()
  const [searchParams, setSearchParams] = useSearchParams()
  const { isAuthenticated } = useAuth()
  const { openAuthModal } = useAuthModal()

  const labels = t?.news?.recommendations || {}
  const currentLang = lang || "en"

  const tabParam = searchParams.get("tab")
  const activeTab = TABS.some((tab) => tab.key === tabParam)
    ? tabParam
    : "teacher"
  const [languageCommunity, setLanguageCommunity] = useState(0)

  const queryKey = `${activeTab}:${languageCommunity}`

  const { data, isLoading, isError } = useGetRecommendationsQuery({
    type: activeTab,
    languageCommunity,
    page: 1,
    pageSize: PAGE_SIZE,
  })
  const [fetchPage, { isFetching: isFetchingMore }] =
    useLazyGetRecommendationsQuery()

  const [pages, setPages] = useState({
    key: queryKey,
    items: [],
    page: 1,
    hasMore: true,
  })
  if (pages.key !== queryKey) {
    setPages({ key: queryKey, items: [], page: 1, hasMore: true })
  }

  const initialItems = useMemo(
    () => (Array.isArray(data?.data) ? data.data : []),
    [data],
  )

  const items = useMemo(() => {
    if (pages.page === 1) return initialItems
    const seen = new Set()
    const merged = []
    for (const item of [...initialItems, ...pages.items]) {
      const id = item?.accountId ?? item?.roomId ?? item?.id
      const key = id ?? `anon-${merged.length}`
      if (seen.has(key)) continue
      seen.add(key)
      merged.push(item)
    }
    return merged
  }, [initialItems, pages.items, pages.page])

  const hasMore = pages.page === 1 ? Boolean(data?.hasMore) : pages.hasMore
  const moreLockRef = useRef(false)
  const sentinelRef = useRef(null)

  const loadMore = useCallback(async () => {
    if (moreLockRef.current || isFetchingMore) return
    moreLockRef.current = true
    const nextPage = pages.page + 1
    try {
      const response = await fetchPage({
        type: activeTab,
        languageCommunity,
        page: nextPage,
        pageSize: PAGE_SIZE,
      }).unwrap()
      setPages((previous) => {
        if (previous.key !== queryKey) return previous
        return {
          key: queryKey,
          items: [...previous.items, ...(response?.data ?? [])],
          page: nextPage,
          hasMore: Boolean(response?.hasMore),
        }
      })
    } catch {
      // BR-DX-15: keep the already rendered recommendations on failure.
    } finally {
      moreLockRef.current = false
    }
  }, [
    activeTab,
    fetchPage,
    isFetchingMore,
    languageCommunity,
    pages.page,
    queryKey,
  ])

  useEffect(() => {
    const node = sentinelRef.current
    if (!node || !hasMore) return
    if (typeof IntersectionObserver === "undefined") return
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) void loadMore()
      },
      { rootMargin: "300px" },
    )
    observer.observe(node)
    return () => observer.disconnect()
  }, [hasMore, loadMore])

  const handleBack = () => {
    navigate(`/${currentLang}/cat-speak/global-news`)
  }

  const handleTabChange = (tab) => {
    const next = new URLSearchParams(searchParams)
    next.set("tab", tab)
    setSearchParams(next, { replace: true })
  }

  const handleTeacherSelect = (item) => {
    const path = getTeacherRecommendationPath(currentLang, item)
    if (path) navigate(path)
  }

  const handleUserSelect = (item) => {
    const path = getUserRecommendationPath(currentLang, item)
    if (path) navigate(path)
  }

  const handleRoomSelect = (item) => {
    if (!isAuthenticated) {
      if (typeof openAuthModal === "function") openAuthModal("login")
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
    <div className="w-full max-w-6xl mx-auto px-2 sm:px-4 py-4 flex flex-col gap-4">
      <div className="flex flex-col gap-3">
        <button
          type="button"
          onClick={handleBack}
          className="flex items-center gap-1.5 text-xs font-medium text-slate-600 dark:text-neutral-400 hover:text-cath-red-700 dark:hover:text-rose-400 self-start"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          {labels.backToNews || "Quay lại Bản tin"}
        </button>

        <div className="flex flex-col gap-1">
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1 rounded-full bg-rose-50 dark:bg-rose-950/40 px-2 py-0.5 text-[10px] font-semibold text-cath-red-700 dark:text-rose-400">
              <Sparkles className="w-3 h-3" />
              {labels.badge || "Đề xuất"}
            </span>
          </div>
          <h1 className="text-xl font-bold text-slate-900 dark:text-neutral-100">
            {labels.pageTitle || "Đề xuất dành cho bạn"}
          </h1>
          <p className="text-sm text-slate-500 dark:text-neutral-400">
            {labels.pageSubtitle ||
              "Khám phá giảng viên, phòng học và cá nhân phù hợp với bạn."}
          </p>
        </div>
      </div>

      <div className="flex items-center gap-1 rounded-2xl bg-white dark:bg-neutral-900 border border-slate-200 dark:border-neutral-800 p-1.5 overflow-x-auto scrollbar-hidden">
        {TABS.map((tab) => {
          const isActive = activeTab === tab.key
          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => handleTabChange(tab.key)}
              aria-pressed={isActive}
              className={`px-3 py-1.5 rounded-full text-xs shrink-0 whitespace-nowrap transition-colors ${
                isActive
                  ? "bg-cath-red-700 text-white font-semibold shadow-xs dark:bg-cath-red-600"
                  : "text-slate-600 dark:text-neutral-400 hover:bg-slate-100 dark:hover:bg-neutral-800"
              }`}
            >
              {labels[tab.labelKey] || tab.fallback}
            </button>
          )
        })}
      </div>

      <div className="flex items-center gap-2 flex-wrap">
        {LANGUAGE_FILTERS.map((filter) => {
          const isActive = languageCommunity === filter.value
          const label = filter.labelKey === "all"
            ? labels.languages?.all || filter.fallback
            : labels.languages?.[filter.labelKey] || filter.fallback
          return (
            <button
              key={filter.value}
              type="button"
              onClick={() => setLanguageCommunity(filter.value)}
              aria-pressed={isActive}
              className={`px-3 py-1 rounded-full text-xs border transition-colors ${
                isActive
                  ? "bg-rose-50 dark:bg-rose-950/40 border-cath-red-700 text-cath-red-700 dark:text-rose-400 font-semibold"
                  : "border-slate-200 dark:border-neutral-700 text-slate-600 dark:text-neutral-400 hover:bg-slate-50 dark:hover:bg-neutral-800"
              }`}
            >
              {label}
            </button>
          )
        })}
      </div>

      {isLoading && items.length === 0 ? (
        <div
          data-testid="recommendations-skeleton"
          className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4"
        >
          {Array.from({ length: 8 }).map((_, index) => (
            <RecommendationSkeletonCard key={index} />
          ))}
        </div>
      ) : isError ? (
        <div className="flex flex-col items-center justify-center gap-2 py-12 text-center">
          <p className="text-sm text-slate-600 dark:text-neutral-400">
            {labels.loadError || "Không thể tải đề xuất. Vui lòng thử lại."}
          </p>
        </div>
      ) : items.length === 0 ? (
        <div
          data-testid="recommendations-empty"
          className="flex flex-col items-center justify-center gap-2 py-12 text-center"
        >
          <Users className="w-8 h-8 text-slate-300 dark:text-neutral-600" />
          <p className="text-sm font-medium text-slate-700 dark:text-neutral-300">
            {labels.emptyTitle || "Chưa có đề xuất nào"}
          </p>
          <p className="text-xs text-slate-500 dark:text-neutral-400 max-w-sm">
            {labels.emptyDescription ||
              "Hãy quay lại sau để khám phá thêm gợi ý mới."}
          </p>
        </div>
      ) : (
        <>
          <div
            data-testid="recommendations-grid"
            className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4"
          >
            {items.map((item, index) => {
              const key = getRecommendationItemKey(activeTab, item, index)
              if (activeTab === "group") {
                return (
                  <RoomCard
                    key={key}
                    item={item}
                    labels={labels}
                    currentLang={currentLang}
                    onSelect={handleRoomSelect}
                  />
                )
              }
              if (activeTab === "user") {
                return (
                  <UserCard
                    key={key}
                    item={item}
                    labels={labels}
                    onSelect={handleUserSelect}
                  />
                )
              }
              return (
                <TeacherCard
                  key={key}
                  item={item}
                  labels={labels}
                  onSelect={handleTeacherSelect}
                />
              )
            })}
          </div>

          {isFetchingMore && <RecommendationSkeletonCard />}

          {!hasMore && (
            <p className="text-center text-xs text-slate-400 dark:text-neutral-500 py-2">
              {labels.endOfList || "Bạn đã xem hết đề xuất."}
            </p>
          )}

          <div ref={sentinelRef} aria-hidden="true" className="h-1" />
        </>
      )}
    </div>
  )
}

export default RecommendationsPage

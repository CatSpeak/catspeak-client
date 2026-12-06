import React, { useState } from "react"
import { useNavigate, useParams, useSearchParams } from "react-router-dom"
import { ChevronDown, Flame, Hash, RefreshCw, TrendingUp, Users } from "lucide-react"
import { getImageUrl } from "@/shared/utils/imageUtils"
import { useTimezone } from "@/shared/hooks/useTimezone"
import { useLanguage } from "@/shared/context/LanguageContext"
import { useGetTrendingTopicsQuery } from "@/store/api/social/searchApi"

const formatCount = (count) => {
  const numeric = Number(count)
  if (!Number.isFinite(numeric) || numeric <= 0) return "0"
  if (numeric >= 1000000) {
    return `${(numeric / 1000000).toFixed(1).replace(/\.0$/, "")}M`
  }
  if (numeric >= 1000) {
    return `${(numeric / 1000).toFixed(1).replace(/\.0$/, "")}K`
  }
  return numeric.toLocaleString()
}

const RANK_STYLES = {
  1: "bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20 font-bold",
  2: "bg-slate-500/10 text-slate-600 dark:text-slate-300 border border-slate-500/20 font-semibold",
  3: "bg-amber-700/10 text-amber-700 dark:text-amber-500 border border-amber-700/20 font-semibold",
}

const normalizeAvatars = (item) => {
  const raw = Array.isArray(item?.topAvatars)
    ? item.topAvatars
    : Array.isArray(item?.avatars)
      ? item.avatars
      : []

  return raw
    .slice(0, 3)
    .map((avatar, index) => {
      if (typeof avatar === "string") {
        return { key: `${avatar}-${index}`, src: avatar, name: "" }
      }
      return {
        key:
          avatar?.accountId ??
          avatar?.userId ??
          avatar?.id ??
          `${index}`,
        src: avatar?.avatarUrl || avatar?.avatar || avatar?.url || "",
        name: avatar?.name || avatar?.fullName || "",
      }
    })
    .filter((avatar) => avatar.src || avatar.name)
}

const TrendingAvatarCircle = ({ src = "" }) => {
  const [hasError, setHasError] = useState(false)
  const resolvedSrc = src ? getImageUrl(src) : ""

  if (resolvedSrc && !hasError) {
    return (
      <span className="inline-flex h-[18px] w-[18px] items-center justify-center rounded-full bg-slate-100 dark:bg-neutral-800 ring-1 ring-slate-200 dark:ring-neutral-700 overflow-hidden">
        <img
          src={resolvedSrc}
          alt=""
          onError={() => setHasError(true)}
          className="h-full w-full object-cover"
        />
      </span>
    )
  }

  return (
    <span className="inline-flex items-center justify-center w-[18px] h-[18px] rounded-full bg-slate-100 dark:bg-neutral-800 text-slate-500 dark:text-neutral-400 ring-1 ring-slate-200 dark:ring-neutral-700">
      <Users className="w-2.5 h-2.5" />
    </span>
  )
}

const CurrentTrendingWidget = ({
  languageCommunity = 1,
  collapsible = false,
  defaultOpen = true,
}) => {
  const navigate = useNavigate()
  const { lang } = useParams()
  const [searchParams] = useSearchParams()
  const { formatTimeAgo } = useTimezone()
  const { t } = useLanguage()
  const [isOpen, setIsOpen] = useState(defaultOpen)

  const currentTrend = searchParams.get("trend")
  const currentLang = lang || "en"

  const {
    data,
    isLoading,
    isError,
    isFetching,
    refetch,
  } = useGetTrendingTopicsQuery(languageCommunity)

  const trends = Array.isArray(data)
    ? data
    : Array.isArray(data?.data)
      ? data.data
      : []

  const handleSelectTrend = (item) => {
    if (!item?.keyword) return
    const params = new URLSearchParams()
    params.set("trend", item.keyword)

    const topPostId = item.top1PostId ?? item.topPostId
    if (topPostId !== undefined && topPostId !== null && topPostId !== "") {
      params.set("topPostId", String(topPostId))
    }

    const trendTitle = item.title || item.keyword
    if (trendTitle) params.set("trendTitle", trendTitle)

    navigate(
      `/${currentLang}/cat-speak/global-news?${params.toString()}`,
    )
  }

  const headerContent = (
    <>
      <div className="flex items-center gap-2 min-w-0">
        <div className="p-1.5 rounded-lg bg-rose-50 dark:bg-rose-950/40 text-cath-red-700 dark:text-rose-400 shrink-0">
          <Flame className="w-4 h-4 fill-current" />
        </div>
        <h3 className="font-bold text-sm text-slate-800 dark:text-neutral-100 truncate">
          {t.news?.trendingTitle || "Xu hướng hiện tại"}
        </h3>
      </div>
      <span className="text-[11px] font-medium text-slate-600 dark:text-neutral-400 flex items-center gap-1 shrink-0">
        <TrendingUp className="w-3 h-3" />
        {t.news?.trendingPast24h || "24h qua"}
      </span>
    </>
  )

  return (
    <div
      data-testid="current-trending-widget"
      className="shrink-0 rounded-2xl border border-slate-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 p-4 shadow-xs flex flex-col gap-3"
    >
      {collapsible ? (
        <button
          type="button"
          onClick={() => setIsOpen((prev) => !prev)}
          aria-expanded={isOpen}
          className="flex items-center justify-between gap-2 w-full text-left cursor-pointer rounded-lg -m-1 p-1 hover:bg-slate-50 dark:hover:bg-neutral-800/60 transition-colors"
        >
          {headerContent}
          <ChevronDown
            className={`w-4 h-4 shrink-0 text-slate-500 dark:text-neutral-400 transition-transform ${isOpen ? "rotate-180" : ""}`}
          />
        </button>
      ) : (
        <div className="flex items-center justify-between gap-2">
          {headerContent}
        </div>
      )}

      {(!collapsible || isOpen) && (
        <>
          {isLoading && (
            <div className="flex flex-col gap-3 py-1">
              {[1, 2, 3].map((item) => (
                <div key={item} className="flex items-center gap-3 animate-pulse">
                  <div className="w-7 h-7 rounded-lg bg-slate-200 dark:bg-neutral-800 shrink-0" />
                  <div className="flex flex-col gap-1.5 flex-1 min-w-0">
                    <div className="h-3.5 bg-slate-200 dark:bg-neutral-800 rounded-sm w-3/4" />
                    <div className="h-3 bg-slate-200 dark:bg-neutral-800 rounded-sm w-1/2" />
                  </div>
                </div>
              ))}
            </div>
          )}

          {!isLoading && isError && (
            <div className="py-4 flex flex-col items-center justify-center text-center gap-2">
              <p className="text-xs text-slate-600 dark:text-neutral-400">
                {t.news?.trendingLoadError ||
                  "Không thể tải dữ liệu xu hướng. Vui lòng thử lại."}
              </p>
              <button
                type="button"
                onClick={() => refetch()}
                disabled={isFetching}
                className="flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-lg text-cath-red-700 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/40 hover:bg-rose-100 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <RefreshCw className={`w-3 h-3 ${isFetching ? "animate-spin" : ""}`} />
                {t.news?.retry || "Thử lại"}
              </button>
            </div>
          )}

          {!isLoading && !isError && trends.length === 0 && (
            <div className="py-5 flex flex-col items-center justify-center text-center gap-1.5 text-slate-600 dark:text-neutral-400">
              <Hash className="w-6 h-6 stroke-1 text-slate-300 dark:text-neutral-600" />
              <p className="text-xs font-medium">
                {t.news?.trendingEmptyTitle || "Chưa có xu hướng nổi bật"}
              </p>
              <p className="text-[11px] text-slate-600 dark:text-neutral-400">
                {t.news?.trendingEmptyDesc ||
                  "Hãy tham gia thảo luận và chia sẻ bài viết đầu tiên!"}
              </p>
            </div>
          )}

          {!isLoading && !isError && trends.length > 0 && (
            <div className="flex flex-col gap-1.5">
              {trends.slice(0, 3).map((item, index) => {
                const rank = index + 1
                const title = item.title || item.keyword || ""
                const keyword = item.keyword || ""
                const isSelected =
                  Boolean(currentTrend) &&
                  Boolean(keyword) &&
                  currentTrend.toLowerCase() === keyword.toLowerCase()
                const trendTimestamp =
                  item.top1PostCreatedAt ?? item.trendingSince
                const timeAgo = trendTimestamp
                  ? formatTimeAgo(trendTimestamp)
                  : ""
                const category =
                  item.category || t.news?.trendingFeaturedTopic || ""
                const avatars = normalizeAvatars(item)

                return (
                  <button
                    key={`${item.trendId ?? item.top1PostId ?? index}-${keyword}`}
                    type="button"
                    onClick={() => handleSelectTrend(item)}
                    title={title}
                    className={`flex items-start gap-3 p-2 rounded-xl cursor-pointer text-left transition-all w-full ${
                      isSelected
                        ? "bg-rose-50 dark:bg-rose-950/30 border border-cath-red-700/30 dark:border-rose-500/30"
                        : "border border-transparent hover:bg-slate-50 dark:hover:bg-neutral-800/60"
                    }`}
                  >
                    <div
                      className={`w-6 h-6 rounded-md flex items-center justify-center text-xs shrink-0 mt-0.5 ${
                        RANK_STYLES[rank] ||
                        "bg-slate-100 dark:bg-neutral-800 text-slate-600"
                      }`}
                    >
                      #{rank}
                    </div>

                    <div className="flex flex-col min-w-0 flex-1 gap-1">
                      <span className="text-sm font-bold text-slate-900 dark:text-neutral-100 line-clamp-2 break-words">
                        {title}
                      </span>

                      <div className="flex items-center gap-2 min-w-0">
                        <div className="flex items-center -space-x-1.5 shrink-0">
                          {avatars.length > 0 ? (
                            avatars.map((avatar) => (
                              <TrendingAvatarCircle
                                key={avatar.key}
                                src={avatar.src}
                              />
                            ))
                          ) : (
                            <TrendingAvatarCircle />
                          )}
                        </div>

                        <span className="text-[11px] text-slate-600 dark:text-neutral-400 truncate min-w-0">
                          {[timeAgo, category]
                            .filter(Boolean)
                            .map((part) => `${part} · `)}
                          <span className="font-medium text-slate-700 dark:text-neutral-300">
                            {(
                              t.news?.postsCount || "{{count}} bài viết"
                            ).replace("{{count}}", formatCount(item.postCount))}
                          </span>
                        </span>
                      </div>
                    </div>
                  </button>
                )
              })}
            </div>
          )}
        </>
      )}
    </div>
  )
}

export default CurrentTrendingWidget

import React, { useState, useMemo, useRef } from "react"
import { Link, useNavigate, useParams } from "react-router-dom"
import { useLanguage } from "@/shared/context/LanguageContext"
import { Forward, MessageSquare, Newspaper } from "lucide-react"
import useSharePost from "@/shared/hooks/useSharePost"
import usePostReaction from "@/shared/hooks/usePostReaction"
import ShareModal from "./ShareModal"
import Carousel from "@/shared/components/ui/Carousel"
import { getImageUrl } from "@/shared/utils/imageUtils"
import { useTimezone } from "@/shared/hooks/useTimezone"
import ReactionsPopover, {
  ReactionIcon,
} from "@/shared/components/ui/ReactionsPopover"
import { ReactionBadge, NEWS_REACTIONS } from "./ReactionBadge"
import {
  normalizeReactions,
  getTotalReactionsCount,
} from "../utils/reactionUtils"
import {
  formatTopicTag,
  getCommunityLanguageId,
  isUsablePostTitle,
  isTopicInCommunity,
} from "../utils/newsUtils"
import Badge from "@/shared/components/ui/indicators/Badge"
import { formatCountUnit } from "@/shared/utils/pluralize"

/**
 * NewsCard — Figma "Card_Bản tin Catspeak" layout.
 *
 * Structure (top → bottom):
 *   1. Image area with media carousel + Share / Bookmark overlay
 *   2. Title + date
 *   3. Stats row: likes · comments · views
 *   4. Share modal + reactions popover
 */
const NewsCard = ({ news }) => {
  const navigate = useNavigate()
  const { lang } = useParams()
  const currentLang = lang || "en"
  const { t, language } = useLanguage()
  const newsCard = t.news?.newsCard
  const { formatTimeAgo } = useTimezone()

  /* ── API mutations & hooks ───────────────────────────────────────── */
  const { handleReact } = usePostReaction(news)
  const {
    shareUrl,
    sharePreview,
    isShareModalOpen,
    setIsShareModalOpen,
    handleShare,
    isSharing,
  } = useSharePost()

  /* ── Local state ───────────────────────────────────────────────── */
  const [showReactions, setShowReactions] = useState(false)
  const [isActionHovered, setIsActionHovered] = useState(false)
  const holdTimer = useRef(null)

  /* ── Derived ───────────────────────────────────────────────────── */
  const hasMedia = news.media && news.media.length > 0

  const totalReactions = useMemo(() => {
    const norm = normalizeReactions(news.reactions)
    return getTotalReactionsCount(
      norm,
      news.totalReactions !== undefined && news.totalReactions !== null
        ? news.totalReactions
        : 0,
    )
  }, [news.reactions, news.totalReactions])

  const totalComments =
    news.totalComments ??
    news.commentCount ??
    news.commentsCount ??
    news.comments?.length ??
    0
  const totalShares = news.totalShares ?? news.shareCount ?? 0

  const formattedTime = news.createDate ? formatTimeAgo(news.createDate) : ""

  const currentCommunityId = getCommunityLanguageId(currentLang)

  const communityTopics = useMemo(() => {
    const topics = Array.isArray(news.topics) ? news.topics : []
    return topics.filter((topic) =>
      isTopicInCommunity(topic, currentCommunityId),
    )
  }, [news.topics, currentCommunityId])

  const fallbackCategoryLabel = useMemo(() => {
    const first = communityTopics[0]
    const raw = first?.title || first?.Title || first?.slug || ""
    return String(raw).trim().replace(/^#+/, "")
  }, [communityTopics])

  /* ── Handlers ──────────────────────────────────────────────────── */
  const articlePath = `/${currentLang}/cat-speak/news/${
    news.sharedPost && news.postId != null
      ? news.postId
      : news.slug || news.postId
  }`

  const handleCardClick = () => {
    navigate(articlePath)
  }

  const handleTouchStart = () => {
    holdTimer.current = setTimeout(() => setShowReactions(true), 400)
  }

  const handleTouchEnd = () => {
    if (holdTimer.current) clearTimeout(holdTimer.current)
  }

  const handleTopicClick = (e, topic) => {
    e.preventDefault()
    e.stopPropagation()
    const topicId = topic.topicId ?? topic.TopicId ?? topic.id
    if (topicId !== undefined && topicId !== null) {
      navigate(`/${currentLang}/cat-speak/news?topicIds=${topicId}`)
    }
  }

  /* ── Derived: carousel images ────────────────────────────────────── */
  const displayTitle = isUsablePostTitle(news.title)
    ? news.title.trim()
    : news.sharedPost
      ? t.news?.newsDetail?.sharedPostFallback ||
        (language === "vi" ? "Bài viết được chia sẻ" : "Shared post")
      : ""
  const carouselImages = useMemo(() => {
    if (!hasMedia) return []
    return news.media.map((item) => {
      const fullUrl = getImageUrl(item.mediaUrl)
      const mobileUrl = item.mobileUrl ? getImageUrl(item.mobileUrl) : null
      const desktopUrl = item.desktopUrl ? getImageUrl(item.desktopUrl) : null
      const srcSetParts = []
      if (mobileUrl) srcSetParts.push(`${mobileUrl} 480w`)
      if (desktopUrl) srcSetParts.push(`${desktopUrl} 960w`)
      if (fullUrl) srcSetParts.push(`${fullUrl} 1920w`)
      return {
        url: desktopUrl || fullUrl,
        srcSet: srcSetParts.length > 1 ? srcSetParts.join(", ") : undefined,
        sizes: srcSetParts.length > 1 ? "(max-width: 767px) 480px, 960px" : undefined,
        alt: displayTitle,
      }
    })
  }, [hasMedia, news.media, displayTitle])

  /* ── Render ────────────────────────────────────────────────────── */
  return (
    <div
      onClick={handleCardClick}
      onMouseLeave={() => setIsActionHovered(false)}
      className={`flex flex-col bg-white dark:bg-[#1A1A1A] border border-border dark:border-[#3F3F3F] rounded-xl cursor-pointer hover:shadow-md transition-all duration-200 overflow-visible relative ${
        !isActionHovered
          ? "group hover:bg-[#F2F2F2] dark:hover:bg-[#272727] active:bg-[#E6E6E6] dark:active:bg-[#3D3D3D]"
          : ""
      } ${showReactions ? "z-40" : ""}`}
    >
      {/* ── Image area ───────────────────────────────────────────── */}
      <div className="relative w-full aspect-video rounded-t-xl overflow-hidden bg-neutral-100 dark:bg-[#242424]">
        {hasMedia ? (
          <div className="w-full h-full rounded-t-xl rounded-b-none overflow-hidden">
            <div className="w-full h-full transition-[filter] duration-150 ease-out group-hover:brightness-[0.96] dark:group-hover:brightness-[1.08]">
              {carouselImages.length === 1 ? (
                <img
                  src={carouselImages[0].url}
                  srcSet={carouselImages[0].srcSet}
                  sizes={carouselImages[0].srcSet ? "(max-width: 767px) 480px, 960px" : undefined}
                  alt={carouselImages[0].alt || news.title || ""}
                  loading="lazy"
                  decoding="async"
                  className="w-full h-full object-contain"
                />
              ) : (
                <Carousel
                  images={carouselImages}
                  autoPlay
                  interval={5000}
                  className="w-full rounded-t-xl rounded-b-none aspect-video"
                  objectFit="contain"
                  showIndicators={false}
                />
              )}
            </div>
          </div>
        ) : (
          <div className="w-full h-full rounded-t-xl overflow-hidden">
            <div className="relative w-full h-full flex flex-col items-center justify-center gap-2.5 p-6 text-center bg-gradient-to-br from-cath-red-900/[0.07] via-white to-rose-50 dark:from-cath-red-950/25 dark:via-[#1F1F1F] dark:to-[#151515] transition-[filter] duration-150 ease-out group-hover:brightness-[0.98] dark:group-hover:brightness-[1.05]">
              <span
                aria-hidden="true"
                className="pointer-events-none absolute -right-8 -top-8 h-24 w-24 rounded-full bg-cath-red-900/10 blur-2xl dark:bg-cath-red-1000/15"
              />
              <span className="relative inline-flex h-11 w-11 items-center justify-center rounded-2xl border border-cath-red-900/15 bg-white/80 text-cath-red-800 shadow-xs dark:border-red-900/40 dark:bg-white/5 dark:text-red-300">
                <Newspaper size={20} strokeWidth={1.75} aria-hidden="true" />
              </span>
              <span className="relative inline-flex max-w-[85%] items-center rounded-full border border-cath-red-900/15 bg-white/70 px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-cath-red-800 dark:border-red-900/40 dark:bg-white/5 dark:text-red-300">
                <span className="truncate">
                  {fallbackCategoryLabel ||
                    newsCard?.categoryFallback ||
                    "CatSpeak News"}
                </span>
              </span>
            </div>
          </div>
        )}
      </div>

      {/* ── Content ──────────────────────────────────────────────── */}
      <div className="flex flex-col p-4 flex-1">
        {communityTopics.length > 0 && (
          <div
            className="flex flex-wrap items-center gap-1.5 mb-2"
            onClick={(e) => e.stopPropagation()}
          >
            {communityTopics.slice(0, 2).map((topic, index) => {
              const id = topic.topicId ?? topic.TopicId ?? topic.id ?? index
              const title = topic.title || topic.Title || topic.slug || ""
              const tag = formatTopicTag(title)
              if (!tag) return null

              return (
                <Badge
                  key={id}
                  role="button"
                  tabIndex={0}
                  onClick={(e) => handleTopicClick(e, topic)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      handleTopicClick(e, topic)
                    }
                  }}
                  className="!cursor-pointer !shadow-none !bg-cath-red-900/10 !text-cath-red-800 !border !border-cath-red-900/15 transition-colors hover:!bg-cath-red-900/15 hover:!text-cath-red-900 dark:!bg-cath-red-950/20 dark:!text-red-300 dark:!border-red-900/40 dark:hover:!bg-cath-red-950/30 select-none"
                  title={tag}
                >
                  {tag}
                </Badge>
              )
            })}
          </div>
        )}
        <h3 className="font-bold text-base text-foreground dark:text-white break-words">
          <Link
            to={articlePath}
            onClick={(e) => e.stopPropagation()}
            className="block font-bold text-base text-foreground dark:text-white break-words hover:text-cath-red-700 dark:hover:text-red-400 transition-colors"
          >
            {displayTitle}
          </Link>
        </h3>
        {news.excerpt && (
          <p className="text-sm text-[#4a4a4a] dark:text-neutral-300 line-clamp-2 mb-2">
            {news.excerpt}
          </p>
        )}
        {/* Inline dot-separated metadata row matching PostHeader */}
        <div className="flex items-center flex-wrap gap-x-2 text-sm text-secondary dark:text-[#AAAAAA]">
          {formattedTime && (
            <span className="whitespace-nowrap">{formattedTime}</span>
          )}
          {formattedTime && news.viewCount != null && (
            <span className="w-1 h-1 rounded-full bg-secondary dark:bg-[#AAAAAA] shrink-0" />
          )}
          <span className="whitespace-nowrap">
            {news.viewCount || 0}{" "}
            {formatCountUnit(
              news.viewCount || 0,
              newsCard?.view || "view",
              newsCard?.views || "views",
              language,
            )}
          </span>
        </div>
      </div>

      {/* ── Action bar ────────────────────────────────────────────── */}
      <div
        className="grid grid-cols-3 border-t border-border dark:border-[#3F3F3F] rounded-b-xl overflow-visible transition-colors duration-200"
        onPointerDown={(e) => e.stopPropagation()}
        onClick={(e) => e.stopPropagation()}
        onMouseEnter={() => setIsActionHovered(true)}
        onMouseLeave={() => setIsActionHovered(false)}
      >
        <div
          className={`group/reactions relative flex items-center justify-center overflow-visible ${
            showReactions ? "z-50" : ""
          }`}
          onMouseEnter={() => setShowReactions(true)}
          onMouseLeave={() => setShowReactions(false)}
        >
          <button
            onClick={(e) => {
              const type = news.currentUserReaction || "Like"
              handleReact(e, type)
            }}
            className="w-full h-12 flex items-center justify-center gap-2 transition-colors hover:bg-neutral-100 dark:hover:bg-[#272727] active:bg-[#E6E6E6] dark:active:bg-[#3D3D3D] rounded-bl-xl cursor-pointer"
          >
            <ReactionBadge type={news.currentUserReaction} />
            <span className="text-sm text-secondary dark:text-[#AAAAAA]">
              {totalReactions}
            </span>
          </button>

          {/* Reactions popover */}
          <ReactionsPopover
            show={showReactions}
            onClose={() => setShowReactions(false)}
            onSelect={(e, type) => handleReact(e, type)}
            reactions={NEWS_REACTIONS}
            iconSize={20}
          />

          {/* Touch hold for mobile reactions */}
          <div
            className="hidden"
            onTouchStart={handleTouchStart}
            onTouchEnd={handleTouchEnd}
            onTouchMove={handleTouchEnd}
            onMouseLeave={() => setShowReactions(false)}
          />
        </div>

        {/* Comments */}
        <Link
          to={articlePath}
          onClick={(e) => e.stopPropagation()}
          className="w-full h-12 flex items-center justify-center gap-2 transition-colors hover:bg-neutral-100 dark:hover:bg-[#272727] active:bg-[#E6E6E6] dark:active:bg-[#3D3D3D] cursor-pointer"
          aria-label={newsCard?.comments || "Bình luận"}
        >
          <MessageSquare
            size={20}
            className="text-secondary dark:text-[#AAAAAA]"
          />
          <span className="text-sm text-secondary dark:text-[#AAAAAA]">
            {totalComments}
          </span>
        </Link>

        {/* Share */}
        <button
          onClick={(e) => handleShare(e, news)}
          className="w-full h-12 flex items-center justify-center gap-2 transition-colors hover:bg-neutral-100 dark:hover:bg-[#272727] active:bg-[#E6E6E6] dark:active:bg-[#3D3D3D] rounded-br-xl cursor-pointer"
          aria-label={newsCard?.share || "Share"}
          aria-busy={isSharing || undefined}
        >
          <Forward size={20} className="text-secondary dark:text-[#AAAAAA]" />
          <span className="text-sm text-secondary dark:text-[#AAAAAA]">
            {totalShares}
          </span>
        </button>
      </div>

      {/* ── Modals ───────────────────────────────────────────────── */}
      <div
        onClick={(e) => e.stopPropagation()}
        onPointerDown={(e) => e.stopPropagation()}
      >
        <ShareModal
          open={isShareModalOpen}
          onClose={() => setIsShareModalOpen(false)}
          shareUrl={shareUrl}
          preview={sharePreview}
        />
      </div>
    </div>
  )
}

NewsCard.displayName = "NewsCard"

export default React.memo(NewsCard)

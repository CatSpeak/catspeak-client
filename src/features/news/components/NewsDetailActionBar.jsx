import React, { useState, useRef, useEffect } from "react"
import { Forward, MessageSquare, ThumbsUp } from "lucide-react"
import { useLanguage } from "@/shared/context/LanguageContext"
import ReactionsPopover from "@/shared/components/ui/ReactionsPopover"
import PillButton from "@/shared/components/ui/buttons/PillButton"
import { ReactionBadge, NEWS_REACTIONS } from "./ReactionBadge"
import ReactionStackedBadges from "./ReactionStackedBadges"
import ShareModal from "./ShareModal"
import useSharePost from "@/shared/hooks/useSharePost"
import {
  normalizeReactions,
  getTotalReactionsCount,
} from "../utils/reactionUtils"
import { useGetPostReactionsQuery } from "@/store/api/social/postsApi"

const NewsDetailActionBar = ({
  newsItem,
  reactions: propReactions,
  handleReact,
  handleShare,
  onCommentClick,
}) => {
  const { t } = useLanguage()
  const [showReactions, setShowReactions] = useState(false)
  const holdTimer = useRef(null)
  const closeTimer = useRef(null)

  const {
    shareUrl,
    sharePreview,
    isShareModalOpen,
    setIsShareModalOpen,
    handleShare: internalShare,
  } = useSharePost()

  const postId = newsItem?.postId
  const { data: fetchedReactions } = useGetPostReactionsQuery(postId, {
    skip: !postId || Boolean(propReactions),
  })
  const reactions = propReactions || fetchedReactions

  const handleMouseEnter = () => {
    if (closeTimer.current) {
      clearTimeout(closeTimer.current)
      closeTimer.current = null
    }
    setShowReactions(true)
  }

  const handleMouseLeave = () => {
    if (closeTimer.current) clearTimeout(closeTimer.current)
    closeTimer.current = setTimeout(() => {
      setShowReactions(false)
    }, 200)
  }

  const handleTouchStart = () => {
    holdTimer.current = setTimeout(() => setShowReactions(true), 400)
  }

  const handleTouchEnd = () => {
    if (holdTimer.current) clearTimeout(holdTimer.current)
  }

  const handleSelectReaction = (type) => {
    if (closeTimer.current) clearTimeout(closeTimer.current)
    setShowReactions(false)
    handleReact?.(type)
  }

  const handleCloseReactions = () => {
    if (closeTimer.current) clearTimeout(closeTimer.current)
    setShowReactions(false)
  }

  useEffect(() => {
    return () => {
      if (holdTimer.current) clearTimeout(holdTimer.current)
      if (closeTimer.current) clearTimeout(closeTimer.current)
    }
  }, [])

  const getReactionLabel = () => {
    if (newsItem?.currentUserReaction === "Love")
      return t.news?.newsDetail?.love || "Yêu"
    if (newsItem?.currentUserReaction === "Haha")
      return t.news?.newsDetail?.haha || "Haha"
    return t.news?.newsDetail?.like || "Thích"
  }

  const normalized = normalizeReactions(reactions)
  const totalReactions = getTotalReactionsCount(
    normalized,
    newsItem?.totalReactions !== undefined && newsItem?.totalReactions !== null
      ? newsItem.totalReactions
      : 0,
  )
  const totalComments = newsItem?.totalComments ?? newsItem?.commentCount ?? 0
  const shareCount = newsItem?.totalShares ?? newsItem?.shareCount ?? 0

  const onShareClick = (e) => {
    if (handleShare) {
      handleShare(e)
      return
    }

    internalShare(e, newsItem)
  }

  return (
    <div className="flex flex-col">
      {/* ── Stats row: Stacked reaction badges on the right (matching ProfilePostCard) ── */}
      <div className="flex items-center justify-end text-sm text-secondary dark:text-[#AAAAAA] mb-4 empty:hidden">
        <ReactionStackedBadges
          postId={postId}
          reactions={reactions}
          totalReactions={totalReactions}
        />
      </div>

      {/* ── 3-Column Action Bar (Using PillButton) ── */}
      <div
        className="grid grid-cols-3 gap-2 overflow-visible"
        onPointerDown={(e) => e.stopPropagation()}
      >
        {/* Like / Reactions button */}
        <div
          className={`group/reactions relative flex items-center justify-center overflow-visible w-full ${
            showReactions ? "z-50" : ""
          }`}
          onMouseEnter={handleMouseEnter}
          onMouseLeave={handleMouseLeave}
          onTouchStart={handleTouchStart}
          onTouchEnd={handleTouchEnd}
          onTouchMove={handleTouchEnd}
        >
          <PillButton
            variant="secondary"
            className="w-full"
            onClick={() => {
              const type = newsItem?.currentUserReaction || "Like"
              handleReact(type)
            }}
            aria-label={getReactionLabel()}
            startIcon={
              newsItem?.currentUserReaction ? (
                <ReactionBadge type={newsItem.currentUserReaction} size={20} />
              ) : (
                <ThumbsUp size={20} />
              )
            }
          >
            {totalReactions}
          </PillButton>

          {/* Reactions Popover */}
          <ReactionsPopover
            show={showReactions}
            onClose={handleCloseReactions}
            onSelect={(_, type) => handleSelectReaction(type)}
            reactions={NEWS_REACTIONS}
            iconSize={20}
          />
        </div>

        {/* Comment button */}
        <PillButton
          variant="secondary"
          className="w-full"
          onClick={onCommentClick}
          aria-label={t.news?.newsDetail?.comment || "Bình luận"}
          startIcon={<MessageSquare size={20} />}
        >
          {totalComments}
        </PillButton>

        {/* Share button */}
        <PillButton
          variant="secondary"
          className="w-full"
          onClick={onShareClick}
          aria-label={t.news?.newsDetail?.share || "Chia sẻ"}
          startIcon={<Forward size={20} />}
        >
          {shareCount}
        </PillButton>
      </div>

      {!handleShare && (
        <ShareModal
          open={isShareModalOpen}
          onClose={() => setIsShareModalOpen(false)}
          shareUrl={shareUrl}
          preview={sharePreview}
        />
      )}
    </div>
  )
}

export default NewsDetailActionBar

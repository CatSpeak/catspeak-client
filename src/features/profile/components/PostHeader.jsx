import React, { useMemo } from "react"
import { useNavigate } from "react-router-dom"
import {
  MoreHorizontal,
  Edit,
  Trash2,
  Flag,
  Bookmark,
  BookmarkCheck,
  Share2,
  Globe,
  Users,
  Lock,
} from "lucide-react"
import Avatar from "@/shared/components/ui/Avatar"
import { IconButton } from "@/shared/components/ui/buttons"
import Popover from "@/shared/components/ui/Popover"
import MenuItem, { MenuList } from "@/shared/components/ui/MenuItem"
import TeacherBadge from "@/shared/components/ui/TeacherBadge"
import { useLanguage } from "@/shared/context/LanguageContext"
import { useTimezone } from "@/shared/hooks/useTimezone"
import {
  getCommunityName,
  getLocalizedCommunityName,
} from "@/features/news/utils/newsUtils"
import { China, Japan, UK, VietNam } from "@/shared/assets/icons/flags"

const COMMUNITY_BY_ID = {
  1: "English",
  2: "Chinese",
  3: "Japanese",
  4: "Vietnamese",
}

const COMMUNITY_FLAGS = {
  English: UK,
  Chinese: China,
  Japanese: Japan,
  Vietnamese: VietNam,
}

const resolveCommunityName = (value) => {
  if (value === null || value === undefined) return null
  if (typeof value === "number") return COMMUNITY_BY_ID[value] || null

  const raw = String(value).trim()
  if (!raw) return null
  if (/^\d+$/.test(raw)) return COMMUNITY_BY_ID[Number(raw)] || null

  return getCommunityName(raw)
}

const isUserTeacher = (user) =>
  Boolean(user?.isTeacher ?? user?.authorIsTeacher)

const PostHeader = ({
  post,
  isOwnProfile,
  onEdit,
  onDelete,
  canReport = false,
  onReport,
  canSave = false,
  isSaved = false,
  isSaving = false,
  onSave,
  onShare,
}) => {
  const { t, language } = useLanguage()
  const { formatTimeAgo } = useTimezone()
  const navigate = useNavigate()
  const authorAccountId = post.accountId || post.authorId || post.userId
  const isTeacher = isUserTeacher(post)

  const formattedTime = post.createDate
    ? formatTimeAgo(post.createDate)
    : t.profile?.post?.header?.justNow || "Vừa xong"

  const privacyKey = String(post.privacy ?? "").toLowerCase()
  const privacyOptions = {
    public: {
      label: t.profile?.post?.header?.privacy?.public || "Công khai",
      icon: Globe,
    },
    "1": {
      label: t.profile?.post?.header?.privacy?.public || "Công khai",
      icon: Globe,
    },
    friendsonly: {
      label: t.profile?.post?.header?.privacy?.friendsOnly || "Bạn bè",
      icon: Users,
    },
    "2": {
      label: t.profile?.post?.header?.privacy?.friendsOnly || "Bạn bè",
      icon: Users,
    },
    private: {
      label: t.profile?.post?.header?.privacy?.private || "Chỉ mình tôi",
      icon: Lock,
    },
    "3": {
      label: t.profile?.post?.header?.privacy?.private || "Chỉ mình tôi",
      icon: Lock,
    },
  }
  const privacyStatus = privacyOptions[privacyKey]
  const privacyText = privacyStatus?.label ?? post.privacy
  const PrivacyIcon = privacyStatus?.icon

  const communityName = resolveCommunityName(post.languageCommunity)

  const communityConfig = useMemo(() => {
    if (!communityName || communityName === "All") return null
    const flag = COMMUNITY_FLAGS[communityName]
    if (!flag) return null
    return {
      flag,
      label: getLocalizedCommunityName(communityName, t),
    }
  }, [communityName, t])

  const handleProfileClick = (e) => {
    if (authorAccountId) {
      e.preventDefault?.()
      e.stopPropagation()
      navigate(`/workspace/profile/${authorAccountId}`)
    }
  }

  return (
    <div className="flex items-center gap-2 justify-between">
      <div className="flex items-center gap-4">
        <div
          onClick={handleProfileClick}
          className={`relative inline-flex items-center justify-center shrink-0 min-w-[48px] min-h-[48px] -m-1 p-1 rounded-full group ${
            authorAccountId ? "cursor-pointer touch-manipulation" : ""
          }`}
          role={authorAccountId ? "button" : undefined}
          tabIndex={authorAccountId ? 0 : undefined}
          onKeyDown={(e) => {
            if (authorAccountId && (e.key === "Enter" || e.key === " ")) {
              handleProfileClick(e)
            }
          }}
          aria-label={post.authorName || "User"}
        >
          <Avatar
            size={40}
            src={post.avatarUrl}
            name={post.authorName || "User"}
            hoverScale={false}
            className="group-hover:opacity-85"
          />
        </div>
        <div>
          <div className="flex items-center gap-1 min-w-0">
            <h3
              onClick={handleProfileClick}
              className={`font-bold truncate inline-flex items-center min-h-[48px] -my-3 py-3 ${authorAccountId ? "cursor-pointer hover:text-cath-red-700 dark:hover:text-red-400 transition-colors touch-manipulation" : ""}`}
            >
              {post.authorName || "User"}
            </h3>
            {isTeacher && <TeacherBadge />}
          </div>

          <div className="text-sm text-secondary dark:text-[#AAAAAA] flex items-center flex-wrap gap-x-2">
            <span className="whitespace-nowrap">{formattedTime}</span>

            {communityConfig && (
              <>
                <span className="w-1 h-1 rounded-full bg-secondary dark:bg-[#AAAAAA] shrink-0" />
                <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
                  <span className="flex h-3.5 w-3.5 shrink-0 overflow-hidden rounded-full border border-border">
                    <img
                      src={communityConfig.flag}
                      alt=""
                      className="block h-full w-full object-cover"
                    />
                  </span>
                  <span>{communityConfig.label}</span>
                </span>
              </>
            )}

            {privacyText && (
              <>
                <span className="w-1 h-1 rounded-full bg-secondary dark:bg-[#AAAAAA] shrink-0" />
                {PrivacyIcon ? (
                  <span
                    role="img"
                    aria-label={privacyText}
                    title={privacyText}
                    className="inline-flex items-center text-secondary dark:text-[#AAAAAA]"
                  >
                    <PrivacyIcon size={14} aria-hidden="true" />
                  </span>
                ) : (
                  <span className="whitespace-nowrap">{privacyText}</span>
                )}
              </>
            )}
          </div>
        </div>
      </div>

      {isOwnProfile || canSave || onShare || (canReport && onReport) ? (
        <Popover
          placement="bottom-right"
          trigger={
            <IconButton variant="ghost">
              <MoreHorizontal />
            </IconButton>
          }
          content={(close) => (
            <MenuList className="w-48">
              {isOwnProfile && (
                <>
                  <MenuItem
                    icon={<Edit />}
                    label={t.profile?.post?.header?.edit || "Chỉnh sửa"}
                    onClick={() => {
                      onEdit()
                      close()
                    }}
                  />
                  <MenuItem
                    icon={<Trash2 className="text-red-600 dark:text-red-400" />}
                    label={
                      <span className="text-red-600 dark:text-red-400">
                        {t.profile?.post?.header?.delete || "Xóa bài viết"}
                      </span>
                    }
                    hoverBg="hover:bg-red-50 dark:hover:bg-red-950/30 group-hover:bg-red-50 dark:group-hover:bg-red-950/30"
                    onClick={() => {
                      onDelete()
                      close()
                    }}
                  />
                </>
              )}
              {canSave && (
                <MenuItem
                  icon={isSaved ? <BookmarkCheck /> : <Bookmark />}
                  label={
                    isSaved
                      ? t.profile?.post?.header?.unsavePost || "Remove saved post"
                      : t.profile?.post?.header?.savePost || "Save post"
                  }
                  disabled={isSaving}
                  onClick={() => {
                    close()
                    onSave?.()
                  }}
                />
              )}
              {onShare && (
                <MenuItem
                  icon={<Share2 />}
                  label={t.profile?.post?.header?.sharePost || "Share to wall"}
                  onClick={() => {
                    close()
                    onShare()
                  }}
                />
              )}
              {canReport && onReport && (
                <MenuItem
                  icon={<Flag className="text-red-600 dark:text-red-400" />}
                  label={
                    <span className="text-red-600 dark:text-red-400">
                      {t?.catSpeak?.reels?.detail?.reportModal?.title ||
                        (language === "vi" ? "Báo cáo bài viết" : "Report post")}
                    </span>
                  }
                  hoverBg="hover:bg-red-50 dark:hover:bg-red-950/30 group-hover:bg-red-50 dark:group-hover:bg-red-950/30"
                  onClick={() => {
                    close()
                    onReport()
                  }}
                />
              )}
            </MenuList>
          )}
        />
      ) : null}
    </div>
  )
}

export default PostHeader

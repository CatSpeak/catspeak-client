import React, { useMemo, useState } from "react"
import { Link, useNavigate, useParams } from "react-router-dom"
import { BadgeCheck, Sparkles, Star, Users } from "lucide-react"
import { toast } from "react-hot-toast"
import { useLanguage } from "@/shared/context/LanguageContext"
import { useSidebar } from "@/shared/context/SidebarContext"
import { useAuth } from "@/features/auth/hooks/useAuth"
import { useAuthModal } from "@/shared/context/AuthModalContext"
import { useGetSidebarRecommendationsQuery } from "@/store/api/social/recommendationsApi"
import {
  formatRecommendationCount,
  getLanguageLabel,
  getRecommendationInitials,
  getSafeRecommendationImageUrl,
  getTeacherRecommendationPath,
  getUserRecommendationPath,
} from "../../utils/recommendationUtils"

const TABS = [
  { key: "teacher", listKey: "teachers", labelKey: "tabTeacher", fallback: "Giáo viên" },
  { key: "group", listKey: "groups", labelKey: "tabGroup", fallback: "Nhóm học" },
  { key: "user", listKey: "users", labelKey: "tabUser", fallback: "Cá nhân" },
]

const toList = (value) => (Array.isArray(value) ? value : [])

const InitialsBadge = ({ name, className = "", square = false }) => (
  <div
    className={`shrink-0 flex items-center justify-center bg-rose-50 dark:bg-rose-950/40 text-cath-red-700 dark:text-rose-400 font-bold text-xs ${
      square ? "rounded-xl" : "rounded-full"
    } ${className}`}
  >
    {getRecommendationInitials(name)}
  </div>
)

const TeacherRow = ({ item, onSelect, labels }) => {
  const [failed, setFailed] = useState(false)
  const avatarUrl = getSafeRecommendationImageUrl(item?.avatarUrl)
  const name = item?.fullName || labels.unnamedTeacher || "Giáo viên"
  const primaryLanguage = getLanguageLabel(
    item?.languagesTeach?.[0]?.language,
    labels.languages,
  )
  const subtitle = item?.headline || primaryLanguage
  const studentCount = Number(item?.studentCount) || 0

  return (
    <button
      type="button"
      onClick={() => onSelect(item)}
      className="group cursor-pointer flex items-center gap-3 w-full text-left rounded-xl p-2 hover:bg-slate-50 dark:hover:bg-neutral-800/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cath-red-700/30 transition-colors"
    >
      {avatarUrl && !failed ? (
        <img
          src={avatarUrl}
          alt={name}
          onError={() => setFailed(true)}
          className="w-10 h-10 rounded-full object-cover shrink-0 ring-1 ring-slate-200/80 dark:ring-neutral-700/80 bg-slate-50 dark:bg-neutral-800"
        />
      ) : (
        <InitialsBadge name={name} className="w-10 h-10" />
      )}

      <div className="flex flex-col min-w-0 flex-1 gap-0.5">
        <span className="flex items-center gap-1 min-w-0">
          <span className="text-sm font-semibold text-slate-800 dark:text-neutral-100 group-hover:text-cath-red-700 dark:group-hover:text-rose-400 transition-colors truncate">
            {name}
          </span>
          {item?.isVerified && (
            <BadgeCheck className="w-3.5 h-3.5 text-sky-500 shrink-0" />
          )}
        </span>
        <span className="text-xs text-slate-500 dark:text-neutral-400 truncate">
          {subtitle}
        </span>
        <span className="flex items-center gap-2 text-[11px] text-slate-500 dark:text-neutral-400">
          <span className="flex items-center gap-0.5">
            <Star className="w-3 h-3 fill-amber-400 text-amber-400" />
            {Number(item?.rating) > 0 ? Number(item.rating).toFixed(1) : "—"}
          </span>
          <span className="flex items-center gap-0.5">
            <Users className="w-3 h-3" />
            {formatRecommendationCount(studentCount)}
          </span>
        </span>
      </div>
    </button>
  )
}

const GroupRow = ({ item, onSelect, labels }) => {
  const [failed, setFailed] = useState(false)
  const thumbnailUrl = getSafeRecommendationImageUrl(item?.thumbnailUrl)
  const name = item?.name || labels.unnamedRoom || "Phòng học"
  const current = Number(item?.currentParticipantCount) || 0
  const max = Number(item?.maxParticipants) || 0
  const participantText = item?.isFull || max > 0 ? `${current}/${max}` : `${current}`

  return (
    <button
      type="button"
      onClick={() => onSelect(item)}
      className="group cursor-pointer flex items-center gap-3 w-full text-left rounded-xl p-2 hover:bg-slate-50 dark:hover:bg-neutral-800/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cath-red-700/30 transition-colors"
    >
      {thumbnailUrl && !failed ? (
        <img
          src={thumbnailUrl}
          alt={name}
          onError={() => setFailed(true)}
          className="w-10 h-10 rounded-xl object-cover shrink-0 ring-1 ring-slate-200/80 dark:ring-neutral-700/80 bg-slate-50 dark:bg-neutral-800"
        />
      ) : (
        <InitialsBadge name={name} className="w-10 h-10" square />
      )}

      <div className="flex flex-col min-w-0 flex-1 gap-0.5">
        <span className="text-sm font-semibold text-slate-800 dark:text-neutral-100 group-hover:text-cath-red-700 dark:group-hover:text-rose-400 transition-colors line-clamp-2 leading-snug">
          {name}
        </span>
        <span className="flex items-center gap-2 text-[11px] text-slate-500 dark:text-neutral-400">
          <span className="flex items-center gap-0.5">
            <Users className="w-3 h-3" />
            {participantText}
          </span>
          <span className="truncate">
            {getLanguageLabel(item?.languageType, labels.languages)}
          </span>
        </span>
      </div>
    </button>
  )
}

const UserRow = ({ item, onSelect, labels }) => {
  const [failed, setFailed] = useState(false)
  const avatarUrl = getSafeRecommendationImageUrl(item?.avatarUrl)
  const name = item?.displayName || item?.username || labels.unnamedUser || "Cá nhân"
  const postCount = Number(item?.postCount) || 0

  return (
    <button
      type="button"
      onClick={() => onSelect(item)}
      className="group cursor-pointer flex items-center gap-3 w-full text-left rounded-xl p-2 hover:bg-slate-50 dark:hover:bg-neutral-800/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cath-red-700/30 transition-colors"
    >
      {avatarUrl && !failed ? (
        <img
          src={avatarUrl}
          alt={name}
          onError={() => setFailed(true)}
          className="w-10 h-10 rounded-full object-cover shrink-0 ring-1 ring-slate-200/80 dark:ring-neutral-700/80 bg-slate-50 dark:bg-neutral-800"
        />
      ) : (
        <InitialsBadge name={name} className="w-10 h-10" />
      )}

      <div className="flex flex-col min-w-0 flex-1 gap-0.5">
        <span className="text-sm font-semibold text-slate-800 dark:text-neutral-100 group-hover:text-cath-red-700 dark:group-hover:text-rose-400 transition-colors truncate">
          {name}
        </span>
        <span className="text-[11px] text-slate-500 dark:text-neutral-400 truncate">
          {item?.roleTag || getLanguageLabel(item?.preferredLanguage, labels.languages)}
          {" · "}
          {postCount} {labels.posts || "bài viết"}
        </span>
      </div>
    </button>
  )
}

const RecommendationSidebarWidget = ({ languageCommunity = 1 }) => {
  const navigate = useNavigate()
  const { lang } = useParams()
  const { t } = useLanguage()
  const { isDesktopExpanded } = useSidebar()
  const { isAuthenticated } = useAuth()
  const { openAuthModal } = useAuthModal()
  const [activeTab, setActiveTab] = useState("teacher")

  const { data, isLoading, isError } =
    useGetSidebarRecommendationsQuery(languageCommunity)

  const labels = t?.news?.recommendations || {}
  const currentLang = lang || "en"

  const lists = useMemo(
    () => ({
      teacher: toList(data?.teachers),
      group: toList(data?.groups),
      user: toList(data?.users),
    }),
    [data],
  )

  const availableTabs = TABS.filter((tab) => lists[tab.key].length > 0)
  const effectiveTab = availableTabs.some((tab) => tab.key === activeTab)
    ? activeTab
    : availableTabs[0]?.key || "teacher"

  // BR-DX-15: fail silently — never surface recommendation failures.
  if (isError) return null
  if (!isLoading && availableTabs.length === 0) return null

  const visibilityClass = isDesktopExpanded ? "hidden xl:flex" : "flex"

  const handleTeacherSelect = (item) => {
    const path = getTeacherRecommendationPath(currentLang, item)
    if (path) navigate(path)
  }

  const handleUserSelect = (item) => {
    const path = getUserRecommendationPath(currentLang, item)
    if (path) navigate(path)
  }

  const handleGroupSelect = (item) => {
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

  const renderRow = (type, item, index) => {
    if (type === "teacher") {
      return (
        <TeacherRow
          key={`teacher-${item?.accountId ?? index}`}
          item={item}
          labels={labels}
          onSelect={handleTeacherSelect}
        />
      )
    }
    if (type === "group") {
      return (
        <GroupRow
          key={`group-${item?.roomId ?? index}`}
          item={item}
          labels={labels}
          onSelect={handleGroupSelect}
        />
      )
    }
    return (
      <UserRow
        key={`user-${item?.accountId ?? index}`}
        item={item}
        labels={labels}
        onSelect={handleUserSelect}
      />
    )
  }

  return (
    <div
      data-testid="recommendation-sidebar-widget"
      className={`${visibilityClass} shrink-0 flex-col gap-3 rounded-2xl border border-slate-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 p-4 shadow-xs`}
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <div className="p-1.5 rounded-lg bg-rose-50 dark:bg-rose-950/40 text-cath-red-700 dark:text-rose-400 shrink-0">
            <Sparkles className="w-4 h-4" />
          </div>
          <h3 className="font-bold text-sm text-slate-800 dark:text-neutral-100 truncate">
            {labels.sidebarTitle || "Gợi ý kết nối & học tập"}
          </h3>
        </div>
        <span className="shrink-0 rounded-full bg-rose-50 dark:bg-rose-950/40 px-2 py-0.5 text-[10px] font-semibold text-cath-red-700 dark:text-rose-400">
          {labels.badge || "Đề xuất"}
        </span>
      </div>

      {isLoading ? (
        <div className="flex flex-col gap-3 py-1">
          {[1, 2, 3].map((item) => (
            <div key={item} className="flex items-center gap-3 animate-pulse">
              <div className="w-10 h-10 rounded-full bg-slate-200 dark:bg-neutral-800 shrink-0" />
              <div className="flex flex-col gap-1.5 flex-1 min-w-0">
                <div className="h-3.5 bg-slate-200 dark:bg-neutral-800 rounded-sm w-3/4" />
                <div className="h-3 bg-slate-200 dark:bg-neutral-800 rounded-sm w-1/2" />
              </div>
            </div>
          ))}
        </div>
      ) : (
        <>
          <div className="flex items-center gap-1 rounded-xl bg-slate-100 dark:bg-neutral-800 p-1">
            {availableTabs.map((tab) => {
              const isActive = effectiveTab === tab.key
              return (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setActiveTab(tab.key)}
                  aria-pressed={isActive}
                  className={`cursor-pointer flex-1 px-2 py-1.5 rounded-lg text-xs whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cath-red-700/30 transition-colors ${
                    isActive
                      ? "bg-white dark:bg-neutral-700 text-cath-red-700 dark:text-rose-400 font-semibold shadow-xs"
                      : "text-slate-600 dark:text-neutral-400 hover:text-slate-800 dark:hover:text-neutral-200"
                  }`}
                >
                  {labels[tab.labelKey] || tab.fallback}
                </button>
              )
            })}
          </div>

          <div className="flex flex-col gap-1">
            {lists[effectiveTab].slice(0, 3).map((item, index) =>
              renderRow(effectiveTab, item, index),
            )}
          </div>

          <div className="pt-2 border-t border-slate-100 dark:border-neutral-800/80">
            <Link
              to={`/${currentLang}/cat-speak/recommendations?tab=${effectiveTab}`}
              className="flex items-center justify-center w-full py-1.5 px-2 rounded-xl text-xs font-semibold text-cath-red-700 dark:text-rose-400 hover:bg-rose-50/70 dark:hover:bg-rose-950/30 transition-colors"
            >
              {labels.viewAllSidebar || "Xem tất cả gợi ý →"}
            </Link>
          </div>
        </>
      )}
    </div>
  )
}

export default RecommendationSidebarWidget

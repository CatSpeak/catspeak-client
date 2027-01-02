import React, { useState, useMemo } from "react"
import {
  Calendar,
  FileText,
  Link2,
  Loader2,
  Pause,
  Play,
  Search,
  User,
  X,
} from "lucide-react"
import {
  useGetConversationMediaQuery,
  useGetConversationMembersQuery,
  useLazyGetConversationMediaQuery,
} from "@/store/api/social/conversationsApi"
import { useLanguage } from "@/shared/context/LanguageContext"
import Tabs from "@/shared/components/ui/navigation/Tabs"
import MediaViewerModal from "@/shared/components/ui/MediaViewerModal"
import { useGalleryAudio } from "../../hooks/useGalleryAudio"
import {
  formatFileSize,
  formatDuration,
  getDomain,
} from "../../utils/galleryUtils"
import DockedAudioPlayer from "./DockedAudioPlayer"
import {
  downloadAuthenticatedFile,
  useAuthenticatedMediaUrl,
} from "@/shared/utils/authenticatedMedia"
import { getSafeHttpUrlOrRelative } from "@/shared/utils/safeUrl"

const GalleryMediaThumb = ({ item, isVid }) => {
  const { url: resolvedUrl } = useAuthenticatedMediaUrl(item.mediaUrl)
  if (isVid) {
    return (
      <video
        src={resolvedUrl || undefined}
        className="w-full h-full object-cover"
        muted
        preload="metadata"
      />
    )
  }
  return (
    <img
      src={resolvedUrl || undefined}
      alt={item.fileName || "Shared photo"}
      className="w-full h-full object-cover"
      loading="lazy"
    />
  )
}

const getFileBadgeMeta = (fileName = "") => {
  const ext = String(fileName).split(".").pop()?.toLowerCase() || ""
  if (ext === "pdf") {
    return {
      label: "PDF",
      bg: "bg-red-50 dark:bg-red-500/15 text-red-600 dark:text-red-400",
    }
  }
  if (ext === "doc" || ext === "docx") {
    return {
      label: "DOCX",
      bg: "bg-blue-50 dark:bg-blue-500/15 text-blue-600 dark:text-blue-400",
    }
  }
  if (ext === "xls" || ext === "xlsx" || ext === "csv") {
    return {
      label: ext.toUpperCase(),
      bg: "bg-emerald-50 dark:bg-emerald-500/15 text-emerald-600 dark:text-emerald-400",
    }
  }
  if (ext === "ppt" || ext === "pptx") {
    return {
      label: ext.toUpperCase(),
      bg: "bg-orange-50 dark:bg-orange-500/15 text-orange-600 dark:text-orange-400",
    }
  }
  if (ext === "zip" || ext === "rar" || ext === "7z") {
    return {
      label: ext.toUpperCase(),
      bg: "bg-amber-50 dark:bg-amber-500/15 text-amber-600 dark:text-amber-400",
    }
  }
  return {
    label: ext && ext.length <= 5 ? ext.toUpperCase() : "FILE",
    bg: "bg-gray-100 dark:bg-[#272727] text-gray-600 dark:text-neutral-300",
  }
}

const isVideoItem = (item) =>
  String(item?.itemType || "").toLowerCase() === "video" ||
  Boolean(item?.mediaUrl?.match(/\.(mp4|webm|mov|mkv)(\?.*)?$/i))

const formatDateGroupLabel = (dateVal, t) => {
  const d = dateVal ? new Date(dateVal) : null
  if (!d || Number.isNaN(d.getTime())) {
    return t?.chat?.gallery?.today || "Hôm nay"
  }

  const now = new Date()
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  const yesterdayStart = new Date(todayStart)
  yesterdayStart.setDate(todayStart.getDate() - 1)
  const itemStart = new Date(d.getFullYear(), d.getMonth(), d.getDate())

  if (itemStart.getTime() === todayStart.getTime()) {
    return t?.chat?.gallery?.today || "Hôm nay"
  }
  if (itemStart.getTime() === yesterdayStart.getTime()) {
    return t?.chat?.gallery?.yesterday || "Hôm qua"
  }

  const day = d.getDate()
  const month = d.getMonth() + 1
  const year = d.getFullYear()
  const template = t?.chat?.gallery?.dateFormat || "Ngày {{day}} tháng {{month}}"
  const base = template
    .replace("{{day}}", String(day))
    .replace("{{month}}", String(month))
  return year !== now.getFullYear() ? `${base}, ${year}` : base
}

/**
 * SharedMediaGallery — Tabbed gallery panel in ChatUserPanel.
 * Supports:
 *   - mode="media"       -> 3 tabs: Ảnh (images) | Video (videos) | Âm thanh (audio)
 *   - mode="files_links" -> 2 tabs: Tệp (files) | Liên kết (links) + search filter
 *   - mode="all"         -> legacy 4 tabs fallback
 * Items are grouped by date (Hôm nay / Hôm qua / Ngày DD tháng MM) matching Figma.
 */
const computeDateRangeUtc = (preset, customFrom, customTo) => {
  const now = new Date()
  if (preset === "today") {
    const start = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0)
    const end = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999)
    return { fromDate: start.toISOString(), toDate: end.toISOString() }
  }
  if (preset === "7d") {
    const start = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 6, 0, 0, 0, 0)
    return { fromDate: start.toISOString(), toDate: undefined }
  }
  if (preset === "30d") {
    const start = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 29, 0, 0, 0, 0)
    return { fromDate: start.toISOString(), toDate: undefined }
  }
  if (preset === "custom") {
    let fromDate
    let toDate
    if (customFrom) {
      const [y, m, d] = customFrom.split("-").map(Number)
      if (y && m && d) {
        fromDate = new Date(y, m - 1, d, 0, 0, 0, 0).toISOString()
      }
    }
    if (customTo) {
      const [y, m, d] = customTo.split("-").map(Number)
      if (y && m && d) {
        toDate = new Date(y, m - 1, d, 23, 59, 59, 999).toISOString()
      }
    }
    return { fromDate, toDate }
  }
  return { fromDate: undefined, toDate: undefined }
}

const SharedMediaGallery = ({
  conversationId,
  fullHeight = false,
  mode = "all",
  participants = [],
  isGroup = false,
}) => {
  const { t } = useLanguage()

  const tabs = useMemo(() => {
    if (mode === "media") {
      return [
        { id: "images", label: t?.chat?.gallery?.photos || "Ảnh" },
        { id: "videos", label: t?.chat?.gallery?.videos || "Video" },
        { id: "audio", label: t?.chat?.gallery?.voice || "Âm thanh" },
      ]
    }
    if (mode === "files_links") {
      return [
        { id: "files", label: t?.chat?.gallery?.files || "Tệp" },
        { id: "links", label: t?.chat?.gallery?.links || "Liên kết" },
      ]
    }
    return [
      { id: "images_videos", label: t?.chat?.gallery?.media || "Media" },
      { id: "files", label: t?.chat?.gallery?.files || "Files" },
      { id: "audio", label: t?.chat?.gallery?.voice || "Voice" },
      { id: "links", label: t?.chat?.gallery?.links || "Links" },
    ]
  }, [mode, t])

  const defaultTab = tabs[0]?.id || "images"
  const scopeKey = `${mode}:${conversationId ?? ""}`
  const [prevScopeKey, setPrevScopeKey] = useState(scopeKey)
  const [activeTab, setActiveTab] = useState(defaultTab)
  const [searchQuery, setSearchQuery] = useState("")
  const [senderFilter, setSenderFilter] = useState("")
  const [timePreset, setTimePreset] = useState("all")
  const [customFrom, setCustomFrom] = useState("")
  const [customTo, setCustomTo] = useState("")
  const [olderItems, setOlderItems] = useState([])
  const [hasMore, setHasMore] = useState(true)
  const [selectedMediaMessageId, setSelectedMediaMessageId] = useState(null)

  if (scopeKey !== prevScopeKey) {
    setPrevScopeKey(scopeKey)
    setActiveTab(defaultTab)
    setSearchQuery("")
    setSenderFilter("")
    setTimePreset("all")
    setCustomFrom("")
    setCustomTo("")
    setOlderItems([])
    setHasMore(true)
    setSelectedMediaMessageId(null)
  }

  const { data: rawMembers = [] } = useGetConversationMembersQuery(
    conversationId,
    { skip: !conversationId || !isGroup },
  )

  const dateRange = useMemo(
    () => computeDateRangeUtc(timePreset, customFrom, customTo),
    [timePreset, customFrom, customTo],
  )

  const parsedSenderId = useMemo(() => {
    if (!senderFilter) return undefined
    const num = Number(senderFilter)
    return Number.isFinite(num) && num > 0 ? num : undefined
  }, [senderFilter])

  // Fetch initial page directly from RTK Query cache
  const {
    data: rawInitial = [],
    isLoading,
    isFetching,
  } = useGetConversationMediaQuery(
    conversationId
      ? {
          conversationId,
          type: activeTab,
          limit: 30,
          senderId: parsedSenderId,
          fromDate: dateRange.fromDate,
          toDate: dateRange.toDate,
        }
      : undefined,
    { skip: !conversationId },
  )

  const [triggerFetchOlder, { isFetching: isFetchingOlder }] =
    useLazyGetConversationMediaQuery()

  const initialItems = useMemo(() => {
    return Array.isArray(rawInitial)
      ? rawInitial
      : rawInitial?.data || rawInitial?.items || []
  }, [rawInitial])

  const senderOptions = useMemo(() => {
    const map = new Map()
    const addCandidate = (id, name) => {
      const numericId = Number(id)
      if (!Number.isFinite(numericId) || numericId <= 0) return
      const cleanName = String(name || "").trim()
      if (!map.has(numericId) && cleanName) {
        map.set(numericId, cleanName)
      }
    }

    const memberList = Array.isArray(rawMembers)
      ? rawMembers
      : rawMembers?.data || rawMembers?.members || []
    for (const m of memberList) {
      addCandidate(
        m?.accountId ?? m?.id ?? m?.userId,
        m?.fullName || m?.displayName || m?.nickname || m?.username,
      )
    }

    if (Array.isArray(participants)) {
      for (const p of participants) {
        addCandidate(
          p?.accountId ?? p?.id ?? p?.userId,
          p?.fullName || p?.displayName || p?.nickname || p?.username || p?.name,
        )
      }
    }

    for (const item of initialItems) {
      addCandidate(item?.senderId, item?.senderName)
    }

    return Array.from(map.entries())
      .map(([id, name]) => ({ id: String(id), name }))
      .sort((a, b) => a.name.localeCompare(b.name))
  }, [rawMembers, participants, initialItems])

  const hasActiveFilters =
    Boolean(senderFilter) ||
    timePreset !== "all" ||
    Boolean(customFrom) ||
    Boolean(customTo)

  const handleTabChange = (newTab) => {
    setActiveTab(newTab)
    setOlderItems([])
    setHasMore(true)
  }

  const handleSenderChange = (value) => {
    setSenderFilter(value)
    setOlderItems([])
    setHasMore(true)
  }

  const handleTimePresetChange = (value) => {
    setTimePreset(value)
    if (value !== "custom") {
      setCustomFrom("")
      setCustomTo("")
    }
    setOlderItems([])
    setHasMore(true)
  }

  const handleClearFilters = () => {
    setSenderFilter("")
    setTimePreset("all")
    setCustomFrom("")
    setCustomTo("")
    setOlderItems([])
    setHasMore(true)
  }

  // Combine initial items with manually loaded older items
  const allItems = useMemo(() => {
    const existingIds = new Set(
      initialItems.map(
        (i, idx) => `${i.messageId || i.id}-${i.linkUrl || idx}`,
      ),
    )
    const uniqueOlder = olderItems.filter(
      (i, idx) =>
        !existingIds.has(`${i.messageId || i.id}-${i.linkUrl || idx}`),
    )
    return [...initialItems, ...uniqueOlder]
  }, [initialItems, olderItems])

  // Client-side safety filter for images/videos + search query in files_links mode
  const filteredItems = useMemo(() => {
    let list = allItems
    if (activeTab === "images") {
      list = list.filter((item) => !isVideoItem(item))
    } else if (activeTab === "videos") {
      list = list.filter((item) => isVideoItem(item))
    }

    if (mode === "files_links" && searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim()
      list = list.filter((item) => {
        const hay = `${item.fileName || ""} ${item.title || ""} ${item.linkUrl || ""} ${item.messageContent || ""}`.toLowerCase()
        return hay.includes(q)
      })
    }
    return list
  }, [allItems, activeTab, mode, searchQuery])

  // Group filtered items by date bucket preserving descending chronological order
  const groupedSections = useMemo(() => {
    const groups = []
    const map = new Map()
    for (const item of filteredItems) {
      const rawDate = item.createdAt || item.createDate || item.timestamp
      const label = formatDateGroupLabel(rawDate, t)
      if (!map.has(label)) {
        const bucket = { label, items: [] }
        map.set(label, bucket)
        groups.push(bucket)
      }
      map.get(label).items.push(item)
    }
    return groups
  }, [filteredItems, t])

  const galleryMediaList = useMemo(() => {
    return filteredItems.map((item) => {
      const isVid = isVideoItem(item)
      return {
        keyId: item.messageId || item.id,
        mediaUrl: item.mediaUrl,
        fileName: item.fileName || "Shared media",
        mediaType: isVid ? "Video" : "Image",
      }
    })
  }, [filteredItems])

  const selectedMediaIndex = useMemo(() => {
    if (selectedMediaMessageId == null) return null
    const idx = galleryMediaList.findIndex(
      (m) => String(m.keyId) === String(selectedMediaMessageId),
    )
    return idx >= 0 ? idx : null
  }, [galleryMediaList, selectedMediaMessageId])

  const handleLoadMore = async () => {
    if (allItems.length === 0 || isFetching || isFetchingOlder || !hasMore)
      return
    const lastItem = allItems[allItems.length - 1]
    const lastId = lastItem.messageId || lastItem.id
    if (!lastId) return

    try {
      const res = await triggerFetchOlder({
        conversationId,
        type: activeTab,
        beforeId: lastId,
        limit: 30,
        senderId: parsedSenderId,
        fromDate: dateRange.fromDate,
        toDate: dateRange.toDate,
      }).unwrap()

      const list = Array.isArray(res) ? res : res?.data || res?.items || []
      if (list.length < 30) {
        setHasMore(false)
      }
      setOlderItems((prev) => [...prev, ...list])
    } catch (err) {
      console.error("Failed to load older shared media:", err)
    }
  }

  // Audio playback lifecycle & docked player controls
  const {
    activeAudio,
    isPlayingAudio,
    audioCurrentTime,
    audioDuration,
    playbackSpeed,
    handleTogglePlayAudio,
    handleToggleDockedPlay,
    handleCycleSpeed,
    handleSeek,
    handleCloseAudio,
  } = useGalleryAudio()

  const isGridTab =
    activeTab === "images" ||
    activeTab === "videos" ||
    activeTab === "images_videos"

  return (
    <div
      className={`flex flex-col ${
        fullHeight
          ? "flex-1 overflow-hidden"
          : "border-t border-border mt-3 pt-3"
      }`}
    >
      {!fullHeight && (
        <div className="px-4 mb-2 flex items-center justify-between">
          <h4 className="text-xs font-semibold uppercase tracking-wider text-neutral-500">
            {t?.chat?.gallery?.sharedContent || "Shared Content"}
          </h4>
        </div>
      )}

      {/* ── Tabs Navigation ── */}
      <Tabs tabs={tabs} activeTab={activeTab} onChange={handleTabChange} />

      {/* ── Search Bar for Files & Links (Figma: compact soft-filled rounded-lg) ── */}
      {mode === "files_links" && (
        <div className="px-4 pt-3 pb-1 shrink-0">
          <div className="relative flex items-center h-9 w-full rounded-lg bg-gray-100 dark:bg-[#272727] px-3 transition-colors focus-within:ring-1 focus-within:ring-[#990011]/40 dark:focus-within:ring-red-400/40">
            <Search
              size={15}
              className="shrink-0 text-gray-400 dark:text-[#AAAAAA] mr-2"
            />
            <input
              type="text"
              placeholder={
                t?.chat?.gallery?.searchFilesLinks ||
                t?.chat?.sidebar?.searchPlaceholder ||
                "Search..."
              }
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="flex-1 min-w-0 bg-transparent text-sm text-gray-900 dark:text-white placeholder:text-gray-400 dark:placeholder:text-[#8E8E8E] focus:outline-none"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery("")}
                aria-label="Clear search"
                className="ml-1 p-0.5 rounded-full text-gray-400 hover:text-gray-600 dark:hover:text-neutral-200 cursor-pointer"
              >
                <X size={14} />
              </button>
            )}
          </div>
        </div>
      )}

      {/* ── Zalo-style Filter Bar: Sender & Date ── */}
      <div className="px-4 pt-2.5 pb-1 shrink-0 space-y-2">
        <div className="flex items-center gap-2">
          {/* Sender Filter */}
          <label
            className={`relative flex-1 min-w-0 flex items-center h-8 rounded-lg border px-2 text-xs transition-colors cursor-pointer ${
              senderFilter
                ? "bg-[#990011]/10 border-[#990011]/30 text-[#990011] dark:bg-red-500/15 dark:border-red-400/30 dark:text-red-300"
                : "bg-gray-100 dark:bg-[#272727] border-transparent text-gray-700 dark:text-neutral-200 hover:bg-gray-200/70 dark:hover:bg-[#323232]"
            }`}
          >
            <User size={13} className="shrink-0 mr-1.5 opacity-80" />
            <select
              value={senderFilter}
              onChange={(e) => handleSenderChange(e.target.value)}
              aria-label={t?.chat?.gallery?.filterSender || "Người gửi"}
              className="w-full min-w-0 bg-transparent text-xs font-medium focus:outline-none cursor-pointer truncate pr-1"
            >
              <option value="" className="bg-white dark:bg-[#212121] text-gray-900 dark:text-white">
                {t?.chat?.gallery?.allSenders || "Tất cả người gửi"}
              </option>
              {senderOptions.map((opt) => (
                <option
                  key={opt.id}
                  value={opt.id}
                  className="bg-white dark:bg-[#212121] text-gray-900 dark:text-white"
                >
                  {opt.name}
                </option>
              ))}
            </select>
          </label>

          {/* Time Filter */}
          <label
            className={`relative flex-1 min-w-0 flex items-center h-8 rounded-lg border px-2 text-xs transition-colors cursor-pointer ${
              timePreset !== "all"
                ? "bg-[#990011]/10 border-[#990011]/30 text-[#990011] dark:bg-red-500/15 dark:border-red-400/30 dark:text-red-300"
                : "bg-gray-100 dark:bg-[#272727] border-transparent text-gray-700 dark:text-neutral-200 hover:bg-gray-200/70 dark:hover:bg-[#323232]"
            }`}
          >
            <Calendar size={13} className="shrink-0 mr-1.5 opacity-80" />
            <select
              value={timePreset}
              onChange={(e) => handleTimePresetChange(e.target.value)}
              aria-label={t?.chat?.gallery?.filterTime || "Ngày gửi"}
              className="w-full min-w-0 bg-transparent text-xs font-medium focus:outline-none cursor-pointer truncate pr-1"
            >
              <option value="all" className="bg-white dark:bg-[#212121] text-gray-900 dark:text-white">
                {t?.chat?.gallery?.allTime || "Mọi lúc"}
              </option>
              <option value="today" className="bg-white dark:bg-[#212121] text-gray-900 dark:text-white">
                {t?.chat?.gallery?.today || "Hôm nay"}
              </option>
              <option value="7d" className="bg-white dark:bg-[#212121] text-gray-900 dark:text-white">
                {t?.chat?.gallery?.last7Days || "7 ngày qua"}
              </option>
              <option value="30d" className="bg-white dark:bg-[#212121] text-gray-900 dark:text-white">
                {t?.chat?.gallery?.last30Days || "30 ngày qua"}
              </option>
              <option value="custom" className="bg-white dark:bg-[#212121] text-gray-900 dark:text-white">
                {t?.chat?.gallery?.customDateRange || "Tùy chọn ngày"}
              </option>
            </select>
          </label>
        </div>

        {/* Custom Date Range Inputs */}
        {timePreset === "custom" && (
          <div className="grid grid-cols-2 gap-2">
            <label className="flex flex-col gap-0.5 text-[11px] text-gray-500 dark:text-neutral-400">
              <span>{t?.chat?.gallery?.fromDate || "Từ ngày"}</span>
              <input
                type="date"
                value={customFrom}
                max={customTo || undefined}
                onChange={(e) => {
                  setCustomFrom(e.target.value)
                  setOlderItems([])
                  setHasMore(true)
                }}
                className="h-8 w-full rounded-lg bg-gray-100 dark:bg-[#272727] px-2 text-xs text-gray-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-[#990011]/40 dark:focus:ring-red-400/40"
              />
            </label>
            <label className="flex flex-col gap-0.5 text-[11px] text-gray-500 dark:text-neutral-400">
              <span>{t?.chat?.gallery?.toDate || "Đến ngày"}</span>
              <input
                type="date"
                value={customTo}
                min={customFrom || undefined}
                onChange={(e) => {
                  setCustomTo(e.target.value)
                  setOlderItems([])
                  setHasMore(true)
                }}
                className="h-8 w-full rounded-lg bg-gray-100 dark:bg-[#272727] px-2 text-xs text-gray-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-[#990011]/40 dark:focus:ring-red-400/40"
              />
            </label>
          </div>
        )}

        {hasActiveFilters && (
          <div className="flex justify-end">
            <button
              type="button"
              onClick={handleClearFilters}
              className="inline-flex items-center gap-1 text-[11px] font-medium text-[#990011] dark:text-red-400 hover:underline cursor-pointer"
            >
              <X size={12} />
              {t?.chat?.gallery?.clearFilters || "Xóa lọc"}
            </button>
          </div>
        )}
      </div>

      {/* ── Content View (Date-Grouped) ── */}
      <div
        className={`${
          fullHeight
            ? "flex-1 overflow-y-auto"
            : "min-h-[160px] max-h-[380px] overflow-y-auto"
        }`}
      >
        {isLoading && allItems.length === 0 ? (
          <div className="flex items-center justify-center h-32">
            <Loader2 className="animate-spin text-neutral-400" size={24} />
          </div>
        ) : filteredItems.length === 0 ? (
          <div className="text-center py-10 text-neutral-400 text-xs">
            {t?.chat?.gallery?.noItems || "Chưa có mục nào trong danh mục này"}
          </div>
        ) : (
          <div className="py-3 space-y-4">
            {groupedSections.map((group) => (
              <section key={group.label}>
                <h5 className="px-4 pb-2 text-xs font-semibold text-gray-700 dark:text-neutral-300">
                  {group.label}
                </h5>

                {isGridTab ? (
                  <div className="px-4 grid grid-cols-3 gap-1.5">
                    {group.items.map((item, idx) => {
                      const isVid = isVideoItem(item)
                      const itemId = item.messageId || item.id || idx
                      return (
                        <button
                          type="button"
                          key={`${itemId}-${idx}`}
                          onClick={() => setSelectedMediaMessageId(itemId)}
                          className="group relative aspect-square rounded-lg overflow-hidden bg-neutral-100 dark:bg-[#272727] border border-border/40 dark:border-[#3F3F3F]/40 hover:opacity-95 transition-all text-left p-0 cursor-pointer focus:outline-hidden"
                        >
                          <GalleryMediaThumb item={item} isVid={isVid} />
                          {isVid && (
                            <div className="absolute inset-0 bg-black/30 flex items-center justify-center">
                              <Play className="text-white fill-white" size={20} />
                            </div>
                          )}
                        </button>
                      )
                    })}
                  </div>
                ) : activeTab === "files" ? (
                  <div className="flex flex-col">
                    {group.items.map((item, idx) => {
                      const badge = getFileBadgeMeta(item.fileName)
                      const metaParts = [badge.label]
                      if (item.fileSize) {
                        metaParts.push(formatFileSize(item.fileSize))
                      }
                      return (
                        <button
                          type="button"
                          key={`${item.messageId || idx}-${idx}`}
                          onClick={() =>
                            downloadAuthenticatedFile(
                              item.mediaUrl,
                              item.fileName || "attachment",
                            ).catch(() => {})
                          }
                          className="w-full text-left py-2.5 flex items-center gap-3 px-4 hover:bg-itemHover dark:hover:bg-[#272727] active:bg-itemActiveHover dark:active:bg-[#3D3D3D] transition-colors cursor-pointer"
                        >
                          <div
                            className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full ${badge.bg}`}
                          >
                            <FileText size={18} />
                          </div>
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-sm font-medium text-gray-900 dark:text-white">
                              {item.fileName || t?.chat?.defaultFile || "Tệp"}
                            </p>
                            <p className="text-xs text-secondary dark:text-[#AAAAAA]">
                              {metaParts.join(" · ")}
                            </p>
                          </div>
                        </button>
                      )
                    })}
                  </div>
                ) : activeTab === "audio" ? (
                  <div className="flex flex-col">
                    {group.items.map((item, idx) => {
                      const itemId = item.messageId || item.id
                      const isActiveThisItem =
                        (activeAudio?.messageId || activeAudio?.id) === itemId
                      const isPlayingThisItem =
                        isActiveThisItem && isPlayingAudio
                      const itemDur =
                        isActiveThisItem &&
                        Number.isFinite(audioDuration) &&
                        audioDuration > 0
                          ? audioDuration
                          : Number.isFinite(item.audioDuration) &&
                              item.audioDuration > 0
                            ? item.audioDuration
                            : Number.isFinite(item.duration) &&
                                item.duration > 0
                              ? item.duration
                              : 0

                      return (
                        <div
                          key={`${itemId || idx}-${idx}`}
                          onClick={() => handleTogglePlayAudio(item)}
                          className={`py-2.5 flex items-center gap-3 px-4 transition-colors cursor-pointer select-none ${
                            isActiveThisItem
                              ? "bg-itemHover dark:bg-[#272727] hover:bg-itemActiveHover dark:hover:bg-[#3D3D3D]"
                              : "hover:bg-itemHover dark:hover:bg-[#272727] active:bg-itemActiveHover dark:active:bg-[#3D3D3D]"
                          }`}
                        >
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation()
                              handleTogglePlayAudio(item)
                            }}
                            className="w-9 h-9 rounded-full bg-[#990011] dark:bg-cath-red-700 text-white flex items-center justify-center shrink-0 cursor-pointer hover:brightness-95 transition-colors"
                          >
                            {isPlayingThisItem ? (
                              <Pause size={15} className="fill-current" />
                            ) : (
                              <Play size={15} className="fill-current" />
                            )}
                          </button>
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-sm font-medium text-gray-900 dark:text-white">
                              {item.senderName ||
                                t?.chat?.voiceAudio ||
                                "Tin nhắn thoại"}
                            </p>
                            <p className="text-xs text-secondary dark:text-[#AAAAAA]">
                              {formatDuration(itemDur)}
                            </p>
                          </div>
                        </div>
                      )
                    })}
                  </div>
                ) : (
                  <div className="flex flex-col">
                    {group.items.map((item, idx) => {
                      const link = item.linkUrl || item.messageContent
                      const domain = getDomain(link)
                      const safeLink = getSafeHttpUrlOrRelative(link)
                      return (
                        <a
                          key={`${item.messageId || idx}-${idx}`}
                          href={safeLink || undefined}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="py-2.5 flex items-center gap-3 px-4 hover:bg-itemHover dark:hover:bg-[#272727] active:bg-itemActiveHover dark:active:bg-[#3D3D3D] transition-colors"
                        >
                          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-emerald-50 dark:bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
                            <Link2 size={18} />
                          </div>
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-sm font-medium text-gray-900 dark:text-white">
                              {item.title || domain || link}
                            </p>
                            <p className="text-xs text-blue-600 dark:text-blue-400 truncate">
                              {link}
                            </p>
                          </div>
                        </a>
                      )
                    })}
                  </div>
                )}
              </section>
            ))}
          </div>
        )}

        {/* Load More Button */}
        {hasMore && allItems.length >= 30 && (
          <div className="text-center pb-4 pt-1">
            <button
              type="button"
              onClick={handleLoadMore}
              disabled={isFetching || isFetchingOlder}
              className="text-xs font-semibold text-[#990011] dark:text-red-400 hover:underline disabled:opacity-50 cursor-pointer"
            >
              {isFetching || isFetchingOlder
                ? t?.chat?.loading || "Loading..."
                : t?.chat?.gallery?.loadMore || "Load more"}
            </button>
          </div>
        )}
      </div>

      {/* ── Docked Audio Player Bar ── */}
      <DockedAudioPlayer
        activeAudio={activeAudio}
        isPlayingAudio={isPlayingAudio}
        audioCurrentTime={audioCurrentTime}
        audioDuration={audioDuration}
        playbackSpeed={playbackSpeed}
        onTogglePlay={handleToggleDockedPlay}
        onCycleSpeed={handleCycleSpeed}
        onSeek={handleSeek}
        onClose={handleCloseAudio}
        t={t}
      />

      {/* ── Fullscreen Media Viewer Modal ── */}
      {selectedMediaIndex !== null && (
        <MediaViewerModal
          mediaList={galleryMediaList}
          initialIndex={selectedMediaIndex}
          onClose={() => setSelectedMediaMessageId(null)}
        />
      )}
    </div>
  )
}

export default React.memo(SharedMediaGallery)

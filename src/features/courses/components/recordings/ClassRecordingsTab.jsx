import React, { useMemo, useState } from "react"
import {
  useGetClassRecordingsQuery,
  useDeleteClassRecordingMutation,
} from "@/store/api/social/teacherRecordingApi"
import {
  useGetClassRoomRecordingsQuery,
  useDeleteClassRoomRecordingMutation,
} from "@/store/api/recordingsApi"
import { useLanguage } from "@/shared/context/LanguageContext"
import { toast } from "react-hot-toast"
import {
  Video,
  Play,
  Trash2,
  Search,
  Calendar,
  Clock,
  HardDrive,
  CheckCircle2,
  AlertCircle,
  Send,
  Film,
} from "lucide-react"
import PillButton from "@/shared/components/ui/buttons/PillButton"
import ConfirmationModal from "@/shared/components/ui/ConfirmationModal"
import { LoadingSpinner } from "@/shared/components/ui/indicators"
import RecordingPlayerModal from "./RecordingPlayerModal"
import SaveOrPublishRecordingModal from "./SaveOrPublishRecordingModal"
import { resolveRecordingSessionLabel } from "./sessionBadgeLabel"

const DATE_LOCALES = {
  vi: "vi-VN",
  en: "en-US",
  ja: "ja-JP",
  zh: "zh-CN",
}

const formatDuration = (seconds) => {
  if (!seconds || seconds <= 0) return "--:--"
  const h = Math.floor(seconds / 3600)
  const m = Math.floor((seconds % 3600) / 60)
  const s = Math.floor(seconds % 60)
  if (h > 0) {
    return `${h}h ${m}m ${s > 0 ? `${s}s` : ""}`
  }
  return `${m}m ${s}s`
}

const formatFileSize = (bytes) => {
  if (!bytes || bytes <= 0) return "--"
  const mb = bytes / (1024 * 1024)
  if (mb >= 1024) {
    return `${(mb / 1024).toFixed(1)} GB`
  }
  return `${mb.toFixed(1)} MB`
}

const formatDisplayDate = (recording, language) => {
  const raw = recording?.createdAt || recording?.sessionDate
  if (!raw) return ""
  const parsed = new Date(raw)
  if (Number.isNaN(parsed.getTime())) return ""
  return parsed.toLocaleDateString(DATE_LOCALES[language] || "vi-VN", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  })
}

const getSessionSortTime = (session) => {
  const raw = session?.date || session?.Date || session?.dateOnly || session?.startTime
  if (raw) {
    const ms = Date.parse(String(raw))
    if (Number.isFinite(ms)) return ms
  }
  return Number(session?.sessionNumber ?? 0)
}

const ClassRecordingsTab = ({ classId, classData }) => {
  const { t, language } = useLanguage() || {}
  const tc = t?.recordings?.teacherClass || {}
  const roomId = classData?.roomId ?? null

  // ── Queries & Mutations ──────────────────────────────────────────────
  const {
    data: publishedRaw = [],
    isLoading: isPublishedLoading,
    error: publishedError,
    refetch: refetchPublished,
  } = useGetClassRecordingsQuery(classId, { skip: !classId })

  const {
    data: roomRecordingsRaw,
    isLoading: isRoomLoading,
    error: roomError,
    refetch: refetchRoomRecordings,
  } = useGetClassRoomRecordingsQuery(roomId, { skip: !roomId })

  const [deleteClassRecording, { isLoading: isDeletingPublished }] =
    useDeleteClassRecordingMutation()
  const [deleteClassRoomRecording, { isLoading: isDeletingUnposted }] =
    useDeleteClassRoomRecordingMutation()

  const isLoading = isPublishedLoading || (Boolean(roomId) && isRoomLoading)
  const error = publishedError || roomError
  const isDeleting = isDeletingPublished || isDeletingUnposted

  // ── Local UI State ───────────────────────────────────────────────────
  const [searchQuery, setSearchQuery] = useState("")
  const [statusFilter, setStatusFilter] = useState("all") // "all" | "published" | "unposted"
  const [selectedVideoToPlay, setSelectedVideoToPlay] = useState(null)
  const [recordingToPublish, setRecordingToPublish] = useState(null)
  const [deleteTarget, setDeleteTarget] = useState(null) // { kind: "published" | "unposted", item }

  // ── Normalized Sessions & Lists ──────────────────────────────────────
  const sessions = useMemo(() => {
    const raw = classData?.sessions || classData?.classSessions || []
    if (!Array.isArray(raw)) return []
    return [...raw].sort((a, b) => getSessionSortTime(a) - getSessionSortTime(b))
  }, [classData])

  const { publishedList, unpostedList } = useMemo(() => {
    const pub = Array.isArray(publishedRaw) ? publishedRaw : []
    const publishedSorted = [...pub]
      .map((item) => ({ ...item, isPublished: true }))
      .sort((a, b) => {
        const tA = Date.parse(a?.createdAt || a?.sessionDate || 0) || 0
        const tB = Date.parse(b?.createdAt || b?.sessionDate || 0) || 0
        return tB - tA
      })

    const publishedRecordingIds = new Set(
      publishedSorted
        .filter((item) => item?.recordingId != null)
        .map((item) => String(item.recordingId)),
    )

    const roomList = Array.isArray(roomRecordingsRaw)
      ? roomRecordingsRaw
      : Array.isArray(roomRecordingsRaw?.data)
        ? roomRecordingsRaw.data
        : Array.isArray(roomRecordingsRaw?.recordings)
          ? roomRecordingsRaw.recordings
          : []

    const unpostedSorted = roomList
      .filter((item) => {
        if (item?.recordingId == null) return false
        if (publishedRecordingIds.has(String(item.recordingId))) return false
        const status = String(item?.status || "").toLowerCase()
        return !status || status === "completed" || status === "partial completed"
      })
      .map((item) => ({
        ...item,
        isPublished: false,
        videoUrl: item.videoUrl || item.streamUrl || item.fileUrl,
      }))
      .sort((a, b) => {
        const tA = Date.parse(a?.createdAt || 0) || 0
        const tB = Date.parse(b?.createdAt || 0) || 0
        return tB - tA
      })

    return {
      publishedList: publishedSorted,
      unpostedList: unpostedSorted,
    }
  }, [publishedRaw, roomRecordingsRaw])

  const matchesSearch = (item) => {
    const q = searchQuery.trim().toLowerCase()
    if (!q) return true
    const titleMatch = item.title?.toLowerCase().includes(q)
    const sessionTitleMatch = item.sessionTitle?.toLowerCase().includes(q)
    const sessionMatch = String(item.sessionNumber ?? "").includes(q)
    const dateMatch = formatDisplayDate(item, language).toLowerCase().includes(q)
    return Boolean(titleMatch || sessionTitleMatch || sessionMatch || dateMatch)
  }

  const filteredPublished = useMemo(
    () => publishedList.filter(matchesSearch),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [publishedList, searchQuery, language],
  )
  const filteredUnposted = useMemo(
    () => unpostedList.filter(matchesSearch),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [unpostedList, searchQuery, language],
  )

  const totalCount = publishedList.length + unpostedList.length
  const totalSeconds = useMemo(
    () =>
      [...publishedList, ...unpostedList].reduce(
        (sum, item) => sum + (item.durationSeconds || 0),
        0,
      ),
    [publishedList, unpostedList],
  )

  const handleRefetch = () => {
    refetchPublished?.()
    if (roomId) refetchRoomRecordings?.()
  }

  const getSessionBadgeText = (item) =>
    resolveRecordingSessionLabel(item, {
      sessions,
      sessionBadgeTemplate: tc.sessionBadge || "Buổi {{number}}",
      unassignedSessionText:
        tc.unassignedSession || "Buổi học bổ sung / ngoài lịch",
      language,
    })

  const resolveDisplayTitle = (item) => {
    if (item?.title && String(item.title).trim()) return item.title
    return getSessionBadgeText(item)
  }

  const handleDeleteConfirm = async () => {
    if (!deleteTarget) return
    const { kind, item } = deleteTarget
    try {
      if (kind === "published") {
        await deleteClassRecording({ classId, id: item.id }).unwrap()
      } else {
        await deleteClassRoomRecording({
          roomId,
          recordingId: item.recordingId,
        }).unwrap()
      }
      toast.success(tc.deleteSuccess || "Đã xóa vĩnh viễn video bài giảng!")
      setDeleteTarget(null)
    } catch (err) {
      const msg =
        typeof err?.data?.message === "string" && err.data.message.trim()
          ? err.data.message.trim()
          : tc.deleteError || "Không thể xóa video bài giảng."
      toast.error(msg)
    }
  }

  // ── Loading & Error States ───────────────────────────────────────────
  if (isLoading) {
    return (
      <div className="flex min-h-[300px] flex-col items-center justify-center gap-3 py-12">
        <LoadingSpinner />
        <span className="text-sm font-medium text-neutral-600 dark:text-neutral-300">
          {tc.loading || "Đang tải danh sách video bài giảng..."}
        </span>
      </div>
    )
  }

  if (error) {
    return (
      <div className="flex min-h-[260px] flex-col items-center justify-center gap-3 rounded-2xl border border-red-200 bg-red-50/60 p-6 text-center dark:border-red-900/40 dark:bg-red-950/30">
        <AlertCircle className="h-10 w-10 text-red-600 dark:text-red-400" />
        <div className="flex flex-col gap-1">
          <p className="text-sm font-semibold text-red-900 dark:text-red-200">
            {tc.errorTitle || "Không thể tải danh sách video bài giảng"}
          </p>
          <p className="text-xs text-red-700 dark:text-red-300">
            {typeof error?.data?.message === "string"
              ? error.data.message
              : tc.errorDesc ||
                "Vui lòng kiểm tra lại kết nối mạng hoặc thử lại sau."}
          </p>
        </div>
        <PillButton
          variant="secondary"
          onClick={handleRefetch}
          className="mt-2 min-h-[44px] text-xs"
        >
          {tc.retry || "Thử lại"}
        </PillButton>
      </div>
    )
  }

  const renderCard = (item, kind) => {
    const isPublished = kind === "published"
    const titleDisplay = resolveDisplayTitle(item)
    const dateDisplay = formatDisplayDate(item, language)
    const key = isPublished
      ? `pub-${item.id ?? item.recordingId}`
      : `raw-${item.recordingId}`

    return (
      <article
        key={key}
        data-testid={
          isPublished ? "published-recording-card" : "unposted-recording-card"
        }
        className="group flex min-w-0 flex-col overflow-hidden rounded-2xl border border-neutral-200/80 bg-white shadow-sm transition-all duration-200 hover:border-neutral-300 hover:shadow-md dark:border-[#3F3F3F] dark:bg-[#1A1A1A] dark:hover:border-neutral-500"
      >
        <div className="relative flex aspect-video items-center justify-center overflow-hidden bg-neutral-900">
          <button
            type="button"
            onClick={() => setSelectedVideoToPlay(item)}
            aria-label={`${isPublished ? tc.watchAction || "Xem" : tc.previewAction || "Xem trước"}: ${titleDisplay}`}
            title={isPublished ? tc.watchAction || "Xem" : tc.previewAction || "Xem trước"}
            className="relative z-10 flex h-12 w-12 min-h-[44px] min-w-[44px] cursor-pointer items-center justify-center rounded-full bg-[#990011] text-white shadow-lg transition-transform duration-200 hover:bg-[#80000e] group-hover:scale-105 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
          >
            <Play className="ml-0.5 h-5 w-5 fill-current" aria-hidden="true" />
          </button>

          <div className="pointer-events-none absolute left-3 right-3 top-3 z-10 flex flex-wrap items-center justify-between gap-1.5">
            <span
              data-testid="recording-session-badge"
              title={getSessionBadgeText(item)}
              className="max-w-[220px] truncate rounded-md border border-white/15 bg-black/70 px-2.5 py-1 text-xs font-semibold text-white backdrop-blur-sm"
            >
              {getSessionBadgeText(item)}
            </span>

            <span
              className={`inline-flex items-center gap-1 rounded-md border px-2.5 py-1 text-xs font-semibold backdrop-blur-sm ${
                isPublished
                  ? "border-emerald-400/50 bg-emerald-700/90 text-white"
                  : "border-white/20 bg-neutral-800/90 text-white"
              }`}
            >
              {isPublished ? (
                <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
              ) : (
                <Film className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              <span>
                {isPublished
                  ? tc.badgePublished || "Đã đăng"
                  : tc.badgeUnposted || "Chưa đăng"}
              </span>
            </span>
          </div>

          {item.durationSeconds != null && item.durationSeconds > 0 && (
            <div className="absolute bottom-2.5 right-2.5 z-10 rounded bg-black/80 px-2 py-0.5 font-mono text-[11px] font-medium text-white">
              {formatDuration(item.durationSeconds)}
            </div>
          )}
        </div>

        <div className="flex flex-1 flex-col gap-3 p-4">
          <div className="flex min-w-0 flex-col gap-1">
            <h3
              className="line-clamp-2 text-sm font-bold text-neutral-900 dark:text-white"
              title={titleDisplay}
            >
              {titleDisplay}
            </h3>
            <div className="mt-1 flex flex-wrap items-center gap-3 text-xs text-neutral-600 dark:text-neutral-300">
              {dateDisplay && (
                <span className="flex items-center gap-1">
                  <Calendar className="h-3.5 w-3.5 text-neutral-400" aria-hidden="true" />
                  {dateDisplay}
                </span>
              )}
              {item.fileSizeBytes != null && item.fileSizeBytes > 0 && (
                <span className="flex items-center gap-1">
                  <HardDrive className="h-3.5 w-3.5 text-neutral-400" aria-hidden="true" />
                  {formatFileSize(item.fileSizeBytes)}
                </span>
              )}
            </div>
          </div>

          <div className="mt-auto flex flex-wrap items-center justify-between gap-2 border-t border-neutral-100 pt-3 dark:border-[#333333]">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setSelectedVideoToPlay(item)}
                className="inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-xl border border-neutral-200 bg-white px-3 py-2 text-xs font-semibold text-neutral-800 transition-colors hover:bg-neutral-50 dark:border-[#3F3F3F] dark:bg-[#222222] dark:text-neutral-100 dark:hover:bg-[#2D2D2D]"
              >
                <Play className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
                <span>
                  {isPublished
                    ? tc.watchAction || "Xem"
                    : tc.previewAction || "Xem trước"}
                </span>
              </button>

              {!isPublished && (
                <button
                  type="button"
                  onClick={() => setRecordingToPublish(item)}
                  className="inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-xl bg-[#990011] px-3.5 py-2 text-xs font-semibold text-white shadow-sm transition-colors hover:bg-[#80000e]"
                >
                  <Send className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{tc.publishAction || "Đăng"}</span>
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={() => setDeleteTarget({ kind, item })}
              aria-label={`${tc.deleteAction || "Xóa"}: ${titleDisplay}`}
              title={tc.deleteAction || "Xóa"}
              className="inline-flex min-h-[44px] min-w-[44px] cursor-pointer items-center justify-center rounded-xl text-neutral-600 transition-colors hover:bg-red-50 hover:text-red-700 dark:text-neutral-300 dark:hover:bg-red-950/30 dark:hover:text-red-400"
            >
              <Trash2 className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      </article>
    )
  }

  const showPublishedSection =
    statusFilter === "all" || statusFilter === "published"
  const showUnpostedSection =
    statusFilter === "all" || statusFilter === "unposted"
  const hasAnyFiltered =
    (showPublishedSection && filteredPublished.length > 0) ||
    (showUnpostedSection && filteredUnposted.length > 0)

  const deleteTitle =
    deleteTarget?.kind === "published"
      ? tc.deletePublishedTitle || "Xác nhận xóa vĩnh viễn video bài giảng"
      : tc.deleteUnpostedTitle || "Xác nhận xóa vĩnh viễn bản ghi chưa đăng"

  const deleteMessage = (
    deleteTarget?.kind === "published"
      ? tc.deletePublishedMessage ||
        'Bạn có chắc chắn muốn xóa "{{title}}"? Cả bản ghi trong lớp học và tệp video gốc trên hệ thống lưu trữ sẽ bị xóa vĩnh viễn và không thể khôi phục.'
      : tc.deleteUnpostedMessage ||
        'Bạn có chắc chắn muốn xóa "{{title}}"? Tệp video trên hệ thống lưu trữ sẽ bị xóa vĩnh viễn và không thể khôi phục.'
  ).replace("{{title}}", resolveDisplayTitle(deleteTarget?.item))

  return (
    <div className="flex flex-col gap-6">
      {/* Banner */}
      <div className="flex flex-col justify-between gap-4 rounded-2xl border border-neutral-200/80 bg-white p-5 shadow-sm dark:border-[#3F3F3F] dark:bg-[#1A1A1A] md:flex-row md:items-center">
        <div className="flex flex-col gap-1">
          <div className="flex items-center gap-2.5">
            <div className="rounded-xl bg-[#990011]/10 p-2 text-[#990011] dark:bg-[#FF6B6B]/10 dark:text-[#FF6B6B]">
              <Video className="h-5 w-5" aria-hidden="true" />
            </div>
            <h2 className="text-lg font-bold text-neutral-900 dark:text-white">
              {tc.bannerTitle || "Video Bài Giảng Lớp Học"}
            </h2>
          </div>
          <p className="ml-1 text-xs text-neutral-600 dark:text-neutral-300">
            {tc.bannerDesc ||
              "Xem trước, đăng bài giảng cho học viên và quản lý các bản ghi của lớp học."}
          </p>
        </div>
      </div>

      {!roomId && (
        <div
          role="status"
          className="flex items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-200"
        >
          <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>
            {tc.missingRoomNotice ||
              "Lớp học chưa có phòng họp liên kết để tải bản ghi chưa đăng."}
          </span>
        </div>
      )}

      {/* KPI Summary (No Draft card) */}
      <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-4">
        <div className="flex flex-col rounded-xl border border-neutral-200/70 bg-white p-4 shadow-sm dark:border-[#3F3F3F] dark:bg-[#1A1A1A]">
          <span className="text-xs font-medium text-neutral-600 dark:text-neutral-300">
            {tc.statsTotal || "Tổng bản ghi"}
          </span>
          <span className="mt-1 text-xl font-bold text-neutral-900 dark:text-white">
            {totalCount}
          </span>
        </div>
        <div className="flex flex-col rounded-xl border border-neutral-200/70 bg-white p-4 shadow-sm dark:border-[#3F3F3F] dark:bg-[#1A1A1A]">
          <span className="flex items-center gap-1 text-xs font-medium text-emerald-700 dark:text-emerald-400">
            <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
            {tc.statsPublished || "Đã đăng"}
          </span>
          <span className="mt-1 text-xl font-bold text-emerald-700 dark:text-emerald-400">
            {publishedList.length}
          </span>
        </div>
        <div className="flex flex-col rounded-xl border border-neutral-200/70 bg-white p-4 shadow-sm dark:border-[#3F3F3F] dark:bg-[#1A1A1A]">
          <span className="flex items-center gap-1 text-xs font-medium text-neutral-700 dark:text-neutral-200">
            <Film className="h-3.5 w-3.5" aria-hidden="true" />
            {tc.statsUnposted || "Chưa đăng"}
          </span>
          <span className="mt-1 text-xl font-bold text-neutral-900 dark:text-white">
            {unpostedList.length}
          </span>
        </div>
        <div className="flex flex-col rounded-xl border border-neutral-200/70 bg-white p-4 shadow-sm dark:border-[#3F3F3F] dark:bg-[#1A1A1A]">
          <span className="flex items-center gap-1 text-xs font-medium text-neutral-600 dark:text-neutral-300">
            <Clock className="h-3.5 w-3.5" aria-hidden="true" />
            {tc.statsDuration || "Tổng thời lượng"}
          </span>
          <span className="mt-1 text-xl font-bold text-neutral-900 dark:text-white">
            {formatDuration(totalSeconds)}
          </span>
        </div>
      </div>

      {/* Search & Filter Toolbar */}
      <div className="flex flex-col items-stretch justify-between gap-3 rounded-xl border border-neutral-200/70 bg-neutral-50/70 p-3 dark:border-[#3F3F3F] dark:bg-[#222222] lg:flex-row lg:items-center">
        <div className="relative w-full lg:flex-1 lg:max-w-md">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400" aria-hidden="true" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={
              tc.searchPlaceholder || "Tìm theo tiêu đề, buổi số hoặc ngày học..."
            }
            className="min-h-[44px] w-full rounded-lg border border-neutral-200 bg-white py-2 pl-9 pr-3 text-xs text-neutral-900 transition-all placeholder:text-neutral-400 focus:border-[#990011] focus:outline-none focus:ring-2 focus:ring-[#990011]/20 dark:border-[#3F3F3F] dark:bg-[#1A1A1A] dark:text-neutral-100 sm:text-sm"
          />
        </div>

        <div className="flex flex-wrap items-center gap-1.5 rounded-lg border border-neutral-200 bg-white p-1 text-xs dark:border-[#3F3F3F] dark:bg-[#1A1A1A]">
          <button
            type="button"
            onClick={() => setStatusFilter("all")}
            className={`min-h-[44px] cursor-pointer rounded-md px-3 py-2 font-medium transition-all ${
              statusFilter === "all"
                ? "bg-[#990011] text-white shadow-sm"
                : "text-neutral-700 hover:text-neutral-950 dark:text-neutral-200 dark:hover:text-white"
            }`}
          >
            {(tc.filterAll || "Tất cả ({{count}})").replace(
              "{{count}}",
              String(totalCount),
            )}
          </button>
          <button
            type="button"
            onClick={() => setStatusFilter("published")}
            className={`min-h-[44px] cursor-pointer rounded-md px-3 py-2 font-medium transition-all ${
              statusFilter === "published"
                ? "bg-emerald-700 text-white shadow-sm"
                : "text-neutral-700 hover:text-neutral-950 dark:text-neutral-200 dark:hover:text-white"
            }`}
          >
            {(tc.filterPublished || "Đã đăng ({{count}})").replace(
              "{{count}}",
              String(publishedList.length),
            )}
          </button>
          <button
            type="button"
            onClick={() => setStatusFilter("unposted")}
            className={`min-h-[44px] cursor-pointer rounded-md px-3 py-2 font-medium transition-all ${
              statusFilter === "unposted"
                ? "bg-neutral-800 text-white shadow-sm dark:bg-neutral-700"
                : "text-neutral-700 hover:text-neutral-950 dark:text-neutral-200 dark:hover:text-white"
            }`}
          >
            {(tc.filterUnposted || "Chưa đăng ({{count}})").replace(
              "{{count}}",
              String(unpostedList.length),
            )}
          </button>
        </div>
      </div>

      {/* Sections */}
      {!hasAnyFiltered ? (
        <div className="flex flex-col items-center justify-center gap-3 rounded-2xl border border-dashed border-neutral-300 bg-white p-12 text-center dark:border-[#3F3F3F] dark:bg-[#1A1A1A]">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-neutral-100 text-neutral-400 dark:bg-[#2A2A2A]">
            <Video className="h-7 w-7" aria-hidden="true" />
          </div>
          <div className="flex max-w-md flex-col gap-1">
            <h3 className="text-base font-semibold text-neutral-900 dark:text-white">
              {searchQuery || statusFilter !== "all"
                ? tc.emptySearchTitle || "Không tìm thấy video phù hợp"
                : tc.emptyTitle || "Chưa có video bài giảng nào"}
            </h3>
            <p className="text-xs text-neutral-600 dark:text-neutral-300">
              {searchQuery || statusFilter !== "all"
                ? tc.emptySearchDesc ||
                  "Thử thay đổi từ khóa tìm kiếm hoặc bộ lọc để xem lại."
                : tc.emptyDesc ||
                  "Các buổi học sau khi hoàn tất ghi hình sẽ tự động hiển thị tại đây để bạn xem trước và đăng cho học viên."}
            </p>
          </div>
        </div>
      ) : (
        <div className="flex flex-col gap-8">
          {showPublishedSection && (
            <section aria-label={tc.sectionPublished || "Đã đăng"} className="flex flex-col gap-4">
              <div className="flex items-center justify-between">
                <h3 className="flex items-center gap-2 text-base font-bold text-neutral-900 dark:text-white">
                  <CheckCircle2
                    className="h-4 w-4 text-emerald-700 dark:text-emerald-400"
                    aria-hidden="true"
                  />
                  <span>{tc.sectionPublished || "Đã đăng"}</span>
                  <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-semibold text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300">
                    {filteredPublished.length}
                  </span>
                </h3>
              </div>
              {filteredPublished.length === 0 ? (
                <p className="rounded-xl border border-dashed border-neutral-200 bg-white px-4 py-6 text-center text-xs text-neutral-600 dark:border-[#3F3F3F] dark:bg-[#1A1A1A] dark:text-neutral-300">
                  {tc.emptyPublished || "Chưa có video nào được đăng cho học viên."}
                </p>
              ) : (
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
                  {filteredPublished.map((item) => renderCard(item, "published"))}
                </div>
              )}
            </section>
          )}

          {showUnpostedSection && (
            <section aria-label={tc.sectionUnposted || "Bản ghi chưa đăng"} className="flex flex-col gap-4">
              <div className="flex items-center justify-between">
                <h3 className="flex items-center gap-2 text-base font-bold text-neutral-900 dark:text-white">
                  <Film
                    className="h-4 w-4 text-neutral-700 dark:text-neutral-200"
                    aria-hidden="true"
                  />
                  <span>{tc.sectionUnposted || "Bản ghi chưa đăng"}</span>
                  <span className="rounded-full bg-neutral-100 px-2 py-0.5 text-xs font-semibold text-neutral-800 dark:bg-[#2A2A2A] dark:text-neutral-200">
                    {filteredUnposted.length}
                  </span>
                </h3>
              </div>
              {filteredUnposted.length === 0 ? (
                <p className="rounded-xl border border-dashed border-neutral-200 bg-white px-4 py-6 text-center text-xs text-neutral-600 dark:border-[#3F3F3F] dark:bg-[#1A1A1A] dark:text-neutral-300">
                  {tc.emptyUnposted || "Không còn bản ghi chưa đăng nào trong phòng học."}
                </p>
              ) : (
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
                  {filteredUnposted.map((item) => renderCard(item, "unposted"))}
                </div>
              )}
            </section>
          )}
        </div>
      )}

      {/* Modals */}
      <RecordingPlayerModal
        open={Boolean(selectedVideoToPlay)}
        onClose={() => setSelectedVideoToPlay(null)}
        recording={selectedVideoToPlay}
      />

      <SaveOrPublishRecordingModal
        open={Boolean(recordingToPublish)}
        onClose={() => setRecordingToPublish(null)}
        classId={classId}
        recording={recordingToPublish}
        sessions={sessions}
        onPublished={handleRefetch}
      />

      <ConfirmationModal
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDeleteConfirm}
        isPending={isDeleting}
        title={deleteTitle}
        message={deleteMessage}
        confirmText={tc.deleteConfirm || "Xóa vĩnh viễn"}
        cancelText={tc.deleteCancel || "Hủy"}
        confirmVariant="destructive"
      />
    </div>
  )
}

export default ClassRecordingsTab

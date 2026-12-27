import React, { useEffect, useState } from "react"
import {
  CheckCircle2,
  Download,
  FolderOpen,
  FileDown,
  X,
  XCircle,
  AlertTriangle,
} from "lucide-react"
import { useLanguage } from "@/shared/context/LanguageContext"
import { isCatspeakDesktop } from "@/features/video-call/utils/desktopBridge"

const MAX_VISIBLE_DOWNLOADS = 3

const formatBytes = (bytes) => {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 MB"
  const mb = bytes / (1024 * 1024)
  if (mb >= 1) {
    return `${mb >= 100 ? Math.round(mb) : mb.toFixed(1)} MB`
  }
  const kb = bytes / 1024
  return `${Math.max(1, Math.round(kb))} KB`
}

const normalizeDownloadItem = (raw) => {
  if (!raw || typeof raw !== "object" || !raw.id) return null
  const receivedBytes = Number.isFinite(raw.receivedBytes)
    ? Math.max(0, raw.receivedBytes)
    : 0
  const totalBytes = Number.isFinite(raw.totalBytes)
    ? Math.max(0, raw.totalBytes)
    : 0
  const computedPercent =
    Number.isFinite(raw.percent) && raw.percent >= 0
      ? Math.min(100, Math.round(raw.percent))
      : totalBytes > 0
        ? Math.min(100, Math.round((receivedBytes / totalBytes) * 100))
        : null

  return {
    id: String(raw.id),
    filename:
      typeof raw.filename === "string" && raw.filename.trim()
        ? raw.filename.trim()
        : "file",
    state: typeof raw.state === "string" ? raw.state : "progressing",
    receivedBytes,
    totalBytes,
    percent: computedPercent,
    canOpen: raw.canOpen !== false,
    startedAt: raw.startedAt || 0,
    completedAt: raw.completedAt || 0,
  }
}

const isActiveState = (state) =>
  state === "started" || state === "progressing" || state === "paused"

/**
 * Floating download progress & completion toast for Catspeak Desktop.
 * Hydrates from `window.catspeakDesktop.downloads.list()` and listens to
 * `downloads.onEvent(cb)`. Passes ONLY opaque `id`s back to Electron Main.
 */
const DesktopDownloadToast = () => {
  const { t } = useLanguage()
  const copy = t.desktop?.downloads || {}

  const desktopBridge =
    typeof window !== "undefined" ? window.catspeakDesktop : undefined
  const isDesktop = isCatspeakDesktop({ bridge: desktopBridge })
  const hasDownloadsBridge = Boolean(
    isDesktop &&
      desktopBridge?.downloads &&
      typeof desktopBridge.downloads.onEvent === "function",
  )

  const [items, setItems] = useState([])
  const [dismissedIds, setDismissedIds] = useState(() => new Set())

  useEffect(() => {
    if (!hasDownloadsBridge) return undefined
    let active = true
    const downloadsBridge = window.catspeakDesktop?.downloads
    if (!downloadsBridge) return undefined

    const upsertItem = (rawItem) => {
      const normalized = normalizeDownloadItem(rawItem)
      if (!normalized || !active) return
      setItems((prev) => {
        const filtered = prev.filter((entry) => entry.id !== normalized.id)
        return [normalized, ...filtered].slice(0, MAX_VISIBLE_DOWNLOADS * 2)
      })
      // Re-show if an existing download transitions to a new active/completed state.
      setDismissedIds((prev) => {
        if (!prev.has(normalized.id)) return prev
        const next = new Set(prev)
        next.delete(normalized.id)
        return next
      })
    }

    if (typeof downloadsBridge.list === "function") {
      Promise.resolve(downloadsBridge.list())
        .then((listResult) => {
          if (!active) return
          const rawList = Array.isArray(listResult)
            ? listResult
            : Array.isArray(listResult?.downloads)
              ? listResult.downloads
              : Array.isArray(listResult?.items)
                ? listResult.items
                : []
          const normalized = rawList
            .map(normalizeDownloadItem)
            .filter(Boolean)
            .filter((item) => isActiveState(item.state))
            .slice(0, MAX_VISIBLE_DOWNLOADS)
          if (normalized.length > 0) {
            setItems(normalized)
          }
        })
        .catch(() => {})
    }

    const unsubscribe = downloadsBridge.onEvent(upsertItem)
    return () => {
      active = false
      if (typeof unsubscribe === "function") {
        unsubscribe()
      } else if (typeof downloadsBridge.offEvent === "function") {
        downloadsBridge.offEvent(upsertItem)
      }
    }
  }, [hasDownloadsBridge])

  if (!hasDownloadsBridge) return null

  const visibleItems = items
    .filter((item) => !dismissedIds.has(item.id))
    .slice(0, MAX_VISIBLE_DOWNLOADS)

  if (visibleItems.length === 0) return null

  const dismissItem = (id) => {
    setDismissedIds((prev) => {
      const next = new Set(prev)
      next.add(id)
      return next
    })
  }

  const handleCancel = (id) => {
    const fn = window.catspeakDesktop?.downloads?.cancel
    if (typeof fn === "function") {
      void Promise.resolve(fn(id)).catch(() => {})
    }
  }

  const handleOpen = (id) => {
    const fn = window.catspeakDesktop?.downloads?.open
    if (typeof fn === "function") {
      void Promise.resolve(fn(id)).catch(() => {})
    }
  }

  const handleShowInFolder = (id) => {
    const fn = window.catspeakDesktop?.downloads?.showInFolder
    if (typeof fn === "function") {
      void Promise.resolve(fn(id)).catch(() => {})
    }
  }

  const formatStatusText = (item) => {
    if (item.state === "completed") {
      return copy.completed || "Download complete"
    }
    if (item.state === "cancelled") {
      return copy.cancelled || "Download cancelled"
    }
    if (item.state === "interrupted") {
      return copy.failed || "Download failed"
    }
    const sizeText = formatBytes(item.receivedBytes)
    if (item.percent !== null && item.totalBytes > 0) {
      return (copy.downloading || "Downloading {{percent}}% ({{size}})")
        .replaceAll("{{percent}}", () => String(item.percent))
        .replaceAll("{{size}}", () => sizeText)
    }
    return (copy.downloadingUnknown || "Downloading ({{size}})").replaceAll(
      "{{size}}",
      () => sizeText,
    )
  }

  return (
    <aside
      aria-label={copy.title || "Downloads"}
      data-testid="desktop-download-toast"
      className="fixed bottom-4 left-4 z-[1250] flex w-80 max-w-[calc(100vw-2rem)] flex-col gap-2"
    >
      {visibleItems.map((item) => {
        const active = isActiveState(item.state)
        const completed = item.state === "completed"
        const cancelled = item.state === "cancelled"
        const failed = item.state === "interrupted"

        return (
          <div
            key={item.id}
            className="rounded-2xl border border-border bg-white/95 p-3.5 shadow-xl backdrop-blur-md dark:border-[#3F3F3F] dark:bg-[#1A1A1A]/95"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="flex min-w-0 items-center gap-2">
                {completed ? (
                  <CheckCircle2
                    size={18}
                    className="shrink-0 text-emerald-600 dark:text-emerald-400"
                  />
                ) : cancelled ? (
                  <XCircle
                    size={18}
                    className="shrink-0 text-neutral-500 dark:text-neutral-400"
                  />
                ) : failed ? (
                  <AlertTriangle
                    size={18}
                    className="shrink-0 text-red-600 dark:text-red-400"
                  />
                ) : (
                  <Download
                    size={18}
                    className="shrink-0 text-cath-red-700 dark:text-red-400"
                  />
                )}
                <p
                  title={item.filename}
                  className="truncate text-xs font-bold text-foreground dark:text-white"
                >
                  {item.filename}
                </p>
              </div>
              <button
                type="button"
                aria-label={copy.dismiss || "Dismiss"}
                onClick={() => dismissItem(item.id)}
                className="rounded-lg p-1 text-secondary transition-colors hover:bg-neutral-100 hover:text-foreground dark:text-[#AAAAAA] dark:hover:bg-[#2F2F2F] dark:hover:text-white cursor-pointer"
              >
                <X size={14} />
              </button>
            </div>

            <p className="mt-1 text-[11px] text-secondary dark:text-[#AAAAAA]">
              {formatStatusText(item)}
            </p>

            {active && (
              <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-neutral-200 dark:bg-[#333333]">
                <div
                  className={`h-full rounded-full bg-cath-red-700 transition-all duration-200 dark:bg-red-500 ${
                    item.percent === null ? "w-1/2 animate-pulse" : ""
                  }`}
                  style={
                    item.percent !== null
                      ? { width: `${item.percent}%` }
                      : undefined
                  }
                />
              </div>
            )}

            <div className="mt-2.5 flex flex-wrap items-center gap-2">
              {active && (
                <button
                  type="button"
                  onClick={() => handleCancel(item.id)}
                  className="rounded-full border border-border px-2.5 py-1 text-[11px] font-semibold text-foreground transition-colors hover:bg-neutral-100 dark:border-[#3F3F3F] dark:text-neutral-200 dark:hover:bg-[#2B2B2B] cursor-pointer"
                >
                  {copy.cancel || "Cancel"}
                </button>
              )}

              {completed && item.canOpen && (
                <button
                  type="button"
                  onClick={() => handleOpen(item.id)}
                  className="inline-flex items-center gap-1 rounded-full bg-cath-red-700 px-2.5 py-1 text-[11px] font-semibold text-white transition-colors hover:bg-cath-red-800 dark:bg-[#B20514] dark:hover:bg-[#990011] cursor-pointer"
                >
                  <FileDown size={12} />
                  <span>{copy.openFile || "Open"}</span>
                </button>
              )}

              {completed && (
                <button
                  type="button"
                  onClick={() => handleShowInFolder(item.id)}
                  className="inline-flex items-center gap-1 rounded-full border border-border px-2.5 py-1 text-[11px] font-semibold text-foreground transition-colors hover:bg-neutral-100 dark:border-[#3F3F3F] dark:text-neutral-200 dark:hover:bg-[#2B2B2B] cursor-pointer"
                >
                  <FolderOpen size={12} />
                  <span>{copy.showInFolder || "Show in folder"}</span>
                </button>
              )}
            </div>
          </div>
        )
      })}
    </aside>
  )
}

export default DesktopDownloadToast

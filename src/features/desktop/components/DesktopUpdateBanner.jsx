import React, { useEffect, useMemo, useState } from "react"
import { ArrowDownToLine, Sparkles, X } from "lucide-react"
import { useLanguage } from "@/shared/context/LanguageContext"
import { useGetDesktopLatestReleaseQuery } from "@/store/api/authApi"
import {
  detectDesktopPlatform,
  isCatspeakDesktop,
  isSafeHttpsUrl,
} from "@/features/video-call/utils/desktopBridge"
import { isNewerDesktopVersion } from "../utils/semver"

export const DISMISSED_UPDATE_SESSION_KEY =
  "catspeak:desktop:dismissedUpdateVersion"

const readDismissedVersion = () => {
  try {
    return window.sessionStorage.getItem(DISMISSED_UPDATE_SESSION_KEY)
  } catch {
    return null
  }
}

const writeDismissedVersion = (version) => {
  try {
    window.sessionStorage.setItem(DISMISSED_UPDATE_SESSION_KEY, String(version))
  } catch {
    // Ignore private-mode storage errors.
  }
}

/**
 * Update notification banner for Catspeak Desktop.
 *
 * - Prefers Electron Main's native `window.catspeakDesktop.updates` IPC bridge
 *   so mid-call deferral (`isCallActive`) is honored and `openDownload()` opens
 *   Main's cached validated release URL without taking an untrusted URL arg.
 * - Falls back to `GET /api/desktop/latest` + SemVer comparison ONLY on older
 *   desktop binaries (e.g. `v0.1.0-beta.1`) that do not expose `updates`.
 * - Renders `null` on Web.
 */
const DesktopUpdateBanner = () => {
  const { t } = useLanguage()
  const copy = t.desktop?.update || {}

  const desktopBridge =
    typeof window !== "undefined" ? window.catspeakDesktop : undefined
  const isDesktop = isCatspeakDesktop({ bridge: desktopBridge })
  const hasNativeUpdatesBridge = Boolean(
    isDesktop &&
      desktopBridge?.updates &&
      typeof desktopBridge.updates.onAvailable === "function",
  )

  const [nativeUpdate, setNativeUpdate] = useState(null)
  const [dismissedVersion, setDismissedVersion] = useState(readDismissedVersion)

  useEffect(() => {
    if (!hasNativeUpdatesBridge) return undefined
    let active = true
    const updatesBridge = window.catspeakDesktop?.updates
    if (!updatesBridge) return undefined

    const unwrapUpdate = (raw) => {
      if (!raw || typeof raw !== "object") return null
      const candidate =
        raw.update && typeof raw.update === "object" ? raw.update : raw
      return candidate?.latestVersion ? candidate : null
    }

    const handleAvailable = (payload) => {
      if (!active) return
      const resolved = unwrapUpdate(payload)
      if (!resolved) return
      setNativeUpdate(resolved)
    }

    if (typeof updatesBridge.getLatest === "function") {
      Promise.resolve(updatesBridge.getLatest())
        .then((latest) => {
          if (!active) return
          const resolved = unwrapUpdate(latest)
          if (resolved) {
            setNativeUpdate(resolved)
          }
        })
        .catch(() => {})
    }

    const unsubscribe = updatesBridge.onAvailable(handleAvailable)
    return () => {
      active = false
      if (typeof unsubscribe === "function") {
        unsubscribe()
      } else if (typeof updatesBridge.offAvailable === "function") {
        updatesBridge.offAvailable(handleAvailable)
      }
    }
  }, [hasNativeUpdatesBridge])

  const { data: fallbackRelease } = useGetDesktopLatestReleaseQuery(undefined, {
    skip: !isDesktop || hasNativeUpdatesBridge,
  })

  const platform = useMemo(() => detectDesktopPlatform(), [])

  if (!isDesktop) return null

  let updateInfo = null
  if (hasNativeUpdatesBridge) {
    if (nativeUpdate?.latestVersion) {
      updateInfo = {
        version: String(nativeUpdate.latestVersion),
        native: true,
        downloadUrl: null,
      }
    }
  } else if (
    fallbackRelease?.version &&
    desktopBridge?.version &&
    isNewerDesktopVersion(desktopBridge.version, fallbackRelease.version)
  ) {
    const downloads = fallbackRelease.downloads || {}
    const preferredKey =
      platform === "win-x64"
        ? "win-x64"
        : platform === "mac-x64"
          ? downloads["mac-x64"]?.url
            ? "mac-x64"
            : "mac-arm64"
          : platform === "mac-arm64"
            ? "mac-arm64"
            : Object.keys(downloads)[0]
    const candidateUrl = preferredKey ? downloads[preferredKey]?.url : null
    if (isSafeHttpsUrl(candidateUrl)) {
      updateInfo = {
        version: String(fallbackRelease.version),
        native: false,
        downloadUrl: candidateUrl,
      }
    }
  }

  if (!updateInfo || dismissedVersion === updateInfo.version) return null

  const message = (
    copy.available || "Catspeak Desktop {{version}} is available"
  ).replaceAll("{{version}}", () => updateInfo.version)

  const handleDownload = () => {
    if (updateInfo.native) {
      const openDownload = window.catspeakDesktop?.updates?.openDownload
      if (typeof openDownload === "function") {
        void Promise.resolve(openDownload()).catch(() => {})
      }
      return
    }

    if (updateInfo.downloadUrl && isSafeHttpsUrl(updateInfo.downloadUrl)) {
      const openExternal = window.catspeakDesktop?.shell?.openExternal
      if (typeof openExternal === "function") {
        void Promise.resolve(openExternal(updateInfo.downloadUrl)).catch(
          () => {},
        )
        return
      }
      window.open(updateInfo.downloadUrl, "_blank", "noopener,noreferrer")
    }
  }

  const handleDismiss = () => {
    writeDismissedVersion(updateInfo.version)
    setDismissedVersion(updateInfo.version)
    if (updateInfo.native) {
      const dismissFn = window.catspeakDesktop?.updates?.dismiss
      if (typeof dismissFn === "function") {
        void Promise.resolve(dismissFn(updateInfo.version)).catch(() => {})
      }
    }
  }

  return (
    <div
      role="status"
      data-testid="desktop-update-banner"
      className="fixed bottom-4 right-4 z-[1250] flex max-w-[calc(100vw-2rem)] items-center gap-3 rounded-2xl border border-cath-red-700/25 bg-white/95 px-4 py-3 shadow-xl backdrop-blur-md dark:border-red-500/30 dark:bg-[#1A1A1A]/95"
    >
      <Sparkles
        size={18}
        className="shrink-0 text-cath-red-700 dark:text-red-400"
      />
      <p className="text-xs font-semibold text-foreground dark:text-white">
        {message}
      </p>
      <button
        type="button"
        onClick={handleDownload}
        className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-cath-red-700 px-3 py-1.5 text-xs font-bold text-white transition-colors hover:bg-cath-red-800 dark:bg-[#B20514] dark:hover:bg-[#990011] cursor-pointer"
      >
        <ArrowDownToLine size={13} />
        <span>{copy.downloadAction || "Download update"}</span>
      </button>
      <button
        type="button"
        aria-label={copy.dismiss || "Dismiss"}
        onClick={handleDismiss}
        className="rounded-lg p-1 text-secondary transition-colors hover:bg-neutral-100 hover:text-foreground dark:text-[#AAAAAA] dark:hover:bg-[#2F2F2F] dark:hover:text-white cursor-pointer"
      >
        <X size={14} />
      </button>
    </div>
  )
}

export default DesktopUpdateBanner

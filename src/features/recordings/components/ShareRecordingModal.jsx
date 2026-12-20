import React, { useEffect, useRef, useState } from "react"
import { Check, Copy, Link as LinkIcon, RefreshCw } from "lucide-react"
import toast from "react-hot-toast"
import Modal from "@/shared/components/ui/Modal"
import Switch from "@/shared/components/ui/inputs/Switch"
import TextInput from "@/shared/components/ui/inputs/TextInput"
import { PillButton } from "@/shared/components/ui/buttons"
import {
  useGetRecordingShareSettingsQuery,
  useUpdateRecordingTitleMutation,
  useUpdateRecordingShareSettingsMutation,
  useRegenerateRecordingShareTokenMutation,
} from "@/store/api/recordingsApi"

const DAY_MS = 24 * 60 * 60 * 1000
const PRESET_TOLERANCE_MS = 12 * 60 * 60 * 1000
const TITLE_MAX_LENGTH = 150

const EXPIRY_PRESETS = [
  { value: "never", labelKey: "expiryNever", fallback: "No expiry" },
  { value: "7d", labelKey: "expiry7Days", fallback: "7 days" },
  { value: "30d", labelKey: "expiry30Days", fallback: "30 days" },
  { value: "custom", labelKey: "expiryCustom", fallback: "Custom" },
]

const pad2 = (value) => String(value).padStart(2, "0")

const toLocalInputValue = (date) => {
  if (!(date instanceof Date) || Number.isNaN(date.getTime())) return ""
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(
    date.getDate(),
  )}T${pad2(date.getHours())}:${pad2(date.getMinutes())}`
}

const parseLocalInputValue = (value) => {
  if (!value || typeof value !== "string") return null
  const [datePart, timePart] = value.split("T")
  if (!datePart || !timePart) return null
  const [year, month, day] = datePart.split("-").map(Number)
  const [hours, minutes] = timePart.split(":").map(Number)
  if (
    ![year, month, day, hours, minutes].every((part) => Number.isFinite(part))
  ) {
    return null
  }
  const parsed = new Date(year, month - 1, day, hours, minutes, 0, 0)
  return Number.isNaN(parsed.getTime()) ? null : parsed
}

const unwrapPayload = (response) => {
  let payload = response
  for (let i = 0; i < 2; i += 1) {
    if (
      payload &&
      typeof payload === "object" &&
      payload.data &&
      typeof payload.data === "object"
    ) {
      payload = payload.data
    }
  }
  return payload && typeof payload === "object" ? payload : null
}

const extractShareToken = (source) => {
  if (!source || typeof source !== "object") return null
  if (typeof source.shareToken === "string" && source.shareToken.trim()) {
    return source.shareToken.trim()
  }
  const rawUrl =
    typeof source.shareUrl === "string"
      ? source.shareUrl
      : typeof source.publicShareUrl === "string"
        ? source.publicShareUrl
        : ""
  if (!rawUrl) return null
  const cleanPath = rawUrl.split("?")[0].split("#")[0]
  const parts = cleanPath.split("/").filter(Boolean)
  return parts.pop() || null
}

const shareLinkFor = (token) =>
  token
    ? `${window.location.origin}/shared-recording/${encodeURIComponent(token)}`
    : ""

/**
 * ShareRecordingModal — owner-side share management for a recording.
 * Allows renaming, toggling public link access, download permission, link
 * expiry, copying the share URL, and regenerating the share token.
 */
const ShareRecordingModal = ({ open, onClose, recording, t }) => {
  const recordingId = recording?.recordingId
  const modalT = t?.recordings?.shareModal || {}

  const {
    data: shareSettingsResponse,
    isLoading: isLoadingSettings,
    isError: isShareSettingsError,
    refetch: refetchShareSettings,
  } = useGetRecordingShareSettingsQuery(recordingId, {
    skip: !open || !recordingId,
  })
  const [updateRecordingTitle, { isLoading: isSavingTitle }] =
    useUpdateRecordingTitleMutation()
  const [updateRecordingShareSettings, { isLoading: isSavingSettings }] =
    useUpdateRecordingShareSettingsMutation()
  const [regenerateRecordingShareToken, { isLoading: isRegenerating }] =
    useRegenerateRecordingShareTokenMutation()

  const [title, setTitle] = useState("")
  const [titleError, setTitleError] = useState("")
  const [isPublic, setIsPublic] = useState(false)
  const [allowDownload, setAllowDownload] = useState(false)
  const [expiryPreset, setExpiryPreset] = useState("never")
  const [customExpiry, setCustomExpiry] = useState("")
  const [expiryError, setExpiryError] = useState("")
  const [localToken, setLocalToken] = useState(null)
  const [hasExpiredNotice, setHasExpiredNotice] = useState(false)
  const [isSavingPublicToggle, setIsSavingPublicToggle] = useState(false)

  const recordingTitleRef = useRef(recording?.title ?? "")
  recordingTitleRef.current = recording?.title ?? ""

  const shareSettings = unwrapPayload(shareSettingsResponse)
  const isBusy = isSavingSettings || isSavingPublicToggle || isRegenerating
  const shareUrl = isPublic ? shareLinkFor(localToken) : ""
  const minDateTime = toLocalInputValue(new Date())

  // Reset local edits whenever the modal opens for a (possibly new) recording.
  useEffect(() => {
    if (!open) return
    setTitle(recordingTitleRef.current)
    setTitleError("")
    setExpiryError("")
    setCustomExpiry("")
    setIsPublic(false)
    setAllowDownload(false)
    setExpiryPreset("never")
    setLocalToken(null)
    setHasExpiredNotice(false)
  }, [open, recordingId])

  // Hydrate controls from the server-backed share settings.
  useEffect(() => {
    if (!open || !shareSettings) return
    setIsPublic(Boolean(shareSettings.isPublic))
    setAllowDownload(
      typeof shareSettings.allowDownload === "boolean"
        ? shareSettings.allowDownload
        : false,
    )
    setLocalToken(extractShareToken(shareSettings))

    const expiresRaw = shareSettings.shareExpiresAt ?? shareSettings.expiresAt
    const expiresDate = expiresRaw ? new Date(expiresRaw) : null
    const hasValidExpiry =
      expiresDate instanceof Date && !Number.isNaN(expiresDate.getTime())

    if (!hasValidExpiry) {
      setExpiryPreset("never")
      setCustomExpiry("")
      setHasExpiredNotice(Boolean(shareSettings.isExpired))
      return
    }

    const diff = expiresDate.getTime() - Date.now()
    if (Math.abs(diff - 7 * DAY_MS) <= PRESET_TOLERANCE_MS) {
      setExpiryPreset("7d")
      setCustomExpiry("")
    } else if (Math.abs(diff - 30 * DAY_MS) <= PRESET_TOLERANCE_MS) {
      setExpiryPreset("30d")
      setCustomExpiry("")
    } else {
      setExpiryPreset("custom")
      setCustomExpiry(toLocalInputValue(expiresDate))
    }
    setHasExpiredNotice(Boolean(shareSettings.isExpired) || diff <= 0)
  }, [open, shareSettings])

  const refreshShareToken = async () => {
    try {
      const result = await refetchShareSettings().unwrap()
      const payload = unwrapPayload(result)
      const token = extractShareToken(payload)
      if (token) setLocalToken(token)
      return payload
    } catch {
      return null
    }
  }

  const resolveExpiresAt = () => {
    if (expiryPreset === "never") return { value: null }
    if (expiryPreset === "7d") {
      return { value: new Date(Date.now() + 7 * DAY_MS).toISOString() }
    }
    if (expiryPreset === "30d") {
      return { value: new Date(Date.now() + 30 * DAY_MS).toISOString() }
    }
    const parsed = parseLocalInputValue(customExpiry)
    if (!parsed || parsed.getTime() <= Date.now()) {
      return {
        error: modalT.expiryPastError || "Expiration must be in the future",
      }
    }
    return { value: parsed.toISOString() }
  }

  const handleSaveTitle = async () => {
    if (!recordingId) return
    const trimmed = (title ?? "").trim()
    if (trimmed.length > TITLE_MAX_LENGTH) {
      const message =
        modalT.titleTooLong || "Title must be 150 characters or fewer"
      setTitleError(message)
      toast.error(message)
      return
    }
    setTitleError("")
    try {
      await updateRecordingTitle({ recordingId, title: trimmed }).unwrap()
      setTitle(trimmed)
      toast.success(modalT.titleSaved || "Title saved")
    } catch {
      toast.error(modalT.titleSaveFailed || "Failed to save title")
    }
  }

  const handleCopyLink = async () => {
    if (!shareUrl) return
    try {
      if (!navigator.clipboard?.writeText) {
        throw new Error("Clipboard unavailable")
      }
      await navigator.clipboard.writeText(shareUrl)
      toast.success(modalT.linkCopied || "Link copied to clipboard")
    } catch {
      toast.error(modalT.copyFailed || "Failed to copy link")
    }
  }

  const handleTogglePublic = async (event) => {
    const checked = Boolean(event?.target?.checked)
    setIsPublic(checked)
    if (!checked || !recordingId) return

    setExpiryError("")
    const expires = resolveExpiresAt()
    if (expires.error) {
      setExpiryError(expires.error)
      toast.error(expires.error)
      setIsPublic(false)
      return
    }

    setIsSavingPublicToggle(true)
    try {
      const response = await updateRecordingShareSettings({
        recordingId,
        isPublic: true,
        allowDownload,
        expiresAt: expires.value,
      }).unwrap()
      const payload = unwrapPayload(response)
      const token = extractShareToken(payload)
      if (token) setLocalToken(token)
      else await refreshShareToken()
      setHasExpiredNotice(false)
    } catch {
      setIsPublic(false)
      toast.error(modalT.settingsFailed || "Failed to save share settings")
    } finally {
      setIsSavingPublicToggle(false)
    }
  }

  const handleSaveSettings = async () => {
    if (!recordingId) return
    setExpiryError("")
    const expires = resolveExpiresAt()
    if (expires.error) {
      setExpiryError(expires.error)
      toast.error(expires.error)
      return
    }

    try {
      const response = await updateRecordingShareSettings({
        recordingId,
        isPublic,
        allowDownload,
        expiresAt: expires.value,
      }).unwrap()
      const payload = unwrapPayload(response)
      const token = extractShareToken(payload)
      if (token) setLocalToken(token)
      else if (isPublic) await refreshShareToken()
      setHasExpiredNotice(false)
      toast.success(modalT.settingsSaved || "Share settings saved")
    } catch {
      toast.error(modalT.settingsFailed || "Failed to save share settings")
    }
  }

  const handleRegenerateToken = async () => {
    if (!recordingId) return
    try {
      const response = await regenerateRecordingShareToken(
        recordingId,
      ).unwrap()
      const payload = unwrapPayload(response)
      const token = extractShareToken(payload)
      if (token) setLocalToken(token)
      else await refreshShareToken()
      toast.success(
        modalT.regenerateSuccess || "New share link generated",
      )
    } catch {
      toast.error(
        modalT.settingsFailed || "Failed to regenerate share link",
      )
    }
  }

  if (!recording) return null

  const footer = (
    <div className="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-between gap-3">
      <PillButton
        variant="secondary"
        onClick={onClose}
        className="w-full sm:w-auto"
      >
        {t?.recordings?.deleteModal?.cancel || "Cancel"}
      </PillButton>
      <PillButton
        onClick={handleSaveSettings}
        loading={isSavingSettings}
        disabled={
          !recordingId ||
          isSavingPublicToggle ||
          isRegenerating ||
          isLoadingSettings
        }
        className="w-full sm:w-auto"
      >
        {modalT.saveSettings || "Save share settings"}
      </PillButton>
    </div>
  )

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={modalT.title || "Share recording"}
      className="md:max-w-xl w-full"
      bodyClassName="px-4 sm:px-6 flex-1 overflow-y-auto"
      footer={footer}
    >
      <div className="flex flex-col gap-6">
        {/* Recording identity card */}
        <div className="bg-primaryBg dark:bg-[#242424] border border-border rounded-xl p-4 flex items-center gap-3.5">
          <div className="shrink-0 flex items-center justify-center w-10 h-10 rounded-full bg-white dark:bg-[#2f2f2f] text-cath-red-700 dark:text-[#FF6B6B]">
            <LinkIcon className="w-5 h-5" aria-hidden="true" />
          </div>
          <div className="flex flex-col min-w-0 flex-1">
            <span className="truncate font-medium" title={title || recording.title}>
              {title || recording.title || t?.recordings?.player?.title || "Recording"}
            </span>
            <span className="text-sm text-secondary">
              {recording.meetingId || `#${recordingId}`}
            </span>
          </div>
        </div>

        {isShareSettingsError && (
          <div
            role="alert"
            className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/30 px-4 py-3 text-sm text-red-700 dark:text-red-300"
          >
            <span>
              {modalT.loadFailed || "Failed to load share settings"}
            </span>
            <PillButton
              variant="subtle"
              onClick={() => refetchShareSettings()}
            >
              {t?.recordings?.player?.retry || "Retry"}
            </PillButton>
          </div>
        )}

        {hasExpiredNotice && isPublic && (
          <div
            role="status"
            className="rounded-xl border border-amber-200 dark:border-amber-900/60 bg-amber-50 dark:bg-amber-950/30 px-4 py-3 text-sm text-amber-800 dark:text-amber-200"
          >
            {modalT.expiredNotice ||
              "This share link has expired. Update the expiry settings to reactivate it."}
          </div>
        )}

        {/* Inline title editing */}
        <div className="flex flex-col gap-2">
          <TextInput
            id="share-recording-title"
            label={modalT.recordingTitleLabel || "Recording title"}
            placeholder={
              modalT.recordingTitlePlaceholder ||
              "Enter a title for this recording"
            }
            value={title}
            onChange={(event) => {
              setTitle(event.target.value)
              if (titleError) setTitleError("")
            }}
            error={titleError || undefined}
            maxLength={TITLE_MAX_LENGTH}
            showCount
            containerClassName="w-full"
            className="min-h-[44px]"
          />
          <div className="flex justify-end">
            <PillButton
              variant="secondary"
              onClick={handleSaveTitle}
              loading={isSavingTitle}
              disabled={!recordingId || isBusy}
              startIcon={<Check className="w-4 h-4" />}
            >
              {modalT.saveTitle || "Save title"}
            </PillButton>
          </div>
        </div>

        {/* Public access toggle */}
        <div className="flex items-center justify-between gap-4">
          <div className="flex flex-col min-w-0">
            <span className="font-medium text-[#1A1C1C] dark:text-neutral-100">
              {modalT.publicAccessLabel || "Public link access"}
            </span>
            <span className="text-sm text-secondary">
              {modalT.publicAccessHint ||
                "Anyone with the link can view this recording"}
            </span>
          </div>
          <Switch
            checked={isPublic}
            onChange={handleTogglePublic}
            disabled={!recordingId || isBusy || isLoadingSettings}
            colorClass="peer-checked:bg-[#990011]"
            aria-label={modalT.publicAccessLabel || "Public link access"}
          />
        </div>

        {/* Allow download toggle */}
        <div className="flex items-center justify-between gap-4">
          <div className="flex flex-col min-w-0">
            <span className="font-medium text-[#1A1C1C] dark:text-neutral-100">
              {modalT.allowDownloadLabel || "Allow viewers to download"}
            </span>
            <span className="text-sm text-secondary">
              {modalT.allowDownloadHint ||
                "Viewers can save a copy of this recording"}
            </span>
          </div>
          <Switch
            checked={allowDownload}
            onChange={(event) => setAllowDownload(event.target.checked)}
            disabled={!recordingId || isBusy || isLoadingSettings}
            colorClass="peer-checked:bg-[#8e1115]"
            aria-label={
              modalT.allowDownloadLabel || "Allow viewers to download"
            }
          />
        </div>

        {/* Link expiry */}
        <div className="flex flex-col gap-3">
          <span className="font-medium text-[#1A1C1C] dark:text-neutral-100">
            {modalT.expiryLabel || "Link expiry"}
          </span>
          <div
            role="group"
            aria-label={modalT.expiryLabel || "Link expiry"}
            className="grid grid-cols-2 sm:grid-cols-4 gap-2"
          >
            {EXPIRY_PRESETS.map((preset) => {
              const selected = expiryPreset === preset.value
              return (
                <button
                  key={preset.value}
                  type="button"
                  aria-pressed={selected}
                  disabled={!recordingId || isBusy}
                  onClick={() => {
                    setExpiryPreset(preset.value)
                    setExpiryError("")
                  }}
                  className={`min-h-[44px] px-3 rounded-xl border text-sm font-medium transition-colors touch-manipulation disabled:opacity-50 disabled:cursor-not-allowed ${
                    selected
                      ? "bg-cath-red-700 border-cath-red-700 text-white"
                      : "bg-white dark:bg-[#272727] border-border text-[#1A1C1C] dark:text-neutral-200 hover:bg-primaryBg dark:hover:bg-[#3D3D3D]"
                  }`}
                >
                  {modalT[preset.labelKey] || preset.fallback}
                </button>
              )
            })}
          </div>

          {expiryPreset === "custom" && (
            <label className="flex flex-col gap-1.5">
              <span className="text-sm text-secondary">
                {modalT.customExpiryLabel || "Expiry date and time"}
              </span>
              <input
                type="datetime-local"
                value={customExpiry}
                min={minDateTime}
                disabled={!recordingId || isBusy}
                onChange={(event) => {
                  setCustomExpiry(event.target.value)
                  if (expiryError) setExpiryError("")
                }}
                aria-label={
                  modalT.customExpiryLabel || "Expiry date and time"
                }
                aria-invalid={expiryError ? "true" : undefined}
                className={`min-h-[44px] w-full rounded-xl border bg-white dark:bg-[#1f1f1f] px-3 text-sm text-[#1A1C1C] dark:text-neutral-100 dark:[color-scheme:dark] focus:outline-none focus:ring-2 focus:ring-cath-red-700/40 disabled:opacity-50 disabled:cursor-not-allowed ${
                  expiryError
                    ? "border-red-500"
                    : "border-border"
                }`}
              />
            </label>
          )}

          {expiryError && (
            <span className="text-sm text-red-600 dark:text-red-400" role="alert">
              {expiryError}
            </span>
          )}
        </div>

        {/* Share link */}
        <div className="flex flex-col gap-3">
          <TextInput
            id="share-recording-url"
            label={modalT.shareLinkLabel || "Share link"}
            readOnly
            value={shareUrl}
            placeholder={
              modalT.publicAccessHint ||
              "Anyone with the link can view this recording"
            }
            icon={LinkIcon}
            containerClassName="w-full"
            className="min-h-[44px]"
          />
          <div className="flex flex-col sm:flex-row gap-2">
            <PillButton
              variant="secondary"
              onClick={handleCopyLink}
              disabled={!shareUrl || isBusy}
              startIcon={<Copy className="w-4 h-4" />}
              className="w-full sm:w-auto"
            >
              {modalT.copyLink || "Copy link"}
            </PillButton>
            <PillButton
              variant="outline"
              onClick={handleRegenerateToken}
              loading={isRegenerating}
              disabled={!isPublic || !recordingId || isSavingSettings || isSavingPublicToggle}
              startIcon={<RefreshCw className="w-4 h-4" />}
              className="w-full sm:w-auto"
            >
              {modalT.regenerateLink || "Regenerate link"}
            </PillButton>
          </div>
          <p className="text-xs text-secondary">
            {modalT.regenerateHint ||
              "Regenerating immediately invalidates the previous link."}
          </p>
        </div>
      </div>
    </Modal>
  )
}

export default ShareRecordingModal

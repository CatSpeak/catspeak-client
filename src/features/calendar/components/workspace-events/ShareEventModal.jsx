import React, { useEffect, useRef, useState } from "react"
import { Check, Copy, Loader2, Share2 } from "lucide-react"
import { QRCodeSVG } from "qrcode.react"
import { toast } from "react-hot-toast"
import Modal from "@/shared/components/ui/Modal"
import { useAuth } from "@/features/auth/hooks/useAuth"
import useEventShare from "../../hooks/useEventShare"
import { getIsCreator } from "../../utils/eventPermissions"

const ShareEventBody = ({ item, occurrenceId, visibilityScope, isCreator, languageCommunity, cal = {} }) => {
  const [copied, setCopied] = useState(false)
  const autoTriggeredRef = useRef(false)
  const { shareUrl, errorMessage, isSharing, isDisabled, handleShare } = useEventShare({
    occurrenceId,
    visibilityScope,
    isCreator,
    languageCommunity,
  })

  useEffect(() => {
    if (autoTriggeredRef.current) return
    autoTriggeredRef.current = true
    handleShare()
  }, [handleShare])

  const handleCopy = async () => {
    if (!shareUrl) return
    try {
      await navigator.clipboard.writeText(shareUrl)
      setCopied(true)
      toast.success(cal.copied || "Đã sao chép liên kết")
      window.setTimeout(() => setCopied(false), 1800)
    } catch (err) {
      console.error("Failed to copy share link:", err)
      toast.error(cal.copyFailed || "Không thể sao chép liên kết.")
    }
  }

  return (
    <div className="flex flex-col gap-4 py-1">
      {item?.title ? (
        <p className="text-sm font-medium text-zinc-700 dark:text-zinc-200 line-clamp-2">{item.title}</p>
      ) : null}

      {isSharing ? (
        <div className="flex flex-col items-center justify-center py-8 gap-2 text-sm text-zinc-500 dark:text-zinc-400">
          <Loader2 className="w-6 h-6 animate-spin text-[var(--cath-red-accessible)]" aria-hidden="true" />
          <span>{cal.workspaceLoadingEvents || "Đang tạo liên kết..."}</span>
        </div>
      ) : errorMessage ? (
        <p className="text-sm text-[var(--cath-red-accessible)] bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900/50 rounded-xl px-3.5 py-2.5">
          {errorMessage}
        </p>
      ) : shareUrl ? (
        <>
          <div className="flex justify-center">
            <div className="p-3 bg-white rounded-2xl border border-zinc-200 dark:border-zinc-700 shadow-sm">
              <QRCodeSVG value={shareUrl} size={160} />
            </div>
          </div>

          <div className="flex items-center gap-2 rounded-2xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-900 pl-3.5 pr-1.5 py-1">
            <input
              type="text"
              readOnly
              value={shareUrl}
              aria-label={cal.shareLink || "Chia sẻ liên kết"}
              onFocus={(e) => e.target.select()}
              className="flex-1 min-w-0 bg-transparent text-sm text-zinc-800 dark:text-zinc-100 focus:outline-none truncate"
            />
            <button
              type="button"
              onClick={handleCopy}
              aria-label={cal.copy || "Sao chép"}
              className="min-h-[44px] min-w-[44px] px-3 rounded-xl inline-flex items-center justify-center gap-1.5 text-sm font-medium bg-[var(--cath-primary)] text-white hover:opacity-90 transition-opacity focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--cath-red-accessible)]"
            >
              {copied ? <Check className="w-4 h-4 shrink-0" aria-hidden="true" /> : <Copy className="w-4 h-4 shrink-0" aria-hidden="true" />}
              <span className="hidden sm:inline">{cal.copy || "Sao chép"}</span>
            </button>
          </div>

          <p className="text-xs text-zinc-500 dark:text-zinc-400">{cal.linkExpires || "Liên kết hết hạn sau 7 ngày"}</p>
        </>
      ) : (
        <button
          type="button"
          onClick={handleShare}
          disabled={isDisabled}
          className="min-h-[44px] w-full rounded-xl px-4 inline-flex items-center justify-center gap-2 text-sm font-medium bg-[var(--cath-primary)] text-white hover:opacity-90 disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--cath-red-accessible)]"
        >
          <Share2 className="w-4 h-4" aria-hidden="true" />
          <span>{cal.shareEvent || "Chia sẻ sự kiện"}</span>
        </button>
      )}
    </div>
  )
}

const ShareEventModal = ({ open, item, onClose, cal = {} }) => {
  const { user } = useAuth()
  const occurrenceId = item?.occurrenceId ?? (item?.isRecurringGroup ? item?.subOccurrences?.[0]?.id : item?.id) ?? null
  const isCreator = Boolean(item?.source === "owned" || getIsCreator(user, item))

  return (
    <Modal
      open={Boolean(open && item)}
      onClose={onClose}
      fullScreenOnMobile={false}
      title={cal.shareEvent || cal.workspaceShare || "Chia sẻ sự kiện"}
      className="w-[92vw] sm:w-full max-w-md rounded-2xl bg-white dark:bg-[#1A1A1A] border border-zinc-200 dark:border-zinc-800 shadow-xl"
      headerClassName="flex items-center justify-between px-5 py-4 border-b border-zinc-200 dark:border-zinc-800"
      bodyClassName="px-5 py-4 overflow-y-auto"
    >
      {open && item ? (
        <ShareEventBody
          key={`${occurrenceId ?? "none"}-${item?.visibilityScope ?? ""}`}
          item={item}
          occurrenceId={occurrenceId}
          visibilityScope={item?.visibilityScope}
          isCreator={isCreator}
          languageCommunity={item?.languageCommunity}
          cal={cal}
        />
      ) : null}
    </Modal>
  )
}

export default ShareEventModal

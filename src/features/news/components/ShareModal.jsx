import React, { useMemo, useState } from "react"
import Modal from "@/shared/components/ui/Modal"
import TextInput from "@/shared/components/ui/inputs/TextInput"
import PillButton from "@/shared/components/ui/buttons/PillButton"
import { toast } from "react-hot-toast"
import { useLanguage } from "@/shared/context/LanguageContext"
import { getSafeExternalHttpUrl, getSafeHttpUrlOrRelative } from "@/shared/utils/safeUrl"

const FALLBACK_PREVIEW_IMAGE = "/og/news.jpg"

const safeHostname = (value) => {
  if (!value) return ""
  try {
    return new URL(value, window.location.origin).hostname
  } catch {
    return ""
  }
}

const ShareModal = ({ open, onClose, shareUrl, preview = null }) => {
  const { t } = useLanguage()
  const [isCopied, setIsCopied] = useState(false)
  const [failedImage, setFailedImage] = useState(null)

  const previewImage = preview?.imageUrl
    ? getSafeHttpUrlOrRelative(preview.imageUrl) || FALLBACK_PREVIEW_IMAGE
    : FALLBACK_PREVIEW_IMAGE

  const displayImage =
    failedImage === previewImage ? FALLBACK_PREVIEW_IMAGE : previewImage
  const previewTitle =
    preview?.title || t.news?.newsDetail?.share || "CatSpeak"
  const previewDescription = preview?.description || ""
  const previewDomain = preview?.domain || safeHostname(shareUrl)

  const quickShareTargets = useMemo(
    () => [
      {
        key: "facebook",
        label: t.news?.newsDetail?.shareFacebook || "Facebook",
        buildUrl: (url) =>
          `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}`,
      },
      {
        key: "zalo",
        label: t.news?.newsDetail?.shareZalo || "Zalo",
        buildUrl: (url) =>
          `https://zalo.me/share?u=${encodeURIComponent(url)}`,
      },
    ],
    [t],
  )

  const handleCopy = async () => {
    if (isCopied || !shareUrl) return
    try {
      await navigator.clipboard.writeText(shareUrl)
      toast.success(
        t.news?.newsDetail?.linkCopied || "Link copied to clipboard!",
      )
      setIsCopied(true)
      setTimeout(() => setIsCopied(false), 1000)
    } catch (e) {
      console.error("Copy failed", e)
      toast.error("Failed to copy link")
    }
  }

  const handleQuickShare = (event, buildUrl) => {
    event?.preventDefault?.()
    if (!shareUrl) return
    const targetUrl = getSafeExternalHttpUrl(buildUrl(shareUrl))
    if (!targetUrl) return
    window.open(targetUrl, "_blank", "noopener,noreferrer")
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={t.news?.newsDetail?.share || "Share"}
      showCloseButton={true}
      className="rounded-3xl max-w-md border border-border dark:border-[#3F3F3F]"
      bodyClassName="px-4 flex-1 overflow-y-auto"
      footer={
        <div className="flex justify-end gap-2">
          <PillButton
            type="button"
            variant={isCopied ? "secondary" : "primary"}
            onClick={handleCopy}
            disabled={isCopied}
            className="w-full sm:w-auto"
          >
            {isCopied
              ? t.news?.newsDetail?.copied || "Copied!"
              : t.news?.newsDetail?.copy || "Copy"}
          </PillButton>
        </div>
      }
    >
      <div className="flex flex-col gap-4 py-2">
        {preview && (
          <div className="overflow-hidden rounded-2xl border border-border dark:border-[#3F3F3F] bg-white dark:bg-[#242424]">
            <div className="relative aspect-[1.91/1] w-full overflow-hidden bg-gray-100 dark:bg-[#2A2A2A]">
              <img
                src={displayImage}
                alt=""
                loading="lazy"
                decoding="async"
                onError={() => setFailedImage(previewImage)}
                className="h-full w-full object-cover"
              />
            </div>
            <div className="flex flex-col gap-1 px-3 py-2.5">
              {previewDomain && (
                <span className="truncate text-[11px] font-medium uppercase tracking-wide text-gray-500 dark:text-neutral-400">
                  {previewDomain}
                </span>
              )}
              <p className="line-clamp-2 text-sm font-semibold text-gray-900 dark:text-white">
                {previewTitle}
              </p>
              {previewDescription && (
                <p className="line-clamp-2 text-xs text-gray-600 dark:text-neutral-300">
                  {previewDescription}
                </p>
              )}
            </div>
          </div>
        )}

        <TextInput id="share-url" value={shareUrl} readOnly />

        <div className="flex flex-wrap items-center gap-2">
          {quickShareTargets.map((target) => (
            <PillButton
              key={target.key}
              type="button"
              variant="secondary"
              onClick={(event) => handleQuickShare(event, target.buildUrl)}
              disabled={!shareUrl}
            >
              {target.label}
            </PillButton>
          ))}
        </div>
      </div>
    </Modal>
  )
}

export default ShareModal

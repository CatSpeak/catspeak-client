import { getSafeMediaUrl } from "@/shared/utils/imageUtils"

/**
 * Trigger a browser-native download of a server-presigned http(s) URL using a
 * temporary anchor element. The server's `Content-Disposition: attachment`
 * header drives the download; we never fetch the media or build a Blob.
 *
 * Returns `true` when the click was dispatched, `false` when the URL is
 * missing/unsafe or the DOM is unavailable.
 */
export function triggerNativePresignedDownload(rawUrl, fileName) {
  const validated = getSafeMediaUrl(rawUrl)
  if (!validated || !/^https?:\/\//i.test(validated)) return false
  if (typeof document === "undefined" || !document.body) return false

  const anchor = document.createElement("a")
  anchor.href = validated
  anchor.rel = "noopener noreferrer"
  if (typeof fileName === "string" && fileName.trim()) {
    anchor.download = fileName.trim()
  }
  anchor.style.display = "none"

  document.body.appendChild(anchor)
  try {
    anchor.click()
  } finally {
    anchor.remove()
  }
  return true
}

export const triggerFileDownloadFromResult = (
  result,
  fileName,
  {
    rejectText = false,
    invalidResponseMessage = "Invalid file response",
    deferRevokeMs = 0,
  } = {},
) => {
  let url = ""
  let ownsUrl = false
  let link = null

  try {
    const isBlob = typeof Blob !== "undefined" && result instanceof Blob
    const wrappedBlob =
      !isBlob && typeof Blob !== "undefined" && result?.data instanceof Blob
        ? result.data
        : null
    const blob = isBlob ? result : wrappedBlob

    const size = blob ? blob.size : Number(result?.size ?? 0)
    const rawType = blob ? blob.type : result?.type
    const responseType = String(rawType || "").toLowerCase()

    if (
      !result ||
      !Number.isFinite(size) ||
      size <= 0 ||
      responseType.includes("json") ||
      (rejectText && responseType.startsWith("text/"))
    ) {
      if (!blob && result?.objectUrl && typeof window !== "undefined") {
        window.URL?.revokeObjectURL?.(result.objectUrl)
      }
      throw new Error(invalidResponseMessage)
    }

    if (blob) {
      url = window.URL.createObjectURL(blob)
      ownsUrl = true
    } else if (typeof result.objectUrl === "string" && result.objectUrl) {
      url = result.objectUrl
      ownsUrl = true
    } else {
      throw new Error(invalidResponseMessage)
    }

    link = document.createElement("a")
    link.href = url
    if (fileName) {
      link.download = fileName
    }
    link.style.display = "none"
    document.body.appendChild(link)
    link.click()
  } finally {
    link?.remove()
    const targetUrl =
      url || (typeof result?.objectUrl === "string" ? result.objectUrl : "")
    if (ownsUrl && targetUrl && typeof window !== "undefined") {
      if (deferRevokeMs > 0) {
        window.setTimeout(
          () => window.URL?.revokeObjectURL?.(targetUrl),
          deferRevokeMs,
        )
      } else {
        window.URL?.revokeObjectURL?.(targetUrl)
      }
    }
  }
}

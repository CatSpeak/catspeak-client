import { useCallback, useState } from "react"
import { getSafeRasterImageUrl } from "@/shared/utils/imageUtils"
import { useAuthenticatedMediaUrl } from "@/shared/utils/authenticatedMedia"

/**
 * CS-21: renders an image only from a validated raster URL. Protected media
 * (`/api/media/...`, `/media/...`, `/api/post/...`) is fetched with the bearer
 * token and rendered through a same-origin object URL; unsafe values never
 * reach the DOM (`<img src>` stays undefined or the fallback is rendered).
 */
export default function ProtectedImage({
  src,
  alt = "",
  className,
  fallback = null,
  allowBlob = false,
  onError,
  ...imgProps
}) {
  const safeSrc = getSafeRasterImageUrl(src, { allowBlob })
  const { url: resolvedUrl, error } = useAuthenticatedMediaUrl(safeSrc)
  const [failedUrl, setFailedUrl] = useState(null)

  const hasFailed = resolvedUrl != null && failedUrl === resolvedUrl

  const handleError = useCallback(
    (event) => {
      if (resolvedUrl != null && failedUrl === resolvedUrl) return
      setFailedUrl(resolvedUrl ?? null)
      onError?.(event)
    },
    [failedUrl, onError, resolvedUrl],
  )

  if (!safeSrc) {
    return fallback
  }

  if (fallback && (!resolvedUrl || error || hasFailed)) {
    return fallback
  }

  return (
    <img
      alt={alt}
      className={className}
      loading="lazy"
      {...imgProps}
      src={hasFailed ? undefined : (resolvedUrl || undefined)}
      onError={handleError}
    />
  )
}

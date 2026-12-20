import { useCallback, useEffect, useMemo, useRef } from "react"
import { useGetRecordingStreamUrlQuery } from "@/store/api/recordingsApi"
import { getSafeMediaUrl } from "@/shared/utils/imageUtils"
import { useAuthenticatedMediaUrl } from "@/shared/utils/authenticatedMedia"

const STREAM_PATH_REGEX = /^\/api\/livekit\/recordings\/(\d+)\/stream(?:\?|$|#)/i

function extractRecordingId(safeUrl) {
  if (!safeUrl || typeof safeUrl !== "string") return null
  if (safeUrl.startsWith("/")) {
    return safeUrl.match(STREAM_PATH_REGEX)?.[1] || null
  }
  try {
    return new URL(safeUrl).pathname.match(STREAM_PATH_REGEX)?.[1] || null
  } catch {
    return null
  }
}

export function useRecordingStreamUrl(rawUrl, { enabled = true, retryNonce = 0 } = {}) {
  const safeUrl = useMemo(() => getSafeMediaUrl(rawUrl), [rawUrl])
  const recordingId = useMemo(() => extractRecordingId(safeUrl), [safeUrl])
  const shouldUseStreamUrl = Boolean(enabled && recordingId)

  const {
    data: streamData,
    isLoading: isStreamLoading,
    isFetching: isStreamFetching,
    error: streamError,
    refetch,
  } = useGetRecordingStreamUrlQuery(recordingId, {
    skip: !shouldUseStreamUrl,
    refetchOnMountOrArgChange: true,
  })

  const prevRetryNonceRef = useRef(retryNonce)
  useEffect(() => {
    if (retryNonce !== prevRetryNonceRef.current) {
      prevRetryNonceRef.current = retryNonce
      if (shouldUseStreamUrl) refetch()
    }
  }, [retryNonce, shouldUseStreamUrl, refetch])

  const authMedia = useAuthenticatedMediaUrl(
    enabled && !shouldUseStreamUrl ? safeUrl : null,
  )

  const rawResolvedUrl =
    typeof streamData === "string"
      ? streamData
      : streamData?.url || streamData?.streamUrl || null

  const safeStreamUrl = useMemo(() => {
    const validated = getSafeMediaUrl(rawResolvedUrl)
    return validated && /^https?:\/\//i.test(validated) ? validated : null
  }, [rawResolvedUrl])

  const retry = useCallback(() => {
    if (shouldUseStreamUrl) refetch()
  }, [shouldUseStreamUrl, refetch])

  if (!enabled) {
    return { url: null, isLoading: false, error: null, expiresAt: null, retry }
  }
  if (shouldUseStreamUrl) {
    return {
      url: safeStreamUrl,
      isLoading: isStreamLoading || isStreamFetching,
      error: streamError || null,
      expiresAt: streamData?.expiresAt || null,
      retry,
    }
  }
  return {
    url: authMedia.url,
    isLoading: authMedia.isLoading,
    error: authMedia.error,
    expiresAt: null,
    retry,
  }
}

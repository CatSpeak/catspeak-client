/**
 * Data mapping utilities for the Reels feature.
 * Maps backend API data models (ReelDto) to frontend state models (Reel).
 */

/**
 * Resolves relative media keys against the configured media/API host.
 *
 * @param {string} url
 * @returns {string}
 */
export const resolveReelMediaUrl = (url) => {
  if (!url || /^(?:[a-z][a-z\d+.-]*:|\/\/)/i.test(url)) return url || ""

  const configuredBase =
    import.meta.env.VITE_IMAGE_BASE_URL ||
    (import.meta.env.VITE_API_BASE_URL || "/api").replace(/\/api\/?$/i, "")
  const baseUrl = configuredBase.replace(/\/+$/, "")
  const relativeUrl = url.replace(/^\/+/, "")

  return baseUrl ? `${baseUrl}/${relativeUrl}` : `/${relativeUrl}`
}

/**
 * Derive natural aspect ratio metadata if dimensions are provided, without forcing
 * any fixed portrait/3:4 ratio when dimensions are absent.
 */
export const resolveReelDimensions = (dto) => {
  const rawWidth = Number(dto?.videoWidth ?? dto?.width ?? 0)
  const rawHeight = Number(dto?.videoHeight ?? dto?.height ?? 0)

  if (Number.isFinite(rawWidth) && Number.isFinite(rawHeight) && rawWidth > 0 && rawHeight > 0) {
    const width = Math.round(rawWidth)
    const height = Math.round(rawHeight)
    const orientation =
      width > height ? "landscape" : width < height ? "portrait" : "square"
    return {
      videoWidth: width,
      videoHeight: height,
      aspectRatio: `${width} / ${height}`,
      orientation,
    }
  }

  return {
    videoWidth: null,
    videoHeight: null,
    aspectRatio: null,
    orientation: null,
  }
}

/**
 * Maps a single ReelDto from the backend to the frontend Reel model structure.
 *
 * @param {Object} dto - The ReelDto backend object
 * @returns {Object|null} The mapped frontend Reel object
 */
export const mapReelDtoToFrontend = (dto) => {
  if (!dto) return null

  const tags = Array.isArray(dto.hashtags)
    ? dto.hashtags
    : (dto.tags || [])

  const author = {
    id: dto.accountId ? String(dto.accountId) : "",
    name: dto.nickname || dto.username || "Anonymous",
    avatarUrl: dto.avatarUrl || null,
    verified: false,
  }

  const { videoWidth, videoHeight, aspectRatio, orientation } =
    resolveReelDimensions(dto)

  return {
    id: String(dto.reelId),
    title: dto.title || "",
    description: dto.description || "",
    thumbnailUrl: resolveReelMediaUrl(dto.coverUrl),
    videoUrl: resolveReelMediaUrl(dto.videoUrl),
    videoWidth,
    videoHeight,
    aspectRatio,
    duration: Number(dto.duration) > 0 ? Number(dto.duration) : 0,
    views: dto.viewCount || 0,
    likes: dto.likesCount || 0,
    comments: dto.commentsCount || 0,
    shares: 0,
    isLiked: Boolean(dto.isLiked),
    createdAt: dto.createdAt || new Date().toISOString(),
    tags,
    author,
    orientation,
    connectedChallenges: (dto.connectedChallenges || []).map((challenge) => ({
      ...challenge,
      bannerUrl: resolveReelMediaUrl(challenge.bannerUrl),
    })),
  }
}

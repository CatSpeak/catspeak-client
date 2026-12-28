export const LAYOUT_SETTINGS_STORAGE_KEY = "catspeak_video_layout_settings"
export const LAYOUT_SETTINGS_VERSION = 2

export const MIN_MAX_TILES = 4
export const MAX_MAX_TILES = 16
export const DEFAULT_MAX_TILES = 9
export const MOBILE_PORTRAIT_MAX_TILES = 4

export const MOBILE_PORTRAIT_BREAKPOINT_PX = 640
export const MOBILE_STRIP_BREAKPOINT_PX = 768
export const DESKTOP_SIDEBAR_BREAKPOINT_PX = 1280

export const LARGE_ROOM_THRESHOLD = 25
export const AUTO_SPEAKER_DWELL_MS = 4000

export const LAYOUT_MODES = Object.freeze([
  "auto",
  "grid",
  "spotlight",
  "sidebar",
])

const VALID_LAYOUT_MODE_SET = new Set(LAYOUT_MODES)

const normalizeLayoutMode = (value) => {
  if (typeof value !== "string") return null
  const normalized = value.trim().toLowerCase()
  return VALID_LAYOUT_MODE_SET.has(normalized) ? normalized : null
}

/**
 * Resolves the default layout mode from media flags.
 * Returns "grid" when `layoutAutoDefault` is explicitly false, else "auto".
 */
export function getDefaultLayoutMode(mediaFlags) {
  const autoDefault =
    mediaFlags?.layoutAutoDefault ?? mediaFlags?.layout_auto_default
  return autoDefault === false ? "grid" : "auto"
}

/**
 * Clamps max tile count to an integer in [4, 16]; falls back to 9 for
 * non-finite, non-positive, or non-numeric values.
 */
export function clampMaxTiles(value) {
  const num =
    typeof value === "number"
      ? value
      : typeof value === "string" && value.trim() !== ""
        ? Number(value)
        : Number.NaN

  if (!Number.isFinite(num) || num <= 0) {
    return DEFAULT_MAX_TILES
  }

  return Math.min(MAX_MAX_TILES, Math.max(MIN_MAX_TILES, Math.round(num)))
}

/**
 * Parses and migrates persisted video layout settings (v1 -> v2).
 * Never throws on malformed JSON or invalid objects.
 */
export function parseLayoutSettings(raw, mediaFlags) {
  const defaultMode = getDefaultLayoutMode(mediaFlags)
  const fallback = {
    version: LAYOUT_SETTINGS_VERSION,
    layoutMode: defaultMode,
    maxTiles: DEFAULT_MAX_TILES,
    hideEmptyTiles: false,
  }

  if (raw == null || raw === "") {
    return fallback
  }

  let parsed = raw
  if (typeof raw === "string") {
    try {
      parsed = JSON.parse(raw)
    } catch {
      return fallback
    }
  }

  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    return fallback
  }

  const versionNum = Number(parsed.version)
  const isV1 =
    !parsed.version || !Number.isFinite(versionNum) || versionNum < LAYOUT_SETTINGS_VERSION

  const candidateMode = normalizeLayoutMode(parsed.layoutMode)
  let layoutMode
  if (isV1) {
    if (candidateMode === "grid" || candidateMode === null) {
      layoutMode = defaultMode
    } else {
      layoutMode = candidateMode
    }
  } else {
    layoutMode = candidateMode ?? defaultMode
  }

  return {
    version: LAYOUT_SETTINGS_VERSION,
    layoutMode,
    maxTiles: clampMaxTiles(parsed.maxTiles),
    hideEmptyTiles: typeof parsed.hideEmptyTiles === "boolean" ? parsed.hideEmptyTiles : false,
  }
}

/**
 * Serializes layout settings to a version-2 JSON string.
 */
export function serializeLayoutSettings(settings) {
  const source = settings && typeof settings === "object" ? settings : {}
  const layoutMode = normalizeLayoutMode(source.layoutMode) ?? "auto"
  return JSON.stringify({
    version: LAYOUT_SETTINGS_VERSION,
    layoutMode,
    maxTiles: clampMaxTiles(source.maxTiles),
    hideEmptyTiles: Boolean(source.hideEmptyTiles),
  })
}

/**
 * Reads layout settings from localStorage without mutating storage.
 */
export function readLayoutSettingsFromStorage(mediaFlags) {
  try {
    if (typeof localStorage === "undefined") {
      return parseLayoutSettings(null, mediaFlags)
    }
    const raw = localStorage.getItem(LAYOUT_SETTINGS_STORAGE_KEY)
    return parseLayoutSettings(raw, mediaFlags)
  } catch {
    return parseLayoutSettings(null, mediaFlags)
  }
}

/**
 * Writes normalized version-2 layout settings to localStorage.
 */
export function writeLayoutSettingsToStorage(settings) {
  try {
    if (typeof localStorage === "undefined") return
    localStorage.setItem(
      LAYOUT_SETTINGS_STORAGE_KEY,
      serializeLayoutSettings(settings),
    )
  } catch {
    // Ignore storage quota or private-browsing errors.
  }
}

/**
 * Resolves the 3-tier remote camera subscription cap by room size and egress profile.
 * - <= 12 (or invalid/<=0): standard 2, full 6
 * - 13..25: standard 2, full 4
 * - > 25: standard 1, full 2
 */
export function resolveRoomSizeTierCaps(participantCount, egressProfile) {
  const isStandard =
    String(egressProfile ?? "").trim().toLowerCase() === "standard"
  const count = Number(participantCount)

  if (!Number.isFinite(count) || count <= 12) {
    return isStandard ? 2 : 6
  }
  if (count <= LARGE_ROOM_THRESHOLD) {
    return isStandard ? 2 : 4
  }
  return isStandard ? 1 : 2
}

/**
 * Resolves the effective UI layout mode ("grid" | "pip" | "spotlight") from
 * user-selected layout mode and live room state.
 */
export function resolveEffectiveLayoutMode({
  layoutMode,
  totalItems,
  hasScreenShare,
  isGameActive,
} = {}) {
  if (isGameActive) return "spotlight"

  const normalized = normalizeLayoutMode(layoutMode) ?? "auto"
  if (normalized === "spotlight") return "pip"
  if (normalized === "sidebar") return "spotlight"
  if (normalized === "grid") return "grid"

  if (hasScreenShare) return "spotlight"
  if (totalItems === 2) return "pip"
  if (totalItems > LARGE_ROOM_THRESHOLD) return "spotlight"
  return "grid"
}

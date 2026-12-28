const hasControlChars = (value) => {
  for (let i = 0; i < value.length; i += 1) {
    const code = value.charCodeAt(i)
    if (code <= 0x1f || code === 0x7f) return true
  }
  return false
}

const CANDIDATE_FIELDS = [
  "serverUrl",
  "server_url",
  "liveKitServerUrl",
  "livekitServerUrl",
  "liveKitUrl",
  "livekit.url",
]

const readCandidate = (source, field) => {
  if (field === "livekit.url") return source?.livekit?.url
  return source?.[field]
}

/**
 * Resolves and validates the dynamic LiveKit server URL from a call session.
 * Fails closed: returns null when absent, malformed, or not a ws(s) URL.
 */
export const resolveInChatLiveKitUrl = (source) => {
  if (!source || typeof source !== "object") return null

  for (const field of CANDIDATE_FIELDS) {
    const candidate = readCandidate(source, field)
    if (typeof candidate !== "string") continue

    // Reject control characters before trimming/normalizing.
    if (hasControlChars(candidate)) return null

    const trimmed = candidate.trim()
    if (!trimmed) continue

    // Reject backslashes and protocol-relative paths before parsing.
    if (trimmed.includes("\\") || trimmed.startsWith("//")) return null

    try {
      const parsed = new URL(trimmed)
      if (
        (parsed.protocol === "wss:" || parsed.protocol === "ws:") &&
        parsed.hostname
      ) {
        return trimmed
      }
    } catch {
      /* fall through to fail closed */
    }

    // A non-empty primary candidate failed validation: never fall back to an alias.
    return null
  }

  return null
}

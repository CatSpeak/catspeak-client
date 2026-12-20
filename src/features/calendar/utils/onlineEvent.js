import { hasControlCharacter } from "../../../shared/utils/safeUrl.js"

/**
 * Validates and normalizes an online meeting URL, rejecting control characters,
 * backslashes, protocol-relative URLs, and non-HTTP(S) schemes before parsing.
 */
export const getSafeMeetingUrl = (value) => {
  if (typeof value !== "string") return null
  const trimmed = value.trim()
  if (!trimmed) return null

  if (
    hasControlCharacter(trimmed) ||
    trimmed.includes("\\") ||
    trimmed.startsWith("//") ||
    !/^https?:\/\//i.test(trimmed)
  ) {
    return null
  }

  try {
    const parsed = new URL(trimmed)
    return ["https:", "http:"].includes(parsed.protocol) && Boolean(parsed.hostname)
      ? parsed.href
      : null
  } catch {
    return null
  }
}

export const isValidMeetingUrl = (value) => Boolean(getSafeMeetingUrl(value))

const parseParticipantMetadata = (raw) => {
  if (!raw) return {}
  if (typeof raw === "object") return raw
  if (typeof raw !== "string") return {}
  try {
    const parsed = JSON.parse(raw)
    return parsed && typeof parsed === "object" ? parsed : {}
  } catch {
    return {}
  }
}

const pickNonEmptyString = (...candidates) => {
  for (const value of candidates) {
    if (typeof value === "string") {
      const trimmed = value.trim()
      if (trimmed) return trimmed
    }
  }
  return null
}

/**
 * Resolves a human-readable display name for the active screen-share presenter.
 */
export const resolvePresenterDisplayName = (presenter) => {
  if (!presenter || typeof presenter !== "object") return "Participant"
  const meta = parseParticipantMetadata(presenter.metadata)
  return (
    pickNonEmptyString(
      presenter.name,
      meta.fullName,
      meta.name,
      meta.username,
      presenter.identity,
    ) || "Participant"
  )
}

/**
 * Formats the screen-share takeover confirmation message by replacing EVERY
 * `{{name}}` placeholder (all 4 locales repeat `{{name}}` twice). Uses a
 * replacer callback so `$` sequences in display names are treated literally.
 */
export const formatScreenShareTakeoverMessage = (
  template,
  presenterDisplayName,
) => {
  const safeName = pickNonEmptyString(presenterDisplayName) || "Participant"

  if (typeof template === "string" && template.length > 0) {
    return template.replaceAll("{{name}}", () => safeName)
  }

  return `${safeName} đang chia sẻ màn hình. Bắt đầu chia sẻ màn hình mới sẽ dừng phần trình bày của ${safeName}.`
}

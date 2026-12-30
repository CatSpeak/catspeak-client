const DATE_LOCALES = {
  vi: "vi-VN",
  en: "en-US",
  ja: "ja-JP",
  zh: "zh-CN",
}

const formatSessionDateFallback = (rawDate, language) => {
  if (!rawDate) return ""
  const parsed = new Date(rawDate)
  if (!Number.isNaN(parsed.getTime())) {
    return parsed.toLocaleDateString(DATE_LOCALES[language] || "vi-VN", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
    })
  }
  return String(rawDate).split("T")[0]
}

/**
 * Resolves the session badge label for a class recording card.
 * Only recordings with `classSessionId == null` (and `sessionNumber == null`)
 * fall back to `unassignedSessionText`.
 */
export const resolveRecordingSessionLabel = (
  recording,
  {
    sessions = [],
    sessionBadgeTemplate = "Buổi {{number}}",
    unassignedSessionText = "Buổi học bổ sung / ngoài lịch",
    language = "vi",
  } = {},
) => {
  if (recording?.sessionNumber != null) {
    return sessionBadgeTemplate.replace(
      "{{number}}",
      String(recording.sessionNumber),
    )
  }

  if (recording?.classSessionId != null && recording.classSessionId !== "") {
    if (Array.isArray(sessions) && sessions.length > 0) {
      const matched = sessions.find((s) => {
        const sid = s?.id ?? s?.Id ?? s?.classSessionId ?? s?.sessionId
        return sid != null && String(sid) === String(recording.classSessionId)
      })
      if (matched?.sessionNumber != null) {
        return sessionBadgeTemplate.replace(
          "{{number}}",
          String(matched.sessionNumber),
        )
      }
    }

    if (recording?.sessionTitle && String(recording.sessionTitle).trim()) {
      return String(recording.sessionTitle).trim()
    }

    if (recording?.sessionDate) {
      const formatted = formatSessionDateFallback(
        recording.sessionDate,
        language,
      )
      if (formatted) return formatted
    }

    return sessionBadgeTemplate.replace(
      "{{number}}",
      `#${recording.classSessionId}`,
    )
  }

  return unassignedSessionText
}

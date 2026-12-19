import React from "react"

export const PENDING_DAILY_VOCAB_SAVE_KEY =
  "catspeak_pending_daily_vocab_save"

const isRecord = (value) =>
  value !== null && typeof value === "object" && !Array.isArray(value)

export const normalizeDailyVocab = (response) => {
  const raw = isRecord(response?.data) ? response.data : response
  const outer = isRecord(raw) ? raw : {}
  const nested = isRecord(outer.dailyVocabulary) ? outer.dailyVocabulary : {}
  const source = { ...outer, ...nested }

  const word = typeof source.word === "string" ? source.word : ""
  return {
    dailyVocabularyId:
      source.dailyVocabularyId ?? source.id ?? nested.id ?? null,
    queueItemId: source.queueItemId ?? source.reviewQueueItemId ?? null,
    word,
    reading: typeof source.reading === "string" ? source.reading : "",
    partOfSpeech:
      typeof source.partOfSpeech === "string" ? source.partOfSpeech : "",
    level: typeof source.level === "string" ? source.level : "",
    meaningVi: typeof source.meaningVi === "string" ? source.meaningVi : "",
    exampleSentence:
      typeof source.exampleSentence === "string" ? source.exampleSentence : "",
    exampleMeaningVi:
      typeof source.exampleMeaningVi === "string" ? source.exampleMeaningVi : "",
    audioUrl: typeof source.audioUrl === "string" ? source.audioUrl : "",
    mode: source.mode === "review" ? "review" : "new",
    hasWord: Boolean(word) && source.hasWord !== false,
    isSaved: source.isSaved === true || source.actionStatus === "Saved",
    alreadyReviewedToday: source.alreadyReviewedToday === true,
    isKnown: source.actionStatus === "Known",
  }
}

// Render the example sentence with the target word highlighted, using safe
// React fragments — never dangerouslySetInnerHTML.
export const renderHighlightedSentence = (sentence, word) => {
  if (!sentence) return null
  if (!word) return sentence

  const escaped = word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
  const parts = sentence.split(new RegExp(`(${escaped})`, "gi"))
  return parts.map((part, index) =>
    part.toLowerCase() === word.toLowerCase() ? (
      <span
        key={`highlight-${index}`}
        className="font-bold text-cath-red-700 dark:text-rose-400"
      >
        {part}
      </span>
    ) : (
      <React.Fragment key={`text-${index}`}>{part}</React.Fragment>
    ),
  )
}

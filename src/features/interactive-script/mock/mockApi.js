/**
 * Mock API cho Interactive Script Sổ tay từ vựng.
 * Dùng bởi mock-server khi chạy npm run dev:mock,
 * Tạm thời làm dữ liệu giả.
 */
import { MOCK_SCRIPTS_POOL } from "./mockScripts.js"

const LANG_CODE = {
  English: "en", 
  Vietnamese: "vi", 
  Chinese: "zh", 
  Japanese: "ja" 
}
const NO_SPACE_LANGUAGES = new Set(["Chinese", "Japanese"])

const scriptTitle = (s) =>
  [s.titlePart1, s.titlePart2]
    .filter(Boolean)
    .join(NO_SPACE_LANGUAGES.has(s.language) ? "" : " ")

const toScriptResponse = (s) => ({
  id: s.id,
  title: scriptTitle(s),
  content: s.contentSegments.map((seg) => seg.text).join(""),
  highlights: s.contentSegments.filter((seg) => seg.isHighlighted)
    .map((seg) => ({ phrase: seg.text })),
  isParagraphTranslationEnabled: s.allowTranslation,
  highlightPhrase: s.featuredQuote,
})

const toLookupResponse = (entry) => ({
  word: entry.word,
  partOfSpeech: entry.type,
  phonetic: entry.ipa,
  meaning: entry.meaning,
  exampleSentence: entry.examples?.[0] || "",
  relatedWords: entry.relatedWords || [],
  teacherNote: entry.instructorNote || "",
  audioUrl: null,
})

const normalize = (text = "") =>
  text.toLowerCase().replace(/[.,!?;:"'“”‘’()，。！？；：、]/g, "").trim()

function findDictionaryEntry(word, scriptId) {
  const target = normalize(word)
  const scripts = [
    ...MOCK_SCRIPTS_POOL.filter((s) => s.id === scriptId),
    ...MOCK_SCRIPTS_POOL.filter((s) => s.id !== scriptId),
  ]
  for (const s of scripts) {
    const entry = Object.values(s.dictionary || {}).find(
      (e) => normalize(e.word) === target,
    )
    if (entry) return entry
  }
  return null
}

// Sổ tay khởi tạo từ toàn bộ từ điển của các bài đọc (2 trang).
let vocabulary = MOCK_SCRIPTS_POOL.flatMap((s) =>
  Object.values(s.dictionary || {}).map((entry) => ({
    ...toLookupResponse(entry),
    sourceLanguage: s.language,
    targetLanguage: "Vietnamese",
    scriptId: s.id,
    scriptName: scriptTitle(s),
  })),
).map((item, i) => ({
  id: `vocab-${i + 1}`,
  ...item,
  createdAt: new Date(Date.now() - i * 3_600_000).toISOString(),
}))

export function getRandomScript({ languageCommunity, currentScriptId } = {}) {
  const sameLanguage = MOCK_SCRIPTS_POOL.filter((s) => s.language === languageCommunity)
  const pool = sameLanguage.length ? sameLanguage : MOCK_SCRIPTS_POOL
  const candidates = pool.length > 1 ? pool.filter((s) => s.id !== currentScriptId) : pool
  return toScriptResponse(candidates[Math.floor(Math.random() * candidates.length)])
}

export function getScriptTranslation({ id, targetLanguage } = {}) {
  const script = MOCK_SCRIPTS_POOL.find((s) => s.id === id)
  const targetCode = LANG_CODE[targetLanguage] || "vi"
  const translation = script?.fullTranslation?.[`${LANG_CODE[script.language]}-${targetCode}`]
  return {
    translatedText: translation?.body || "",
    translatedHighlight: targetCode === "vi" ? script?.featuredQuoteTranslation || "" : "",
  }
}

export function lookupWord({ word = "", scriptId } = {}) {
  const entry = findDictionaryEntry(word, scriptId)
  return entry ? toLookupResponse(entry) : { word }
}

export function getVocabularies() {
  return { items: vocabulary }
}

export function saveVocabulary(body = {}) {
  const item = {
    id: `vocab-${Date.now()}`,
    ...body,
    sourceLanguage: body.sourceLanguage ?? body.language,
    targetLanguage: "Vietnamese",
    createdAt: new Date().toISOString(),
  }
  vocabulary = [item, ...vocabulary]
  return item
}

export function deleteVocabulary(id) {
  vocabulary = vocabulary.filter((w) => w.id !== id)
  return { success: true }
}

export function acknowledge() {
  return { success: true }
}

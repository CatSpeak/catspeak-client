/**
 * Keyword matching, Unicode normalization, anti-spoiler detection, hint masking,
 * and classroom-safe suggestion banks for CatSketch (Đuổi Hình Bắt Chữ).
 */

export const MAX_KEYWORD_LENGTH = 40
export const MAX_CATEGORY_HINT_LENGTH = 36

const PUNCTUATION_PATTERN = /[\p{P}\p{S}]+/gu
const WHITESPACE_PATTERN = /\s+/g

export const normalizeKeyword = (text) =>
  String(text ?? "")
    .normalize("NFC")
    .replace(WHITESPACE_PATTERN, " ")
    .trim()
    .slice(0, MAX_KEYWORD_LENGTH)

export const normalizeCategoryHint = (text) =>
  String(text ?? "")
    .normalize("NFC")
    .replace(WHITESPACE_PATTERN, " ")
    .trim()
    .slice(0, MAX_CATEGORY_HINT_LENGTH)

export const stripVietnameseDiacritics = (text) =>
  String(text ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .normalize("NFC")

export const normalizeForComparison = (text) =>
  String(text ?? "")
    .normalize("NFC")
    .toLowerCase()
    .replace(PUNCTUATION_PATTERN, " ")
    .replace(WHITESPACE_PATTERN, " ")
    .trim()

export const levenshteinDistance = (rawA, rawB) => {
  const a = Array.from(String(rawA ?? "").slice(0, 64))
  const b = Array.from(String(rawB ?? "").slice(0, 64))
  if (a.length === 0) return b.length
  if (b.length === 0) return a.length

  let prevPrev = new Array(b.length + 1).fill(0)
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i)
  let curr = new Array(b.length + 1)

  for (let i = 1; i <= a.length; i += 1) {
    curr[0] = i
    for (let j = 1; j <= b.length; j += 1) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1
      let dist = Math.min(prev[j] + 1, curr[j - 1] + 1, prev[j - 1] + cost)
      if (
        i > 1 &&
        j > 1 &&
        a[i - 1] === b[j - 2] &&
        a[i - 2] === b[j - 1]
      ) {
        dist = Math.min(dist, prevPrev[j - 2] + 1)
      }
      curr[j] = dist
    }
    const tmp = prevPrev
    prevPrev = prev
    prev = curr
    curr = tmp
  }
  return prev[b.length]
}

/**
 * Evaluate a player's guess against the secret keyword.
 * Returns: "empty" | "exact" | "close" | "wrong".
 */
export const evaluateGuess = (secretWord, rawGuess) => {
  const target = normalizeForComparison(secretWord)
  const guess = normalizeForComparison(rawGuess)
  if (!guess) return "empty"
  if (!target) return "wrong"
  if (guess === target) return "exact"

  const strippedTarget = stripVietnameseDiacritics(target)
  const strippedGuess = stripVietnameseDiacritics(guess)
  if (strippedGuess && strippedGuess === strippedTarget) {
    return "close"
  }

  const targetLen = Array.from(target).length
  if (targetLen >= 3 && levenshteinDistance(guess, target) === 1) {
    return "close"
  }
  return "wrong"
}

/**
 * Anti-spoiler guard: returns true if a chat message contains the secret keyword.
 */
export const containsSecretKeyword = (secretWord, rawMessage) => {
  const target = normalizeForComparison(secretWord)
  const message = normalizeForComparison(rawMessage)
  if (!target || !message) return false
  if (message.includes(target)) return true

  const strippedTarget = stripVietnameseDiacritics(target)
  const strippedMessage = stripVietnameseDiacritics(message)
  if (strippedTarget.length >= 2 && strippedMessage.includes(strippedTarget)) {
    return true
  }
  return false
}

/**
 * Build masked hint string (e.g., "con mèo" -> "_ _ _   _ _ _").
 */
export const buildKeywordMask = (secretWord, revealedIndices = []) => {
  const normalized = normalizeKeyword(secretWord)
  const revealed = new Set(revealedIndices ?? [])
  const chars = Array.from(normalized)
  const wordLengths = normalized
    ? normalized.split(" ").map((word) => Array.from(word).length)
    : []

  const parts = []
  let charCount = 0
  chars.forEach((ch, idx) => {
    if (ch === " ") {
      parts.push("   ")
      return
    }
    charCount += 1
    parts.push(revealed.has(idx) ? ch : "_")
  })

  return {
    mask: parts.join(" ").replace(/ {4,}/g, "   ").trim(),
    charCount,
    wordLengths,
  }
}

/**
 * Pick one unrevealed non-space index, revealing at most 45% of letters.
 */
export const pickHintIndexToReveal = (secretWord, revealedIndices = []) => {
  const chars = Array.from(normalizeKeyword(secretWord))
  const letterIndices = []
  chars.forEach((ch, idx) => {
    if (ch !== " ") letterIndices.push(idx)
  })
  if (letterIndices.length < 3) return null

  const maxHints = Math.max(1, Math.floor(letterIndices.length * 0.45))
  const revealedSet = new Set(revealedIndices ?? [])
  if (revealedSet.size >= maxHints) return null

  const candidates = letterIndices.filter((idx) => !revealedSet.has(idx))
  if (candidates.length === 0) return null
  return candidates[Math.floor(Math.random() * candidates.length)]
}

export const SUGGESTED_KEYWORDS_BY_LANG = {
  vi: [
    "con mèo",
    "bánh mì",
    "xe đạp",
    "cầu vồng",
    "cây thông",
    "ngôi nhà",
    "bầu trời",
    "mặt trời",
    "đồng hồ",
    "ly trà sữa",
    "con rùa",
    "quả táo",
    "chiếc ô",
    "máy bay",
    "chú cá",
    "quyển sách",
    "điện thoại",
    "kem ốc quế",
    "hoa hướng dương",
    "con bướm",
    "cái đèn",
    "đàn ghi ta",
    "túi xách",
    "người tuyết",
  ],
  en: [
    "cat",
    "rainbow",
    "bicycle",
    "pineapple",
    "snowman",
    "airplane",
    "umbrella",
    "cupcake",
    "guitar",
    "lighthouse",
    "butterfly",
    "camera",
    "headphones",
    "hamburger",
    "rocket",
    "glasses",
    "cactus",
    "dolphin",
    "bookshelf",
    "crown",
    "balloon",
    "candle",
    "coffee mug",
    "treehouse",
  ],
  zh: [
    "小猫",
    "彩虹",
    "自行车",
    "雨伞",
    "苹果",
    "太阳",
    "飞机",
    "蛋糕",
    "书本",
    "蝴蝶",
    "房子",
    "冰淇淋",
    "手机",
    "咖啡",
    "鱼",
    "眼镜",
    "气球",
    "吉他",
    "雪人",
    "星星",
    "花朵",
    "火箭",
    "乌龟",
    "月亮",
  ],
  ja: [
    "ねこ",
    "にじ",
    "じてんしゃ",
    "かさ",
    "りんご",
    "たいよう",
    "ひこうき",
    "ケーキ",
    "ほん",
    "ちょうちょ",
    "いえ",
    "アイスクリーム",
    "スマホ",
    "コーヒー",
    "さかな",
    "めがね",
    "ふうせん",
    "ギター",
    "ゆきだるま",
    "ほし",
    "はな",
    "ロケット",
    "かめ",
    "つき",
  ],
}

export const pickRandomSuggestions = (lang = "vi", count = 3) => {
  const key = SUGGESTED_KEYWORDS_BY_LANG[lang] ? lang : "en"
  const pool = [...SUGGESTED_KEYWORDS_BY_LANG[key]]
  const result = []
  while (result.length < count && pool.length > 0) {
    const idx = Math.floor(Math.random() * pool.length)
    result.push(pool.splice(idx, 1)[0])
  }
  return result
}

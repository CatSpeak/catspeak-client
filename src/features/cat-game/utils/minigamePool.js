import { LEVELS } from "../constants/catGame"
import { CHAIN_WORDS } from "../constants/chainWords"

/**
 * Kho từ dùng chung cho minigame (prototype: mgPool, chDict, toHira, jaBase trong 217-kho-tu-va-dau-trang.js
 * và 069-noi-tu.js). Từ của giáo trình tới cấp `upTo`, thêm từ điển nối từ khi từ A2 trở lên.
 * Mỗi từ: { w, r, m, lv, k } với `k` là cách đọc hiragana của từ tiếng Nhật (rỗng nếu không có).
 */
const SMALL_KANA = "ぁぃぅぇぉっゃゅょゎ"
const BIG_KANA = "あいうえおつやゆよわ"

export const isKana = (s) => /^[\u3041-\u3096\u30a1-\u30faー]+$/.test(s)
export const toHira = (s) => String(s).replace(/[ァ-ヶ]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0x60))

/** Chữ kana "gốc" để so đầu, cuối khi nối từ: bỏ dấu ゛゜ và đổi kana nhỏ thành kana lớn. */
export const jaBase = (c) => {
  let x = toHira(c)
  const i = SMALL_KANA.indexOf(x)
  if (i >= 0) x = BIG_KANA[i]
  return x
    .normalize("NFD")
    .replace(/[\u3099\u309a]/g, "")
    .normalize("NFC")
}

/** Pinyin bỏ dấu, chỉ giữ chữ cái: "Zhōngguó" → "zhongguo". */
export const pinyinKey = (s) =>
  String(s)
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z]/g, "")

const cache = new Map()

/** Từ điển nối từ đã đọc: [{ w, r, m }], mỗi từ một lần. */
export const chainDict = (lang) => {
  const key = `chain:${lang}`
  if (cache.has(key)) return cache.get(key)
  const seen = new Set()
  const out = CHAIN_WORDS[lang]
    .split(";")
    .map((x) => {
      const p = x.split("|")
      return lang === "zh" ? { w: p[0], r: p[1], m: p[2] } : { w: p[0], r: "", m: p[1] }
    })
    .filter((x) => {
      const k = lang === "en" ? x.w.toLowerCase() : lang === "ja" ? toHira(x.w) : x.w
      if (seen.has(k)) return false
      seen.add(k)
      return true
    })
  cache.set(key, out)
  return out
}

const readingOf = (x) => toHira(x.r ? x.r.split(" / ")[0] : isKana(x.w) ? x.w : "")

/** Từ giáo trình tới cấp `upTo` (mặc định mọi cấp), mỗi từ một lần, rồi từ điển nối từ. */
export const wordPool = (lang, unitsOf, upTo) => {
  const key = `${lang}:${upTo || ""}`
  if (cache.has(key)) return cache.get(key)
  const last = upTo ? LEVELS.indexOf(upTo) : LEVELS.length - 1
  const map = new Map()
  const add = (w, r, m, lv) => {
    if (w && !map.has(w)) map.set(w, { w, r: r || "", m: m || "", lv })
  }
  LEVELS.slice(0, last + 1).forEach((lv) => unitsOf(lv).forEach((u) => u.words.forEach((x) => add(x.w, x.r, x.m, lv))))
  if (last >= 1) chainDict(lang).forEach((x) => add(x.w, x.r, x.m, LEVELS[0]))
  const out = [...map.values()].map((x) => (lang === "ja" ? { ...x, k: readingOf(x) } : { ...x, k: "" }))
  cache.set(key, out)
  return out
}

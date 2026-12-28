import { pinyinKey, toHira, wordPool } from "./minigamePool"

/**
 * Minigame 4: chuyền bom (prototype: bpDict0, bpStart, bpTick, bpSend trong 221-bomb.js). Đến lượt ai thì người đó
 * gõ một từ chứa cụm chữ trên bom trước khi bom nổ; nổ trong tay thì mất 1 mạng. Còn một người thì người đó thắng.
 * Kho từ: toàn bộ giáo trình và từ điển nối từ. Không port: kho từ mở rộng `mg/bp_*.json` (không có trong prototype).
 */
export const BOMB_GAME = Object.freeze({
  maxPlayers: 6,
  fuseMin: 9000,
  fuseMax: 18000,
  minLeftAfterWord: 2500,
  botSkill: 0.82,
  botWaitMin: 1300,
  botWaitMax: 3900,
  colors: ["#e3222f", "#1e63d6", "#2e9d4b", "#d99a00", "#8e44ad", "#e8590c"],
})

const SMALL = /[ーっゃゅょぁぃぅぇぉ]/

/** Từ điển của game và các cụm chữ đủ phổ biến để ra đề (en: cụm 2–3 chữ cái có trong ≥ 5 từ). */
export const bombDict = (lang, unitsOf) => {
  const pool = wordPool(lang, unitsOf)
  const d =
    lang === "en"
      ? pool.filter((x) => /^[a-z]{3,}$/.test(x.w)).map((x) => ({ ...x, s: x.w }))
      : lang === "zh"
        ? pool.filter((x) => /^[\u4e00-\u9fff]{2,}$/.test(x.w)).map((x) => ({ ...x, s: x.w, py: pinyinKey(x.r) }))
        : pool.filter((x) => x.k).map((x) => ({ ...x, s: x.k }))
  const count = {}
  d.forEach((e) => {
    const subs = new Set()
    if (lang === "en") {
      for (let n = 2; n <= 3; n++) for (let i = 0; i + n <= e.s.length; i++) subs.add(e.s.slice(i, i + n))
    } else [...e.s].filter((c) => !SMALL.test(c)).forEach((c) => subs.add(c))
    subs.forEach((x) => (count[x] = (count[x] || 0) + 1))
  })
  const min = lang === "zh" ? 3 : 5
  return { d, fragments: Object.keys(count).filter((x) => count[x] >= min) }
}

/** Tra từ người chơi gõ. Tiếng Trung nhận chữ Hán hoặc pinyin, tiếng Nhật nhận hiragana, katakana hoặc chữ gốc. */
export const findBombWord = (lang, dict, typed, frag) => {
  const t = typed.trim()
  if (lang === "en") return dict.find((x) => x.s === t.toLowerCase()) || null
  if (lang === "zh") {
    const k = pinyinKey(t)
    return dict.find((x) => x.w === t) || dict.find((x) => x.py && x.py === k && x.w.includes(frag)) || null
  }
  const h = toHira(t)
  return dict.find((x) => x.k === h && x.s.includes(frag)) || dict.find((x) => x.w === t) || null
}

export const bombFuse = (rand = Math.random) => BOMB_GAME.fuseMin + rand() * (BOMB_GAME.fuseMax - BOMB_GAME.fuseMin)

/** XP của bạn: thắng 30, không thắng 10, cộng 2 mỗi từ đã gõ đúng. */
export const bombXp = (won, words) => (won ? 30 : 10) + words * 2

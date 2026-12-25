import { shuffle } from "./random"
import { chainDict, jaBase, pinyinKey, toHira } from "./minigamePool"

/**
 * Minigame 3: nối từ với mèo máy (prototype: chainStart, chPlay, chCat, chEnd trong 069-noi-tu.js).
 * Tiếng Anh: chữ cái cuối → chữ cái đầu. Tiếng Nhật: shiritori, từ kết thúc bằng ん là thua lượt.
 * Tiếng Trung: chữ cuối → chữ đầu. Mỗi lượt 15 giây, 3 mạng, nối đủ 15 từ là thắng.
 */
export const CHAIN_GAME = Object.freeze({ seconds: 15, lives: 3, goal: 15, hintCost: 5, botSkill: 0.6 })

export const chainKey = (lang, w) =>
  lang === "en" ? String(w).toLowerCase().trim() : lang === "ja" ? toHira(String(w).trim()) : String(w).trim()
export const chainHead = (lang, w) => (lang === "ja" ? jaBase([...w][0]) : [...chainKey(lang, w)][0])
export const chainTail = (lang, w) => {
  if (lang === "ja") {
    const a = [...toHira(w)].filter((c) => c !== "ー")
    return jaBase(a[a.length - 1])
  }
  return [...chainKey(lang, w)].pop()
}
export const chainDead = (lang, w) => lang === "ja" && [...toHira(w)].filter((c) => c !== "ー").pop() === "ん"

/** Số từ còn nối tiếp được sau `w` (để mèo máy chọn từ "mở" đường). */
const followers = (lang, dict, used, w) =>
  dict.filter(
    (y) => chainHead(lang, y.w) === chainTail(lang, w) && !used.has(chainKey(lang, y.w)) && !chainDead(lang, y.w),
  ).length

/** Từ mở đầu: không chết, có ít nhất 3 từ nối tiếp. */
export const chainStartWord = (lang, rand = Math.random) => {
  const dict = chainDict(lang)
  const ok = dict.filter((x) => !chainDead(lang, x.w) && followers(lang, dict, new Set(), x.w) >= 3)
  return ok[Math.floor(rand() * ok.length)]
}

/** Tra từ người chơi gõ: đúng chữ, hoặc (tiếng Trung) đúng pinyin của một từ nối được. */
export const findChainWord = (lang, typed, need) => {
  const dict = chainDict(lang)
  const k = chainKey(lang, typed)
  const exact = dict.find((x) => chainKey(lang, x.w) === k)
  if (exact || lang !== "zh") return exact || null
  const py = pinyinKey(typed)
  return (py && dict.find((x) => pinyinKey(x.r) === py && chainHead(lang, x.w) === need)) || null
}

/** Các từ hợp lệ cho lượt kế tiếp (đúng chữ đầu, chưa dùng). */
export const chainOptions = (lang, used, need) =>
  chainDict(lang).filter((x) => chainHead(lang, x.w) === need && !used.has(chainKey(lang, x.w)))

/** Mèo máy chọn từ: 60% chọn từ mở nhiều đường nhất, còn lại chọn ngẫu nhiên. Không còn từ thì trả null. */
export const botWord = (lang, used, need, rand = Math.random) => {
  const dict = chainDict(lang)
  const cand = chainOptions(lang, used, need).filter((x) => !chainDead(lang, x.w))
  if (!cand.length) return null
  const live = cand.filter((x) => followers(lang, dict, used, x.w) > 0)
  const pool = live.length ? live : cand
  if (rand() < CHAIN_GAME.botSkill)
    return [...pool].sort((a, b) => followers(lang, dict, used, b.w) - followers(lang, dict, used, a.w))[0]
  return shuffle(pool, rand)[0]
}

/** Điểm một từ: 10, thêm tối đa 10 theo tốc độ, thêm 3 cho mỗi từ trong chuỗi đúng liên tiếp. */
export const chainPoints = (seconds, combo) =>
  10 + Math.max(0, Math.round(10 * (1 - seconds / CHAIN_GAME.seconds))) + (combo - 1) * 3

export const chainXp = (links, win) => links * 3 + (win ? 15 : 0)

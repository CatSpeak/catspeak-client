import { LEVELS } from "../constants/catGame"
import { shuffle } from "./random"
import { wordPool } from "./minigamePool"

/**
 * Minigame 2: nghe từ rồi ghép chữ (prototype: beeWords, beeRound, beeCheck trong 219-spelling-bee.js).
 * 10 từ, 3 mạng. Đúng được max(2, 10 − 3 × số gợi ý) + chuỗi đúng (tối đa 5). XP cuối ván: điểm / 2 + 5.
 */
export const SPELL_GAME = Object.freeze({
  words: 10,
  lives: 3,
  extra: 3,
  base: 10,
  hintCost: 3,
  minPts: 2,
  streakCap: 5,
})

/** Từ ra đề theo cấp đang học (dưới A2 thì lấy tới A2): mỗi từ có `key` là các chữ cần ghép. */
export const spellWords = (lang, unitsOf, level) => {
  const upTo = LEVELS.indexOf(level) < 1 ? LEVELS[1] : level
  const pool = wordPool(lang, unitsOf, upTo)
  if (lang === "en") return pool.filter((x) => /^[a-z]{3,10}$/.test(x.w)).map((x) => ({ ...x, key: [...x.w] }))
  if (lang === "zh") return pool.filter((x) => /^[\u4e00-\u9fff]{2,4}$/.test(x.w)).map((x) => ({ ...x, key: [...x.w] }))
  return pool.filter((x) => /^[\u3041-\u3096ー]{2,6}$/.test(x.k)).map((x) => ({ ...x, key: [...x.k] }))
}

/** Khay chữ của một từ: các chữ của từ và 3 chữ nhiễu, đã xáo. Mỗi ô: { c, i }. */
export const spellTray = (lang, word, words, rand = Math.random) => {
  const others =
    lang === "en"
      ? [..."abcdefghijklmnopqrstuvwxyz"].filter((c) => !word.key.includes(c))
      : [...new Set(words.flatMap((x) => x.key))].filter((c) => !word.key.includes(c))
  return shuffle([...word.key, ...shuffle(others, rand).slice(0, SPELL_GAME.extra)], rand).map((c, i) => ({ c, i }))
}

export const spellPoints = (hints, streak) =>
  Math.max(SPELL_GAME.minPts, SPELL_GAME.base - hints * SPELL_GAME.hintCost) + Math.min(streak, SPELL_GAME.streakCap)

export const spellXp = (score) => Math.round(score / 2) + 5

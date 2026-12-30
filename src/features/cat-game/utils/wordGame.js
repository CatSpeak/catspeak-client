import { LEVELS } from "../constants/catGame"
import { ZH_IDIOMS } from "../constants/zhIdioms"
import { shuffle } from "./random"

/**
 * Minigame đoán từ (prototype: 218-wordle.js): đoán một từ trong 6 lượt, mỗi ô báo đúng chỗ, có nhưng sai chỗ, hoặc không có.
 * Tiếng Anh: từ 5 chữ cái trong bảng từ. Tiếng Nhật: cách đọc hiragana 3–5 chữ. Tiếng Trung: thành ngữ 4 chữ.
 */
export const WORD_GAME = Object.freeze({ tries: 6, tray: 16, hintCost: 5, loseXp: 3, winXp: 10, perSpareTry: 5 })

const HIRAGANA = /^[\u3041-\u3096]{3,5}$/

/** Từ có thể ra đề, mỗi từ một lần: { w, r, m, key } với `key` là các ô cần đoán. */
export const wordCandidates = (lang, unitsOf) => {
  if (lang === "zh") return ZH_IDIOMS.map(([w, r, m]) => ({ w, r, m, key: [...w], py: r.split(" ") }))
  const seen = new Set()
  const out = []
  LEVELS.forEach((level) =>
    unitsOf(level).forEach((unit) =>
      unit.words.forEach((x) => {
        const target = lang === "en" ? x.w.toLowerCase() : x.r
        const ok = lang === "en" ? /^[a-z]{5}$/.test(target || "") : HIRAGANA.test(target || "")
        if (!ok || seen.has(target)) return
        seen.add(target)
        out.push({ w: x.w, r: lang === "en" ? "" : x.r, m: x.m, key: [...target] })
      }),
    ),
  )
  return out
}

/** Chấm một lượt (wdScore): "hit" đúng chỗ, "near" có trong từ nhưng sai chỗ, "miss" không có; tính cả chữ lặp. */
export const scoreGuess = (guess, answer) => {
  const out = guess.map(() => "miss")
  const left = {}
  answer.forEach((c, i) => {
    if (guess[i] === c) out[i] = "hit"
    else left[c] = (left[c] || 0) + 1
  })
  guess.forEach((c, i) => {
    if (out[i] !== "hit" && left[c]) {
      out[i] = "near"
      left[c] -= 1
    }
  })
  return out
}

/** Khay chữ cho zh, ja (không gõ phím được): các chữ của đáp án trộn với chữ của từ khác, đủ 16 ô. */
export const letterTray = (answer, candidates, rand = Math.random) => {
  const own = [...new Set(answer.key)]
  const others = shuffle(
    [...new Set(candidates.filter((x) => x !== answer).flatMap((x) => x.key))].filter((c) => !own.includes(c)),
    rand,
  )
  return shuffle([...own, ...others.slice(0, WORD_GAME.tray - own.length)], rand)
}

/** XP của ván: thắng được 10 + 5 mỗi lượt còn dư (trừ 5 nếu xem gợi ý, tối thiểu 10); thua được 3. */
export const wordGameXp = (win, rows, hint) =>
  win
    ? Math.max(
        WORD_GAME.winXp,
        WORD_GAME.winXp + (WORD_GAME.tries - rows) * WORD_GAME.perSpareTry - (hint ? WORD_GAME.hintCost : 0),
      )
    : WORD_GAME.loseXp

const RANK = { hit: 3, near: 2, miss: 1 }

/** Trạng thái tốt nhất của từng phím sau các lượt đã đoán, để tô bàn phím. */
export const keyStates = (rows) => {
  const keys = {}
  rows.forEach(({ guess, score }) =>
    guess.forEach((c, i) => {
      if ((RANK[score[i]] || 0) > (RANK[keys[c]] || 0)) keys[c] = score[i]
    }),
  )
  return keys
}

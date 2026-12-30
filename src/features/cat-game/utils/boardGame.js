import { LEVELS } from "../constants/catGame"
import { shuffle } from "./random"

/**
 * Minigame 5: bảng ô câu hỏi chia đội (prototype: bzStart, bzPick, bzAns trong 220-baamboozle.js).
 * Các đội lần lượt chọn một ô: ô câu hỏi trả lời đúng trong 20 giây thì được điểm của ô; khoảng ¼ số ô là
 * ô bất ngờ (mất hết điểm, đổi điểm, cướp, quà, nhân đôi, trừ điểm). Câu hỏi lấy từ giáo trình tới cấp đang học.
 */
export const BOARD_GAME = Object.freeze({
  sizes: [12, 16, 20],
  teams: [2, 3, 4],
  seconds: 20,
  points: [5, 10, 10, 15, 15, 20, 25],
  gift: 15,
  steal: 15,
  minus: 10,
  xp: 20,
  colors: ["#e3222f", "#1e63d6", "#2e9d4b", "#d99a00"],
})

export const POWERS = ["bomb", "swap", "steal", "gift", "x2", "minus"]
const TYPES = new Set(["mc", "fill", "tf", "ls", "rd"])

/** Câu chọn đáp án của giáo trình, tới cấp đang học (ít nhất tới A2). */
export const boardQuestions = (lang, unitsOf, lessonsOf, level) => {
  const last = Math.max(LEVELS.indexOf(level), 1)
  return LEVELS.slice(0, last + 1).flatMap((lv) =>
    unitsOf(lv).flatMap((_, u) =>
      lessonsOf(lv, u).flatMap((l) => l.questions.filter((q) => TYPES.has(q.t) && (q.t === "tf" || q.o?.length))),
    ),
  )
}

/** Dựng bảng `size` ô: ¼ là ô bất ngờ, còn lại là câu hỏi kèm điểm. Mỗi ô: { n, q?, pts?, power?, open }. */
export const buildBoard = (questions, size, rand = Math.random) => {
  const powers = Math.round(size / 4)
  const pw = [...shuffle(POWERS, rand), ...shuffle(POWERS, rand)].slice(0, powers)
  const qs = shuffle(questions, rand).slice(0, size - powers)
  const tiles = [
    ...qs.map((q) => ({
      q,
      order:
        q.t === "tf"
          ? null
          : shuffle(
              q.o.map((_, i) => i),
              rand,
            ),
      pts: BOARD_GAME.points[Math.floor(rand() * BOARD_GAME.points.length)],
    })),
    ...pw.map((power) => ({ power })),
  ]
  return shuffle(tiles, rand).map((x, i) => ({ ...x, n: i + 1, open: false }))
}

/** Áp ô bất ngờ cho đội `cur`; "đội dẫn đầu" là đội khác có điểm cao nhất. Trả về điểm mới của các đội. */
export const applyPower = (scores, cur, power) => {
  const next = [...scores]
  const others = next.map((s, i) => [s, i]).filter(([, i]) => i !== cur)
  const lead = others.reduce((a, b) => (b[0] > a[0] ? b : a), others[0])[1]
  if (power === "bomb") next[cur] = 0
  else if (power === "swap") [next[cur], next[lead]] = [next[lead], next[cur]]
  else if (power === "steal") {
    const take = Math.min(BOARD_GAME.steal, next[lead])
    next[lead] -= take
    next[cur] += take
  } else if (power === "gift") next[cur] += BOARD_GAME.gift
  else if (power === "x2") next[cur] = next[cur] ? next[cur] * 2 : 5
  else if (power === "minus") next[cur] = Math.max(0, next[cur] - BOARD_GAME.minus)
  return next
}

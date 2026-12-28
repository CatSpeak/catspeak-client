/**
 * Chuẩn bị và chấm từng câu hỏi bài học. Port từ prototype `053-phien-lam-bai-va-cham.js`
 * (mkItem, grade). Chỉ tính trong phiên làm bài, không lưu đi đâu.
 */
import { shuffle } from "./random"
import { matchesAny, norm, similarity } from "./text"

/** Ngưỡng đạt của câu nói lại (spSim >= .7 trong prototype). */
export const SPEAK_PASS = 0.7

/**
 * Thứ tự hiển thị của đáp án, thẻ từ và cột phải, xáo một lần khi bắt đầu phiên.
 * Câu xếp từ của server (utils/serverExercise.js) có sẵn `words` và `tokenIds`, xáo cùng nhau.
 */
export const prepareItem = (q, rand = Math.random) => {
  const item = {
    q,
    order: q.o
      ? shuffle(
          q.o.map((_, i) => i),
          rand,
        )
      : null,
    tokens: null,
    right:
      q.t === "match"
        ? shuffle(
            q.p.map((_, i) => i),
            rand,
          )
        : null,
  }
  if (q.t !== "order") return item
  if (!q.words) return { ...item, tokens: shuffle([...q.a.split(" "), ...(q.x || [])], rand) }
  const idx = shuffle(
    q.words.map((_, i) => i),
    rand,
  )
  return { ...item, tokens: idx.map((i) => q.words[i]), tokenIds: idx.map((i) => q.tokenIds[i]) }
}

/** Câu trả lời đã đủ để bấm Kiểm tra chưa. */
export const isAnswerReady = (item, answer) => {
  const { q } = item
  switch (q.t) {
    case "match":
      return Object.keys(answer.pairs || {}).length === q.p.length
    case "order":
      return (answer.picked || []).length > 0
    case "tr":
    case "lt":
    case "sr":
      return Boolean(String(answer.text || "").trim())
    case "stroke":
      return answer.mistakes !== undefined
    default:
      return answer.sel !== undefined && answer.sel !== null
  }
}

/**
 * Chấm một câu. Trả về { ok, answer, score? }: `answer` là đáp án đúng để hiện cho người học.
 * Với đáp án lựa chọn, `answer.sel` là chỉ số trong `q.o` (không phải vị trí đã xáo).
 */
export const gradeItem = (item, answer, lang) => {
  const { q } = item
  switch (q.t) {
    case "mc":
    case "fill":
    case "ls":
    case "rd":
      return { ok: answer.sel === q.a, answer: q.o[q.a] }
    case "tf":
      return { ok: answer.sel === q.a, answer: q.a }
    case "match":
      return {
        ok: q.p.every((_, i) => answer.pairs?.[i] === i),
        answer: q.p.map((p) => `${p[0]} = ${p[1]}`).join(" · "),
      }
    case "order":
      return { ok: norm((answer.picked || []).map((k) => item.tokens[k]).join(" ")) === norm(q.a), answer: q.a }
    case "lt":
      return { ok: matchesAny(answer.text, q.acc || [q.say], lang), answer: q.say }
    case "tr":
      return { ok: matchesAny(answer.text, q.acc, lang), answer: q.acc[0] }
    case "sr": {
      const score = similarity(answer.text, q.say, lang)
      return { ok: score >= SPEAK_PASS, answer: q.say, score }
    }
    default:
      return { ok: false, answer: "" }
  }
}

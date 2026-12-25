import { ESCAPE_PUZZLES, ESCAPE_ROOMS } from "../constants/escapeRooms"
import { shuffle } from "./random"

/**
 * Luật của Minigame 7 (prototype: esStart, esAns, esTok, esHint, esTry, esEnd trong 093-thoat-phong.js).
 * Mỗi ổ khóa có một màu và giấu một chữ số. Mã cửa là 4 chữ số xếp theo thứ tự màu đỏ, xanh dương, xanh lá, vàng.
 */
export const ESCAPE_GAME = Object.freeze({
  penalty: 30,
  hints: 2,
  // Đỏ, xanh dương, xanh lá, vàng; `ink`: màu chữ đủ tương phản trên nền màu đó.
  colors: [
    { bg: "#e03131", ink: "#ffffff" },
    { bg: "#1c7ed6", ink: "#ffffff" },
    { bg: "#2f9e44", ink: "#ffffff" },
    { bg: "#f5b700", ink: "#2a1a14" },
  ],
})

export const escapeRoom = (id) => ESCAPE_ROOMS.find((r) => r.id === id)

/** Câu xếp đã đủ mảnh: tiếng Anh và các câu `sp` nối bằng dấu cách. */
export const joinOrder = (lang, q, words = q.w) => words.join(lang === "en" || q.sp ? " " : "") + q.end

/** Câu trả lời đầy đủ để ôn lại sau ván. */
export const escapeAnswer = (lang, q) => {
  if (q.t === "order") return joinOrder(lang, q)
  if (q.t === "cloze") return q.s.replace("___", q.o[q.a])
  if (q.t === "listen") return q.say
  return `${q.q} → ${q.o[q.a]}`
}

const newLock = (q, col, rand) => {
  let tok =
    q.t === "order"
      ? shuffle(
          q.w.map((w, j) => ({ w, j })),
          rand,
        )
      : null
  // Không để các mảnh bị xáo trùng đúng thứ tự.
  if (tok && tok.every((x, j) => x.j === j)) tok = [...tok.slice(1), tok[0]]
  return {
    q,
    col,
    d: Math.floor(rand() * 10),
    open: false,
    opts: q.o
      ? shuffle(
          q.o.map((text, j) => ({ text, ok: j === q.a })),
          rand,
        )
      : null,
    hid: [],
    tok,
    built: [],
  }
}

export const newEscape = (lang, roomId, id, rand = Math.random) => {
  const room = escapeRoom(roomId)
  const cols = shuffle([0, 1, 2, 3], rand)
  return {
    id,
    room,
    locks: ESCAPE_PUZZLES[lang][roomId].map((q, i) => newLock(q, cols[i], rand)),
    step: "intro",
    cur: null,
    door: false,
    bad: 0,
    hints: ESCAPE_GAME.hints,
    end: 0,
    code: "",
    msg: "",
    fb: null,
  }
}

const withLock = (game, i, patch) => ({
  ...game,
  locks: game.locks.map((l, j) => (j === i ? { ...l, ...patch } : l)),
})

const penalize = (game) => ({ ...game, bad: game.bad + 1, end: game.end - ESCAPE_GAME.penalty * 1000 })

/** Chọn một đáp án của ổ khóa đang mở. */
export const answerLock = (game, k) => {
  const l = game.locks[game.cur]
  if (!l || l.open || l.hid.includes(k)) return game
  if (l.opts[k].ok) return { ...withLock(game, game.cur, { open: true }), fb: "ok" }
  return { ...penalize(withLock(game, game.cur, { hid: [...l.hid, k] })), fb: "bad" }
}

/** Đặt một mảnh vào câu đang xếp. Đủ mảnh mà sai thứ tự thì bị phạt; trang tự xếp lại sau một nhịp. */
export const placeToken = (game, k) => {
  const l = game.locks[game.cur]
  if (!l || l.open || l.built.includes(k)) return game
  const built = [...l.built, k]
  if (built.length < l.tok.length) return { ...withLock(game, game.cur, { built }), fb: null }
  if (built.every((x, j) => l.tok[x].j === j)) return { ...withLock(game, game.cur, { built, open: true }), fb: "ok" }
  return { ...penalize(withLock(game, game.cur, { built })), fb: "bad" }
}

/** Gợi ý: bỏ một đáp án sai, hoặc đặt sẵn mảnh đúng kế tiếp (xếp lại nếu đang sai). */
export const hintLock = (game, rand = Math.random) => {
  const l = game.locks[game.cur]
  if (!l || l.open || game.hints <= 0) return game
  const next = { ...game, hints: game.hints - 1, fb: null }
  if (l.opts) {
    const wrong = l.opts.map((o, i) => i).filter((i) => !l.opts[i].ok && !l.hid.includes(i))
    if (!wrong.length) return game
    return withLock(next, game.cur, { hid: [...l.hid, wrong[Math.floor(rand() * wrong.length)]] })
  }
  const base = l.built.some((x, j) => l.tok[x].j !== j) ? [] : l.built
  const built = [...base, l.tok.findIndex((x) => x.j === base.length)]
  const open = built.length === l.tok.length
  return { ...withLock(next, game.cur, { built, open }), fb: open ? "ok" : null }
}

/** Mã đúng của cửa: chữ số của từng màu, theo thứ tự màu. */
export const escapeCode = (game) => [0, 1, 2, 3].map((c) => game.locks.find((l) => l.col === c).d).join("")

export const leftOf = (game, now) => Math.max(0, Math.round((game.end - now) / 1000))

export const finishEscape = (game, win, now) => ({
  ...game,
  step: "end",
  win,
  cur: null,
  door: false,
  left: leftOf(game, now),
})

/**
 * Một phím của bàn phím cửa: chữ số, "del" hoặc "ok". `msg` là tên khóa i18n của lời nhắn
 * (needFour, wrongOrder, stillLocked).
 */
export const pressKey = (game, k, now) => {
  if (game.step !== "play") return game
  if (k === "del") return { ...game, code: game.code.slice(0, -1), msg: "" }
  if (k !== "ok") return game.code.length < 4 ? { ...game, code: game.code + k, msg: "" } : game
  if (game.code.length < 4) return { ...game, msg: "needFour" }
  if (game.code === escapeCode(game)) return finishEscape(game, true, now)
  return {
    ...penalize(game),
    code: "",
    msg: game.locks.every((l) => l.open) ? "wrongOrder" : "stillLocked",
  }
}

/** Số sao khi thoát: 3 nếu không sai và không dùng gợi ý; 2 nếu còn ≥ 35% thời gian và sai ≤ 2 lần. */
export const escapeStars = (game, leftSec) => {
  if (game.bad === 0 && game.hints === ESCAPE_GAME.hints) return 3
  return leftSec >= game.room.minutes * 60 * 0.35 && game.bad <= 2 ? 2 : 1
}

export const escapeXp = (win, solved, leftSec) =>
  win ? Math.min(60, 20 + solved * 5 + Math.floor(leftSec / 30)) : solved * 3

export const clock = (sec) => `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, "0")}`

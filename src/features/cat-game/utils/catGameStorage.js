import { createInitialGameState } from "./catGameState"

/**
 * Lưu state game vào localStorage để tải lại trang không mất tiến độ. Mỗi chủ một ngăn:
 *   "guest"       chơi không lưu server (chưa đăng nhập, tắt VITE_FF_GAME_API, hoặc chọn "Chơi không lưu");
 *   "acc:<id>"    tài khoản đã đăng nhập: giữ phần server chưa lưu (Lộ trình zh/ja, đồ của mèo…). Số server có
 *                 (XP, cá, tim, streak…) được bootstrap ghi đè mỗi lần hydrate.
 * Ngăn của tài khoản tách khỏi ngăn khách nên hai người dùng chung máy không lẫn tiến độ.
 */
const VERSION = 1
const keyOf = (owner) => `catGame:v${VERSION}:${owner}`

/** Trường chỉ có ý nghĩa trong phiên đang mở, không lưu. */
const TRANSIENT = ["source", "event", "next", "celebrate", "lastReward", "levelUp"]

const isPlain = (v) => v !== null && typeof v === "object" && !Array.isArray(v)

export const ownerOf = (state, accountId) =>
  state.source === "server" ? (accountId != null ? `acc:${accountId}` : null) : "guest"

/**
 * Đọc ngăn đã lưu, trộn lên state mới để trường thêm sau này vẫn có giá trị mặc định (object trộn một tầng,
 * như `stats`, `done` theo ngôn ngữ). Không có, hỏng hoặc trình duyệt chặn localStorage thì trả null.
 */
export const loadGameState = (owner) => {
  if (!owner) return null
  try {
    const raw = globalThis.localStorage?.getItem(keyOf(owner))
    const saved = raw ? JSON.parse(raw) : null
    if (!isPlain(saved)) return null
    const base = createInitialGameState()
    const next = { ...base }
    for (const [k, v] of Object.entries(saved)) {
      if (!(k in base) || TRANSIENT.includes(k)) continue
      next[k] = isPlain(base[k]) && isPlain(v) ? { ...base[k], ...v } : v
    }
    return next
  } catch {
    return null
  }
}

export const saveGameState = (owner, state) => {
  if (!owner) return
  try {
    const kept = Object.fromEntries(Object.entries(state).filter(([k]) => !TRANSIENT.includes(k)))
    globalThis.localStorage?.setItem(keyOf(owner), JSON.stringify(kept))
  } catch {
    // Hết dung lượng hoặc chế độ riêng tư: bỏ qua, game vẫn chạy trong bộ nhớ.
  }
}

/**
 * Hàm thuần cho phần ôn tập gõ phím, port từ word-atlas (src/lib/typing.ts).
 * Không phụ thuộc React, test được bằng vitest.
 */

/** Đưa các ký tự bàn phím điện thoại hay tự thay (dấu nháy cong, gạch dài…) về dạng thường. */
export const clean = (text) =>
  String(text ?? "")
    .normalize("NFKC")
    .replace(/[’‘]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/[‐‑–—]/g, "-")
    .replace(/\s/g, " ")

/** So sánh không phân biệt hoa thường, sau khi chuẩn hoá. */
export const same = (a, b) => clean(a).toLowerCase() === clean(b).toLowerCase()

/** Gõ đủ và đúng đáp án chưa. */
export const isComplete = (typed, target) => same(String(typed).trimEnd(), target)

/** Lấy ngẫu nhiên tối đa n phần tử. */
export const pickRandom = (list, n = 10) => {
  const copy = [...list]
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[copy[i], copy[j]] = [copy[j], copy[i]]
  }
  return copy.slice(0, n)
}

/**
 * Đếm số ký tự vừa thêm và số ký tự đúng trong đó, chỉ so phần đã đổi giữa hai lần gõ.
 * Xoá thì không được cộng điểm.
 */
export const typingDelta = (previous, next, target) => {
  const before = Array.from(clean(previous))
  const after = Array.from(clean(next))
  const expected = Array.from(clean(target))
  let prefix = 0
  while (prefix < before.length && prefix < after.length && before[prefix] === after[prefix]) prefix++
  let suffix = 0
  while (
    suffix < before.length - prefix &&
    suffix < after.length - prefix &&
    before[before.length - 1 - suffix] === after[after.length - 1 - suffix]
  )
    suffix++
  const added = after.slice(prefix, after.length - suffix)
  let correct = 0
  added.forEach((ch, i) => {
    if (same(ch, expected[prefix + i] || "")) correct++
  })
  return { total: added.length, correct }
}

/** WPM chuẩn: 5 ký tự là 1 từ, chỉ tính ký tự được chấp nhận. */
export const typingMetrics = ({ correct, typed, accepted, ms }) => {
  const safe = (n) => (Number.isFinite(n) ? Math.max(0, n) : 0)
  const attempted = safe(typed)
  return {
    accuracy: attempted ? Math.round((Math.min(safe(correct), attempted) / attempted) * 100) : 100,
    wpm: safe(ms) >= 1000 ? Math.round(safe(accepted) / 5 / (safe(ms) / 60000)) : 0,
  }
}

/** Trạng thái từng ký tự của đáp án để tô màu. */
export const charStates = (target, typed) => {
  const chars = Array.from(target)
  const input = Array.from(typed)
  return chars.map((ch, k) => {
    const t = input[k]
    if (t === undefined) return { ch, state: k === input.length ? "caret" : "todo" }
    return { ch, state: same(t, ch) ? "ok" : "bad" }
  })
}

/** Nghe điền: che chữ cái và số bằng "·", giữ khoảng trắng và dấu câu để thấy độ dài câu. */
export const maskChar = (ch) => (/[\p{L}\p{N}]/u.test(ch) ? "·" : ch)

export const charCount = (text) => Array.from(clean(text)).length

/**
 * Mức nhớ (1 Again .. 4 Easy) gửi lên /vocabulary-state/review cho 1 câu gõ:
 * bỏ qua / xem đáp án -> 1, gõ đúng nhưng có gõ sai giữa chừng -> 2, gõ sạch -> 3.
 */
export const typingRating = ({ skipped, typed, target }) => {
  if (skipped) return 1
  return typed > charCount(target) ? 2 : 3
}

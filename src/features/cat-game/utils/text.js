/**
 * So khớp câu trả lời gõ hoặc nói. Port từ prototype: `norm` (dung-chung), `spSim`, `jaAccOk`.
 * Bản này không có bộ chuyển romaji/kanji -> kana của prototype (`jaRead`), nên với tiếng Nhật
 * chỉ so trực tiếp với chữ và cách đọc đã có trong dữ liệu.
 */

/** Bỏ dấu, chữ hoa, dấu câu và khoảng trắng thừa. */
export const norm = (s) =>
  String(s ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[.,!?;:"'’“”。、，！？…-]/g, " ")
    .replace(/\s+/g, " ")
    .trim()

/** Bỏ hết khoảng trắng: chữ Hán và kana không tách từ bằng dấu cách. */
const compact = (s) => norm(s).replace(/\s+/g, "")

const levenshtein = (a, b) => {
  const A = [...a]
  const B = [...b]
  let prev = Array.from({ length: B.length + 1 }, (_, j) => j)
  for (let i = 1; i <= A.length; i++) {
    const cur = [i]
    for (let j = 1; j <= B.length; j++) {
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (A[i - 1] === B[j - 1] ? 0 : 1))
    }
    prev = cur
  }
  return prev[B.length]
}

/** Độ giống nhau 0–1 giữa câu người học nói và câu mẫu. Ngưỡng đạt của prototype là 0.7. */
export const similarity = (said, target, lang) => {
  const a = lang === "en" ? norm(said) : compact(said)
  const b = lang === "en" ? norm(target) : compact(target)
  if (!a) return 0
  if (a === b) return 1
  return 1 - levenshtein(a, b) / Math.max([...a].length, [...b].length)
}

/** Câu trả lời gõ có khớp một trong các đáp án chấp nhận không. */
export const matchesAny = (text, accepted, lang) => {
  const t = lang === "en" ? norm(text) : compact(text)
  return t !== "" && accepted.some((a) => (lang === "en" ? norm(a) : compact(a)) === t)
}

/** Số từ (tiếng Anh) hoặc số chữ (Trung, Nhật) của một câu, dùng cho bài viết. */
export const countWords = (text, lang) =>
  lang === "en" ? String(text).trim().split(/\s+/).filter(Boolean).length : [...String(text).replace(/\s/g, "")].length

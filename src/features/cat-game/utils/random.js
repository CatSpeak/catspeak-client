/**
 * Số ngẫu nhiên có hạt giống, port từ `c6h`, `c6r`, `c6pick` của prototype
 * (`1-giao-trinh/chung/023-dung-bai-tu-curriculum.js`). Cùng hạt giống thì cùng kết quả, nên
 * bài sinh ra từ giáo trình giữ nguyên giữa các lần mở trang.
 */
const hash = (s) => {
  let h = 2166136261
  for (const c of String(s)) h = Math.imul(h ^ c.codePointAt(0), 16777619)
  return h >>> 0
}

export const seededRandom = (seed) => {
  let x = hash(seed) || 1
  return () => {
    x ^= x << 13
    x ^= x >>> 17
    x ^= x << 5
    return (x >>> 0) / 4294967296
  }
}

export const shuffle = (arr, rand = Math.random) => {
  const a = [...arr]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

/** Lấy `n` phần tử ngẫu nhiên, bỏ qua các phần tử trong `exclude`. */
export const pick = (arr, n, rand, exclude = []) =>
  shuffle(
    arr.filter((x) => !exclude.includes(x)),
    rand,
  ).slice(0, n)

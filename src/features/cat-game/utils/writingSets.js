import { TRADITIONAL } from "../constants/traditionalChars"

const HAN = /\p{Script=Han}/u
const V = "aāáǎàeēéěèoōóǒòiīíǐìuūúǔùüǖǘǚǜ"
/** Một âm tiết pinyin có dấu: phụ âm đầu + vần + đuôi ng/n/r (prototype: BKPY). */
const SYLLABLE = new RegExp(
  `(?:zh|ch|sh|[bpmfdtnlgkhjqxrzcsyw])?[${V}]+(?:ng(?![${V}])|n(?![${V}])|r(?![${V}]))?`,
  "gi",
)

/** Tách pinyin của một từ thành từng âm tiết; trả về null nếu số âm tiết không khớp số chữ (prototype: hkSyl). */
export const pinyinSyllables = (pinyin, count) => {
  const found =
    String(pinyin || "")
      .replace(/[’'\-·]/g, " ")
      .match(SYLLABLE) || []
  return found.length === count ? found : null
}

/**
 * Bộ phồn thể dựng từ bộ giản thể (prototype: hanzit trong 131-gian-the-phon-the.js).
 * Chữ có dạng phồn thể khác thì giữ `sim` là chữ giản thể; chữ viết giống nhau thì `same`.
 */
export const traditionalSet = (simplified, { id, name, sub }) => ({
  id,
  n: name,
  sub,
  cols: simplified.cols,
  chars: simplified.chars.map((ch) =>
    TRADITIONAL[ch.c] ? { ...ch, c: TRADITIONAL[ch.c], sim: ch.c } : { ...ch, same: true },
  ),
})

/**
 * Bộ chữ tạm từ bảng từ của một bài (prototype: hkWriteSet): mỗi chữ Hán lấy một lần, theo thứ tự xuất hiện.
 * Cách đọc là âm tiết tương ứng nếu tách được, nghĩa ghi kèm cả từ khi từ có nhiều chữ.
 */
export const wordsToChars = (words) => {
  const seen = new Set()
  const chars = []
  words.forEach((word) => {
    const han = [...word.w].filter((c) => HAN.test(c))
    const syl = pinyinSyllables(word.r, han.length)
    han.forEach((c, i) => {
      if (seen.has(c)) return
      seen.add(c)
      chars.push({ c, r: syl ? syl[i] : word.r, m: han.length > 1 ? `${word.w} (${word.r}) · ${word.m}` : word.m })
    })
  })
  return chars
}

/** Số chữ đã viết trong một danh sách; khoá theo chính chữ đó nên một chữ viết ở đâu cũng tính. */
export const writtenCount = (written, chars) => chars.filter((ch) => written[ch.c]).length

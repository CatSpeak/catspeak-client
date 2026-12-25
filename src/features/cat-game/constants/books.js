/**
 * Thư mục Giáo trình (prototype: 102-thu-muc-giao-trinh.js, GT_HSK2, GT_HSK79, GT_COL, gtFrame).
 *
 * Chỉ đưa vào các bộ dựng từ 120 unit tự soạn của Lộ trình, xếp lại theo cấp HSK. Mỗi cấp HSK là một đoạn unit
 * [from, to) của một cấp CEFR. Các bộ khác của prototype chưa đưa vào vì BR-016 (plan §1.6, §5.4):
 * HSK 3.0 và Word Atlas chờ PO xác nhận nguồn; Boya, Từ vựng HSK 7–9, Ngữ pháp HSK 1, 全真模拟题集,
 * sách IELTS (en) và sách N1–N2 (ja) là nội dung đã xuất bản. Vì vậy hiện chỉ tiếng Trung có Giáo trình.
 */
export const BOOKS = Object.freeze({
  zh: Object.freeze([
    {
      id: "hsk2",
      color: "#1f9d8a",
      levels: [
        { n: 1, level: "A1", from: 0, to: 10 },
        { n: 2, level: "A1", from: 10, to: 20 },
        { n: 3, level: "A2", from: 0, to: 20 },
        { n: 4, level: "B1", from: 0, to: 20 },
        { n: 5, level: "B2", from: 0, to: 20 },
        { n: 6, level: "C1", from: 0, to: 20 },
      ],
    },
    {
      id: "hsk79",
      color: "#7048e8",
      levels: [
        { n: 7, level: "C2", from: 0, to: 7 },
        { n: 8, level: "C2", from: 7, to: 14 },
        { n: 9, level: "C2", from: 14, to: 20 },
      ],
    },
  ]),
})

export const booksFor = (lang) => BOOKS[lang] || []

export const findBook = (lang, bookId) => booksFor(lang).find((b) => b.id === bookId) || null

/** Cấp HSK chứa unit `unit` của cấp `level` trong một bộ, kèm số thứ tự bài trong cấp đó (từ 0). */
export const bookLevelOf = (book, level, unit) => {
  const row = book.levels.find((r) => r.level === level && unit >= r.from && unit < r.to)
  return row ? { ...row, position: unit - row.from } : null
}

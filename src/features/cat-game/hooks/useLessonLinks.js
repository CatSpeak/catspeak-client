import { useParams } from "react-router-dom"
import { bookLevelOf, findBook } from "../constants/books"
import { fmt } from "../i18n"
import { learnPath, playPath } from "../utils/catGamePaths"
import useLearnText from "./useLearnText"

/**
 * Đường dẫn và nhãn cho sổ tay unit, giới thiệu bài và màn làm bài, dùng chung cho hai nơi:
 * - Lộ trình học (`/learn/path/:level/...`, `/play/path/...`): bài khoá theo thứ tự.
 * - Giáo trình (`/learn/books/:bookId/:level/...`, `/play/book/:bookId/...`): học tự do như prototype (gtLes),
 *   bài xong vẫn ghi vào cùng tiến độ vì là cùng một bài.
 * `inBook(unit)` = false nghĩa là unit không thuộc bộ trên URL, trang nên chuyển về.
 */
const useLessonLinks = () => {
  const { lang, bookId, level } = useParams()
  const g = useLearnText()
  const book = bookId ? findBook(lang, bookId) : null
  const bookName = book ? g.books.sets[book.id].name : ""
  const hskOf = (unit) => (book ? bookLevelOf(book, level, unit) : null)

  return {
    free: Boolean(bookId),
    inBook: (unit) => !bookId || Boolean(hskOf(unit)),
    unitHref: (unit) =>
      book ? learnPath(lang, "books", book.id, level, unit) : learnPath(lang, "path", level, unit, "notebook"),
    introHref: (unit, lesson) =>
      book ? learnPath(lang, "books", book.id, level, unit, lesson) : learnPath(lang, "path", level, unit, lesson),
    playHref: (unit, lesson) =>
      book ? playPath(lang, "book", book.id, level, unit, lesson) : playPath(lang, "path", level, unit, lesson),
    /** Nơi quay về từ sổ tay unit: trang bộ sách (đúng cấp HSK) hoặc Lộ trình (mở sẵn unit đó). */
    unitBack: (unit) =>
      book
        ? `${learnPath(lang, "books", book.id)}?hsk=${hskOf(unit)?.n}`
        : `${learnPath(lang, "path", level)}?unit=${unit}`,
    /** Nơi quay về từ giới thiệu bài hoặc màn làm bài. */
    lessonBack: (unit) =>
      book ? learnPath(lang, "books", book.id, level, unit) : `${learnPath(lang, "path", level)}?unit=${unit}`,
    unitBackLabel: book ? bookName : g.path.intro.back,
    lessonBackLabel: book ? g.books.backToUnit : g.path.intro.back,
    /** "A1 · Unit 3" trên Lộ trình, "HSK 2 · Bài 3" trong Giáo trình. */
    unitLabel: (unit) => {
      const hsk = hskOf(unit)
      return hsk
        ? fmt(g.books.unitLabel, { n: hsk.n, i: hsk.position + 1 })
        : fmt(g.path.unitLabel, { level, n: unit + 1 })
    },
  }
}

export default useLessonLinks

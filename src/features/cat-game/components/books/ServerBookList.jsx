import React from "react"
import { Link, useParams } from "react-router-dom"
import { CloudCheck, Star } from "lucide-react"
import { useGetTextbooksQuery } from "../../api/catGameApi"
import { fmt } from "../../i18n"
import useLearnText from "../../hooks/useLearnText"
import { learnPath } from "../../utils/catGamePaths"
import { PANEL, TEXT_MUTED, TEXT_STRONG } from "../ui"
import ServerErrorCard from "../ServerErrorCard"
import useSavedWords from "../../hooks/useSavedWords"
import VocabCards from "./VocabCards"

/**
 * Bộ sách server có nhưng không hiện (BR-016): "boya" dùng tên một bộ giáo trình đã xuất bản. Bài trong đó là bài tự
 * soạn chép từ HSK 1 của server, nên ẩn đi không mất nội dung. Bỏ khỏi đây khi BE đổi tên hoặc gỡ bộ đó.
 */
const HIDDEN_SERIES = Object.freeze(["boya"])

/** Ôn "Từ đã lưu" của một bộ sách bằng thẻ (mobile: hàng "Từ đã lưu" trên danh sách bài). Chưa lưu từ nào thì ẩn. */
const SavedWords = ({ lang, bookId }) => {
  const s = useLearnText().books.server
  const { saved } = useSavedWords(bookId)
  if (!saved.length) return null
  return (
    <VocabCards
      lang={lang}
      title={s.savedTitle}
      words={saved}
      bookId={bookId}
      label={fmt(s.savedOpen, { n: saved.length })}
    />
  )
}

/**
 * Giáo trình có lưu tiến độ (đợt 7: GET /v1/textbooks), hiện trên các bộ tại chỗ. Mỗi bài là một dòng với số sao
 * đã đạt; bấm để mở bài. Bộ có từ đã lưu thì có nút ôn các từ đó. Server rỗng thì báo `empty` khi trang không có bộ tại chỗ nào, ngược lại không hiện gì.
 */
const ServerBookList = ({ alone = false }) => {
  const { lang } = useParams()
  const g = useLearnText()
  const b = g.books
  const s = b.server
  const list = useGetTextbooksQuery({ lang })
  if (list.isError) return <ServerErrorCard error={list.error} onRetry={list.refetch} />
  if (list.isLoading)
    return alone ? (
      <p role="status" className={TEXT_MUTED}>
        {g.loading}
      </p>
    ) : null
  const books = (list.data?.items || []).filter((book) => !HIDDEN_SERIES.includes(book.series) && book.lessons.length)
  if (!books.length) return alone ? <p className={TEXT_MUTED}>{s.empty}</p> : null
  return (
    <section aria-labelledby="books-server" className="flex flex-col gap-3">
      <h2 id="books-server" className={`flex items-center gap-2 font-bold ${TEXT_STRONG}`}>
        <CloudCheck size={20} className="text-[var(--g-ok)]" aria-hidden="true" />
        {s.title}
      </h2>
      <ul className="grid gap-4 md:grid-cols-2">
        {books.map((book) => (
          <li key={book.bookId} className={`${PANEL} flex flex-col gap-3 p-5`}>
            <div>
              <h3 className={`font-bold ${TEXT_STRONG}`}>{book.titleVi}</h3>
              <p className={`text-sm ${TEXT_MUTED}`}>
                {book.level} · {fmt(s.stars, { n: book.starsEarned, max: book.maxStars })}
              </p>
            </div>
            <SavedWords lang={lang} bookId={book.bookId} />
            <ul className="flex flex-col divide-y divide-[var(--g-line)]">
              {book.lessons.map((l) => (
                <li key={l.lessonId}>
                  <Link
                    to={learnPath(lang, "books-server", book.bookId, l.lessonNumber)}
                    className="flex items-center justify-between gap-3 py-2.5 hover:text-[var(--g-acc)]"
                  >
                    <span className="min-w-0">
                      <span className={`block font-semibold ${TEXT_STRONG}`} lang={lang}>
                        {l.title}
                      </span>
                      <span className={`text-xs ${TEXT_MUTED}`}>{l.meaningVi}</span>
                    </span>
                    <span
                      className="flex shrink-0 items-center gap-1 text-sm tabular-nums"
                      aria-label={fmt(s.stars, { n: l.stars, max: l.maxStars })}
                    >
                      <Star size={16} className="fill-amber-400 text-amber-400" aria-hidden="true" />
                      {l.stars}/{l.maxStars}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </li>
        ))}
      </ul>
    </section>
  )
}

export default ServerBookList

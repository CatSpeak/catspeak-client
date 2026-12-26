import React from "react"
import { Link, Navigate, useParams } from "react-router-dom"
import { BookMarked, ChevronRight } from "lucide-react"
import { booksFor } from "../constants/books"
import { fmt } from "../i18n"
import useLearnText from "../hooks/useLearnText"
import useCatGameState from "../context/useCatGameState"
import { learnPath } from "../utils/catGamePaths"
import { bookProgress } from "../utils/bookProgress"
import SectionHeader from "../components/SectionHeader"
import TabHint from "../components/TabHint"
import ServerBookList from "../components/books/ServerBookList"
import { isServerMode } from "../utils/catGameServer"

/**
 * /:lang/game/learn/books — thư mục Giáo trình (prototype: vGtHome, gtBooks trong 102-thu-muc-giao-trinh.js).
 * Mỗi bộ là một thẻ gáy sách màu riêng; lưới 1 → 2 cột. Đã đăng nhập thì có thêm giáo trình lưu ở server
 * (ServerBookList) ở trên, cho mọi ngôn ngữ. Không có bộ tại chỗ nào và chưa đăng nhập thì về menu Học.
 */
const BooksPage = () => {
  const { lang } = useParams()
  const g = useLearnText()
  const b = g.books
  const state = useCatGameState()
  const server = state.source === "server"
  const books = isServerMode(state) ? [] : booksFor(lang)
  if (!books.length && !server) return <Navigate to={learnPath(lang)} replace />

  return (
    <div className="flex flex-col gap-5">
      <SectionHeader
        title={fmt(b.heroTitle, { lang: g.langNames[lang] })}
        subtitle={b.heroBody}
        backTo={learnPath(lang)}
        backLabel={fmt(g.title, { lang: g.langNames[lang] })}
      />
      <TabHint id="books" />
      {server && <ServerBookList alone={!books.length} />}
      {books.length > 0 && (
        <ul className="grid gap-4 md:grid-cols-2">
          {books.map((book) => {
            const set = b.sets[book.id]
            const units = book.levels.reduce((n, r) => n + r.to - r.from, 0)
            const { done, total } = bookProgress(state, lang, book.levels)
            return (
              <li key={book.id}>
                <Link to={learnPath(lang, "books", book.id)} className="g-book h-full" style={{ "--gc": book.color }}>
                  <span className="g-book-icon" aria-hidden="true">
                    <BookMarked size={26} />
                  </span>
                  <span className="flex min-w-0 flex-1 flex-col gap-1">
                    <small className="text-xs font-semibold text-[var(--g-muted)]">{set.range}</small>
                    <b className="g-display text-lg font-extrabold leading-tight">{set.name}</b>
                    <span className="text-sm text-[var(--g-muted)]">{set.sub}</span>
                    <span
                      className="g-gcbar mt-1"
                      role="progressbar"
                      aria-label={fmt(b.learned, { done, total })}
                      aria-valuenow={Math.round((done / total) * 100)}
                      aria-valuemin={0}
                      aria-valuemax={100}
                    >
                      <i style={{ width: `${(done / total) * 100}%` }} />
                    </span>
                    <small className="text-xs text-[var(--g-muted)]">
                      {fmt(b.meta, { levels: book.levels.length, units, lessons: total })} ·{" "}
                      {fmt(b.learned, { done, total })}
                    </small>
                  </span>
                  <ChevronRight size={20} aria-hidden="true" className="shrink-0 text-[var(--g-muted)]" />
                </Link>
              </li>
            )
          })}
        </ul>
      )}
      <p className="max-w-3xl text-xs text-[var(--g-muted)]">{b.note}</p>
    </div>
  )
}

export default BooksPage

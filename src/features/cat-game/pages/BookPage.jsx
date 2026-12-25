import React from "react"
import { Link, Navigate, useParams, useSearchParams } from "react-router-dom"
import { CheckCircle2 } from "lucide-react"
import { GAME_RULES } from "../constants/catGame"
import { findBook } from "../constants/books"
import { fmt } from "../i18n"
import useLearnText from "../hooks/useLearnText"
import useLessonLookup from "../hooks/useLessonLookup"
import useCatGameState from "../context/useCatGameState"
import { learnPath } from "../utils/catGamePaths"
import { bookProgress, unitLessonsDone, unitPassed } from "../utils/bookProgress"
import SectionHeader from "../components/SectionHeader"

/**
 * /:lang/game/learn/books/:bookId — một bộ giáo trình (prototype: gtFrame).
 * Hàng tab cấp HSK (`?hsk=`), thẻ đầu trang có tiến độ, rồi danh sách bài (1 cột, từ `lg` 2 cột).
 * Bấm một bài để vào sổ tay và 9 bài của nó; học tự do, không khoá theo thứ tự.
 */
const BookPage = () => {
  const { lang, bookId } = useParams()
  const g = useLearnText()
  const b = g.books
  const state = useCatGameState()
  const lookup = useLessonLookup(lang)
  const [params] = useSearchParams()
  const book = findBook(lang, bookId)
  if (!book) return <Navigate to={learnPath(lang, "books")} replace />

  const set = b.sets[book.id]
  const row = book.levels.find((r) => String(r.n) === params.get("hsk")) || book.levels[0]
  const units = lookup.unitsOf(row.level).slice(row.from, row.to)
  const head = bookProgress(state, lang, [row])

  return (
    <div className="flex flex-col gap-5" style={{ "--gc": book.color }}>
      <SectionHeader title={set.name} subtitle={set.sub} backTo={learnPath(lang, "books")} backLabel={b.backToBooks} />
      <p className="text-sm text-[var(--g-muted)]">{b.free}</p>

      <nav aria-label={b.levelsLabel} className="grid grid-cols-3 gap-2 sm:grid-cols-6">
        {book.levels.map((r) => {
          const { done, total } = bookProgress(state, lang, [r])
          return (
            <Link
              key={r.n}
              to={`${learnPath(lang, "books", book.id)}?hsk=${r.n}`}
              replace
              aria-current={r.n === row.n ? "page" : undefined}
              className="g-booklv"
            >
              <b className="g-display text-base font-extrabold">{fmt(b.levelTab, { n: r.n })}</b>
              <small className="text-[11.5px] text-[var(--g-muted)]">
                {fmt(b.levelTabMeta, { units: r.to - r.from, pct: Math.round((done / total) * 100) })}
              </small>
            </Link>
          )
        })}
      </nav>

      <section className="g-bookhead">
        <small className="text-sm opacity-85">{fmt(b.equivalent, { book: set.name, level: row.level })}</small>
        <h2 className="g-display text-2xl font-extrabold">{fmt(b.levelTab, { n: row.n })}</h2>
        <p className="mb-2 text-sm opacity-85">
          {fmt(b.headStat, { units: units.length, done: head.done, total: head.total })}
        </p>
        <span
          className="g-gcbar"
          role="progressbar"
          aria-label={fmt(b.headStat, { units: units.length, done: head.done, total: head.total })}
          aria-valuenow={Math.round((head.done / head.total) * 100)}
          aria-valuemin={0}
          aria-valuemax={100}
        >
          <i style={{ width: `${(head.done / head.total) * 100}%` }} />
        </span>
      </section>

      <ol className="grid gap-3 lg:grid-cols-2">
        {units.map((u, i) => {
          const done = unitLessonsDone(state, lang, row.level, u.index)
          const passed = unitPassed(state, lang, row.level, u.index)
          return (
            <li key={u.index}>
              <Link
                to={learnPath(lang, "books", book.id, row.level, u.index)}
                className={`g-bookrow h-full ${passed ? "is-done" : ""}`}
              >
                <span className="g-bookno" aria-hidden="true">
                  {i + 1}
                </span>
                <span className="min-w-0 flex-1">
                  <b className="block truncate font-bold">{u.name}</b>
                  <small className="block truncate text-xs text-[var(--g-muted)]">
                    {fmt(b.rowMeta, { grammar: u.grammar.name, words: u.words.length })}
                  </small>
                </span>
                {passed ? (
                  <span className="flex shrink-0 items-center gap-1 text-sm font-bold text-emerald-700 dark:text-emerald-300">
                    <CheckCircle2 size={16} aria-hidden="true" />
                    {g.done}
                  </span>
                ) : (
                  <span className="flex w-16 shrink-0 flex-col items-end gap-1">
                    <small className="text-xs text-[var(--g-muted)]">
                      {fmt(b.rowLessons, { done, total: GAME_RULES.lessonsPerUnit })}
                    </small>
                    <span className="g-gcbar w-full" aria-hidden="true">
                      <i style={{ width: `${(done / GAME_RULES.lessonsPerUnit) * 100}%` }} />
                    </span>
                  </span>
                )}
              </Link>
            </li>
          )
        })}
      </ol>
    </div>
  )
}

export default BookPage

import React, { useMemo } from "react"
import { Link, Navigate, useParams } from "react-router-dom"
import { Check, Lock, PenLine } from "lucide-react"
import { GAME_RULES } from "../constants/catGame"
import { fmt } from "../i18n"
import useLearnText from "../hooks/useLearnText"
import usePathLesson from "../hooks/usePathLesson"
import useLessonLinks from "../hooks/useLessonLinks"
import useCatGameState from "../context/useCatGameState"
import { learnPath } from "../utils/catGamePaths"
import { lessonKey, unitTestKey } from "../utils/catGameState"
import { isLessonOpen, isTestOpen } from "../utils/pathLocks"
import { wordsToChars, writtenCount } from "../utils/writingSets"
import SectionHeader from "../components/SectionHeader"
import UnitNotebook from "../components/path/UnitNotebook"

/** Một dòng của danh sách 9 bài: link khi mở, mờ và có ổ khoá khi chưa mở. */
const LessonRow = ({ to, open, done, number, tone, title, sub }) => {
  const body = (
    <>
      <span className={`g-nsk ${tone} !flex size-8 shrink-0 items-center justify-center !p-0`}>{number}</span>
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-semibold text-[var(--g-ink)]">{title}</span>
        {sub && <span className="text-xs text-[var(--g-muted)]">{sub}</span>}
      </span>
      {done ? (
        <Check size={18} className="shrink-0 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
      ) : (
        !open && <Lock size={16} className="shrink-0 text-[var(--g-muted)]" aria-hidden="true" />
      )}
    </>
  )
  const cls = "flex items-center gap-3 rounded-xl border border-[var(--g-line)] px-3 py-2.5"
  return (
    <li>
      {open ? (
        <Link to={to} className={`${cls} hover:border-[var(--g-red)]`}>
          {body}
        </Link>
      ) : (
        <div className={`${cls} opacity-60`} aria-disabled="true">
          {body}
        </div>
      )}
    </li>
  )
}

/**
 * /:lang/game/learn/path/:level/:unit/notebook — Sổ tay unit (prototype: vUnote).
 * Cũng là trang một bài của Giáo trình (/:lang/game/learn/books/:bookId/:level/:unit), khi đó 9 bài đều mở.
 * Trang riêng dành cho màn dưới `lg`; từ `lg` sổ tay đã nằm ở cột phải của Lộ trình.
 * Từ `xl`: sổ tay bên trái, danh sách 9 bài bên phải.
 */
const LocalUnitNotebookPage = () => {
  const { lang, bookId, level, unit: unitParam } = useParams()
  const g = useLearnText()
  const { path: p, curriculum: c } = g
  const state = useCatGameState()
  const { valid, unit, unitIndex, lessons } = usePathLesson(lang, level, unitParam)
  const links = useLessonLinks()
  // Giáo trình chỉ có tiếng Trung: tập viết các chữ Hán trong bảng từ của bài (prototype: hkwr).
  const chars = useMemo(() => (valid && links.free ? wordsToChars(unit.words) : []), [valid, links.free, unit])
  if (!valid || !links.inBook(unitIndex))
    return <Navigate to={learnPath(lang, links.free ? "books" : "path")} replace />

  return (
    <div className="flex flex-col gap-5">
      <SectionHeader
        title={unit.name}
        subtitle={links.unitLabel(unitIndex)}
        backTo={links.unitBack(unitIndex)}
        backLabel={links.unitBackLabel}
      />
      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_340px] xl:items-start">
        <section className="g-card p-5 lg:p-6">
          <UnitNotebook lang={lang} unit={unit} />
        </section>
        <section className="g-card p-4">
          <h2 className="g-display mb-3 text-lg font-extrabold text-[var(--g-ink)]">{p.allLessons}</h2>
          <ol className="flex flex-col gap-2">
            {lessons.map((lesson) => (
              <LessonRow
                key={lesson.index}
                to={links.introHref(unitIndex, lesson.index)}
                open={links.free || isLessonOpen(state, lang, level, unitIndex, lesson.index)}
                done={Boolean(state.done[lang][lessonKey(level, unitIndex, lesson.index)])}
                number={lesson.index + 1}
                tone={`s${lesson.index >> 1}`}
                title={`${fmt(c.lesson, { n: lesson.index + 1 })} · ${c.skills[lesson.skill]} · ${c.focus[lesson.focus]}`}
              />
            ))}
            <LessonRow
              to={links.playHref(unitIndex, "test")}
              open={links.free || isTestOpen(state, lang, level, unitIndex)}
              done={Boolean(state.tests[lang][unitTestKey(level, unitIndex)])}
              number={GAME_RULES.lessonsPerUnit + 1}
              tone="s4"
              title={p.testName}
              sub={fmt(p.testInfo, { pct: Math.round(GAME_RULES.testPass * 100), food: GAME_RULES.food.unitTest })}
            />
          </ol>
          {chars.length > 0 && (
            <Link
              to={learnPath(lang, "books", bookId, level, unitIndex, "write", 0)}
              className="mt-3 flex items-center gap-3 rounded-xl border border-[var(--g-line)] px-3 py-2.5 hover:border-[var(--g-red)]"
            >
              <PenLine size={18} className="shrink-0 text-[var(--g-red)]" aria-hidden="true" />
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-semibold text-[var(--g-ink)]">{g.writing.lessonCta}</span>
                <span className="text-xs text-[var(--g-muted)]">
                  {fmt(g.writing.lessonCtaMeta, {
                    done: writtenCount(state.written[lang], chars),
                    total: chars.length,
                  })}
                </span>
              </span>
            </Link>
          )}
        </section>
      </div>
    </div>
  )
}

export default LocalUnitNotebookPage

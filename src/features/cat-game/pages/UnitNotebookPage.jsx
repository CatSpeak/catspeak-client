import React, { useMemo } from "react"
import { Link, Navigate, useParams } from "react-router-dom"
import { Check, Lock, PenLine } from "lucide-react"
import { GAME_RULES } from "../constants/catGame"
import { fmt } from "../i18n"
import useLearnText from "../hooks/useLearnText"
import usePathLesson from "../hooks/usePathLesson"
import useLessonLinks from "../hooks/useLessonLinks"
import useCatGameState from "../context/useCatGameState"
import { learnPath, playPath } from "../utils/catGamePaths"
import { isLevel } from "../constants/learnModes"
import useServerPathLesson from "../hooks/useServerPathLesson"
import { useGetUnitHandbookQuery } from "../api/catGameApi"
import { isServerPath, SERVER_TEST_LESSON } from "../utils/catGameServer"
import { toNotebookUnit } from "../utils/serverHandbook"
import LoadState from "../components/LoadState"
import ServerErrorCard from "../components/ServerErrorCard"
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

/** Sổ tay unit của Lộ trình server: từ và ngữ pháp từ handbook, danh sách 9 bài theo trạng thái server. */
const ServerUnitNotebook = ({ lang, level, unitIndex }) => {
  const g = useLearnText()
  const { path: p, curriculum: c } = g
  const { path, unit } = useServerPathLesson(lang, level, unitIndex)
  const handbook = useGetUnitHandbookQuery(unit?.unitId, { skip: !unit })
  const back = `${learnPath(lang, "path", level)}?unit=${unitIndex}`
  const failed = path.error || handbook.error
  const retry = path.error ? path.refetch : handbook.refetch

  if (path.data && !unit) return <Navigate to={learnPath(lang, "path", level)} replace />
  return (
    <div className="flex flex-col gap-5">
      <SectionHeader
        title={unit?.titleVi || p.allLessons}
        subtitle={fmt(p.unitLabel, { level, n: unitIndex + 1 })}
        backTo={back}
        backLabel={g.modes.path.name}
      />
      {failed ? (
        <ServerErrorCard error={failed} onRetry={retry} />
      ) : !handbook.data ? (
        <LoadState />
      ) : (
        <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_340px] xl:items-start">
          <section className="g-card p-5 lg:p-6">
            <UnitNotebook lang={lang} unit={toNotebookUnit(handbook.data, unit.grammarTitle)} />
          </section>
          <section className="g-card p-4">
            <h2 className="g-display mb-3 text-lg font-extrabold text-[var(--g-ink)]">{p.allLessons}</h2>
            <ol className="flex flex-col gap-2">
              {unit.lessons.map((lesson) => {
                const test = lesson.lessonNumber === SERVER_TEST_LESSON
                return (
                  <LessonRow
                    key={lesson.lessonId}
                    to={playPath(lang, "path", level, unitIndex, test ? "test" : lesson.lessonNumber - 1)}
                    open={lesson.status !== "locked"}
                    done={lesson.status === "completed"}
                    number={lesson.lessonNumber}
                    tone={test ? "s4" : `s${(lesson.lessonNumber - 1) >> 1}`}
                    title={
                      test
                        ? p.testName
                        : `${fmt(c.lesson, { n: lesson.lessonNumber })} · ${c.skills[lesson.skill]} · ${c.focus[lesson.focus]}`
                    }
                  />
                )
              })}
            </ol>
          </section>
        </div>
      )}
    </div>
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

/** Lộ trình đã nối API thì đọc sổ tay và danh sách bài từ server; Giáo trình vẫn đọc tại chỗ. */
const UnitNotebookPage = () => {
  const { lang, bookId, level, unit: unitParam } = useParams()
  const state = useCatGameState()
  if (bookId || !isServerPath(state, lang)) return <LocalUnitNotebookPage />
  if (!isLevel(level) || !/^\d+$/.test(unitParam ?? "")) return <Navigate to={learnPath(lang, "path")} replace />
  return <ServerUnitNotebook lang={lang} level={level} unitIndex={Number(unitParam)} />
}

export default UnitNotebookPage

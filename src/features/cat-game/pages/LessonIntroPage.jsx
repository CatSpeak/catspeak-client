import React from "react"
import { Link, Navigate, useParams } from "react-router-dom"
import { GAME_RULES } from "../constants/catGame"
import { fmt } from "../i18n"
import useLearnText from "../hooks/useLearnText"
import usePathLesson from "../hooks/usePathLesson"
import useLessonLinks from "../hooks/useLessonLinks"
import useCatGameState from "../context/useCatGameState"
import { learnPath, playPath } from "../utils/catGamePaths"
import { isServerPath } from "../utils/catGameServer"
import { lessonKey } from "../utils/catGameState"
import { isLessonOpen } from "../utils/pathLocks"
import Cat from "../components/Cat"
import SectionHeader from "../components/SectionHeader"
import UnitNotebook from "../components/path/UnitNotebook"

/**
 * /:lang/game/learn/path/:level/:unit/:lesson và /:lang/game/learn/books/:bookId/:level/:unit/:lesson —
 * giới thiệu bài (prototype: vIntro, c6theory). Trong Giáo trình bài nào cũng mở (học tự do).
 * Bài từ vựng học trước bảng từ, bài ngữ pháp học trước cấu trúc và câu ví dụ, bấm để nghe.
 * Từ `lg`: lý thuyết bên trái, thẻ tóm tắt (mèo, kỹ năng, loại bài, phần thưởng, nút Bắt đầu) dính bên phải.
 */
const LessonIntroPage = () => {
  const { lang, level, unit: unitParam, lesson: lessonParam } = useParams()
  const g = useLearnText()
  const { path: p, curriculum: c } = g
  const intro = p.intro
  const state = useCatGameState()
  const { valid, unit, unitIndex, lessonIndex, lesson, isTest } = usePathLesson(lang, level, unitParam, lessonParam)
  const links = useLessonLinks()
  const back = links.lessonBack(unitIndex)

  // Lộ trình đã nối API: nội dung bài ở server, trang giới thiệu (lý thuyết tại chỗ) không khớp, nên vào thẳng bài.
  if (!links.free && isServerPath(state, lang)) {
    return <Navigate to={playPath(lang, "path", level, unitParam, lessonParam)} replace />
  }
  if (!valid || isTest || !links.inBook(unitIndex))
    return <Navigate to={valid ? back : learnPath(lang, "path")} replace />

  const open = links.free || isLessonOpen(state, lang, level, unitIndex, lessonIndex)
  const done = state.done[lang][lessonKey(level, unitIndex, lessonIndex)]
  const types = [...new Set(lesson.questions.map((q) => q.t))]
  const reward = !done
    ? fmt(intro.rewardNew, {
        xp: GAME_RULES.xpPerCorrect,
        food: GAME_RULES.food.lesson,
        perfect: GAME_RULES.food.perfect,
      })
    : done.perfect
      ? intro.rewardDone
      : fmt(intro.rewardDonePerfect, { n: GAME_RULES.food.perfect - GAME_RULES.food.lesson })

  return (
    <div className="flex flex-col gap-5">
      <SectionHeader
        title={`${fmt(c.lesson, { n: lessonIndex + 1 })} · ${c.skills[lesson.skill]} · ${c.focus[lesson.focus]}`}
        subtitle={`${links.unitLabel(unitIndex)} · ${unit.name}`}
        backTo={back}
        backLabel={links.lessonBackLabel}
      />
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px] lg:items-start">
        <section className="g-card p-5 lg:p-6">
          <div className="mb-4 flex flex-wrap items-center gap-2">
            <span className={`g-nsk s${lessonIndex >> 1}`}>{c.skills[lesson.skill]}</span>
            <span className="g-nsk">{c.focus[lesson.focus]}</span>
            <span className="text-xs text-[var(--g-muted)]">{intro.theory}</span>
          </div>
          <UnitNotebook lang={lang} unit={unit} part={lesson.focus === "grammar" ? "grammar" : "vocab"} />
        </section>

        <aside className="g-card flex flex-col gap-4 p-5 lg:sticky lg:top-24">
          <div className="mx-auto w-28">
            <Cat pose="hold" props={["book"]} mouth="smile" skin={state.skin} />
          </div>
          <div>
            <h2 className="text-sm font-bold text-[var(--g-ink)]">{intro.skills}</h2>
            <div className="mt-1 flex flex-wrap gap-1.5">
              <span className="g-tag">{c.skills[lesson.skill]}</span>
            </div>
          </div>
          <div>
            <h2 className="text-sm font-bold text-[var(--g-ink)]">{intro.types}</h2>
            <div className="mt-1 flex flex-wrap gap-1.5">
              {types.map((t) => (
                <span key={t} className="g-tag">
                  {g.exercise.prompts[t]}
                </span>
              ))}
            </div>
          </div>
          <div>
            <h2 className="text-sm font-bold text-[var(--g-ink)]">{intro.reward}</h2>
            <p className="mt-1 text-sm text-[var(--g-muted)]">{reward}</p>
          </div>
          {open ? (
            <Link to={links.playHref(unitIndex, lessonIndex)} className="g-btn w-full">
              {intro.start}
            </Link>
          ) : (
            <p role="status" className="rounded-xl bg-[var(--g-chip)] p-3 text-sm text-[var(--g-ink)]">
              {intro.locked}
            </p>
          )}
        </aside>
      </div>
    </div>
  )
}

export default LessonIntroPage

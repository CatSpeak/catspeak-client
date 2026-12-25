import React from "react"
import { Link, useParams, useSearchParams } from "react-router-dom"
import { Heart } from "lucide-react"
import { GAME_RULES } from "../constants/catGame"
import { fmt } from "../i18n"
import useCatGameText from "../hooks/useCatGameText"
import useLearnText from "../hooks/useLearnText"
import useCatGameState from "../context/useCatGameState"
import { playPath, practicePath } from "../utils/catGamePaths"
import { todayKey } from "../utils/catGameState"
import { REVIEW_RULES, activeReview, isDue, masteredCount, weakAreas } from "../utils/reviewBank"
import SectionHeader from "../components/SectionHeader"
import ServerReviewBank from "../components/review/ServerReviewBank"
import { isServerPath } from "../utils/catGameServer"

const FILTERS = ["all", "due", "mastered"]

/** Tên kỹ năng của một câu: 4 kỹ năng, hoặc trọng tâm Từ vựng / Ngữ pháp. */
const skillName = (c, sk) => c.skills[sk] || c.focus[sk] || sk

/** Đề của câu để nhận ra trong danh sách. */
const promptOf = (q, prompts) => q.q || q.say || q.p || prompts[q.t] || ""

/**
 * /:lang/game/practice/review — Review Bank (prototype: vReviewHome trong 044-man-review.js).
 * Bên trái: Review Challenge (hồi 1 tim), điểm yếu theo kỹ năng, ôn mục đến hạn.
 * Bên phải (từ `lg`): danh sách mục ôn có bộ lọc Tất cả / Đến hạn / Thành thạo và nút "Ôn tất cả".
 */
const LocalReviewBankPage = ({ lang }) => {
  const g = useCatGameText()
  const b = g.practice.bank
  const learn = useLearnText()
  const c = learn.curriculum
  const state = useCatGameState()
  const [params, setParams] = useSearchParams()
  const bank = state.review[lang]
  const today = todayKey()
  const active = activeReview(bank)
  const due = active.filter((it) => isDue(it, today))
  const areas = weakAreas(bank)
  const top = Math.max(1, ...areas.map(([, n]) => n))
  const filter = FILTERS.includes(params.get("f")) ? params.get("f") : "all"
  const items = Object.entries(bank)
    .map(([id, it]) => ({ id, ...it }))
    .filter((it) => (filter === "mastered" ? it.m : !it.m && (filter === "all" || isDue(it, today))))
    .sort((x, y) => y.w - x.w)

  return (
    <div className="flex flex-col gap-5">
      <SectionHeader
        title={b.title}
        subtitle={fmt(b.summary, { n: active.length, due: due.length, mastered: masteredCount(bank) })}
        backTo={practicePath(lang)}
        backLabel={g.tabs.practice}
      />
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)] lg:items-start">
        <div className="flex flex-col gap-4">
          <section className="g-card p-4" aria-labelledby="rv-challenge">
            <h2 id="rv-challenge" className="g-display font-extrabold">
              {b.challenge.title}
            </h2>
            <p className="mt-1 flex items-center gap-1.5 text-sm text-[var(--g-muted)]">
              <Heart size={14} className="shrink-0 text-[var(--g-red)]" aria-hidden="true" />
              {fmt(b.challenge.body, { size: REVIEW_RULES.size, max: GAME_RULES.maxLives })}
            </p>
            {active.length ? (
              <Link to={playPath(lang, "practice", "review")} className="g-btn mt-3 w-full">
                {b.challenge.start}
              </Link>
            ) : (
              <button type="button" className="g-btn mt-3 w-full" disabled>
                {b.challenge.start}
              </button>
            )}
          </section>

          <section className="g-card p-4" aria-labelledby="rv-weak">
            <h2 id="rv-weak" className="g-display font-extrabold">
              {b.weak.title}
            </h2>
            {areas.length ? (
              <ul className="mt-2 flex flex-col gap-2">
                {areas.map(([sk, n]) => (
                  <li key={sk}>
                    <Link
                      to={`${playPath(lang, "practice", "area")}?skill=${encodeURIComponent(sk)}`}
                      className="flex items-center gap-3 rounded-xl border border-[var(--g-line)] px-3 py-2 hover:border-[var(--g-red)]"
                    >
                      <span className="min-w-0 flex-1">
                        <span className="block text-sm font-bold">{skillName(c, sk)}</span>
                        <span className="g-bar mt-1.5 block" aria-hidden="true">
                          <i style={{ width: `${(n / top) * 100}%` }} />
                        </span>
                      </span>
                      <span className="text-sm tabular-nums text-[var(--g-muted)]">{n}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-1 text-sm text-[var(--g-muted)]">{b.weak.empty}</p>
            )}
          </section>

          <section className="g-card p-4" aria-labelledby="rv-spaced">
            <h2 id="rv-spaced" className="g-display font-extrabold">
              {b.spaced.title}
            </h2>
            <p className="mt-1 text-sm text-[var(--g-muted)]">
              {fmt(b.spaced.body, { n: REVIEW_RULES.masteredAfter })}
            </p>
            {due.length ? (
              <Link to={playPath(lang, "practice", "due")} className="g-btn is-ghost mt-3 w-full">
                {fmt(b.spaced.start, { n: due.length })}
              </Link>
            ) : (
              <button type="button" className="g-btn is-ghost mt-3 w-full" disabled>
                {fmt(b.spaced.start, { n: 0 })}
              </button>
            )}
          </section>
        </div>

        <section className="g-card p-4" aria-labelledby="rv-list">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 id="rv-list" className="g-display font-extrabold">
              {b.list.title}
            </h2>
            {active.length > 0 && (
              <Link to={playPath(lang, "practice", "all")} className="g-btn is-small">
                {b.list.all}
              </Link>
            )}
          </div>
          <div role="group" aria-label={b.list.filterLabel} className="mt-3 flex gap-1.5">
            {FILTERS.map((f) => (
              <button
                key={f}
                type="button"
                aria-pressed={f === filter}
                onClick={() => setParams(f === "all" ? {} : { f })}
                className={`min-h-9 rounded-full px-4 text-sm font-semibold cursor-pointer ${
                  f === filter ? "bg-[var(--g-red)] text-white" : "bg-[var(--g-chip)] text-[var(--g-ink)]"
                }`}
              >
                {b.list.filters[f]}
              </button>
            ))}
          </div>
          {items.length ? (
            <ul className="mt-3 divide-y divide-[var(--g-line)]">
              {items.map((it) => (
                <li key={it.id} className="flex items-start gap-3 py-2.5">
                  <span className="min-w-0 flex-1">
                    <span className="line-clamp-2 block text-sm" lang={lang}>
                      {promptOf(it.q, learn.exercise.prompts)}
                    </span>
                    <span className="text-xs text-[var(--g-muted)]">
                      {skillName(c, it.sk)} · {fmt(b.list.wrong, { n: it.w })}
                    </span>
                  </span>
                  <span className="g-tag shrink-0">
                    {it.m ? b.list.mastered : isDue(it, today) ? b.list.due : fmt(b.list.next, { date: it.due })}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="py-8 text-center text-sm text-[var(--g-muted)]">{b.list.empty[filter]}</p>
          )}
        </section>
      </div>
    </div>
  )
}

/** Lộ trình học ở server thì Review Bank cũng ở server (components/review/ServerReviewBank.jsx). */
const ReviewBankPage = () => {
  const { lang } = useParams()
  const state = useCatGameState()
  return isServerPath(state, lang) ? <ServerReviewBank lang={lang} /> : <LocalReviewBankPage lang={lang} />
}

export default ReviewBankPage

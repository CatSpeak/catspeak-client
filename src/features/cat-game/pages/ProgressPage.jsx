import React from "react"
import { Link, useParams } from "react-router-dom"
import { Award, BookCheck, Flame, Gamepad2, Stamp, Zap } from "lucide-react"
import { GAME_RULES, LEVELS } from "../constants/catGame"
import { fmt } from "../i18n"
import useCatGameText from "../hooks/useCatGameText"
import useLearnText from "../hooks/useLearnText"
import useCatGameState from "../context/useCatGameState"
import useMinigameStats from "../hooks/useMinigameStats"
import { catGamePath, learnPath } from "../utils/catGamePaths"
import { catStageOf, goalXpOf, levelOf, levelProgressOf, todayKey } from "../utils/catGameState"
import { isServerMode } from "../utils/catGameServer"
import { useGetProgressSummaryQuery, useGetStreakCalendarQuery } from "../api/catGameApi"
import useMedalBoard from "../hooks/useMedalBoard"
import ServerErrorCard from "../components/ServerErrorCard"
import { PASSPORT_BOOKS, stampCount } from "../utils/passport"
import { minigamesFor } from "../constants/minigames"
import XpChart from "../components/progress/XpChart"
import MedalSection from "../components/progress/MedalSection"
import TabHint from "../components/TabHint"

const CALENDAR_DAYS = 14

const shiftDay = (key, n) => {
  const [y, m, d] = key.split("-").map(Number)
  const date = new Date(y, m - 1, d + n)
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`
}

const Kpi = ({ icon, label, value, sub }) => {
  const Icon = icon
  return (
    <div className="g-card flex items-center gap-3 p-4">
      <Icon size={26} className="shrink-0 text-[var(--g-red)]" aria-hidden="true" />
      <div className="min-w-0">
        <p className="text-xs text-[var(--g-muted)]">{label}</p>
        <p className="g-display text-2xl font-extrabold leading-tight tabular-nums">{value}</p>
        {sub && <p className="text-xs text-[var(--g-muted)]">{sub}</p>}
      </div>
    </div>
  )
}

/** Kỹ năng có nhiều mục cần ôn nhất ở server (GET progress/summary: weakSkills), thay cho độ chính xác tính ở máy. */
const WeakSkills = ({ items }) => {
  const p = useCatGameText().progress.skills
  const c = useLearnText().curriculum
  if (!items.length) return <p className="text-sm text-[var(--g-muted)]">{p.weakEmpty}</p>
  return (
    <ul className="flex flex-col gap-2">
      {items.map(({ skill, reviewItemCount }) => (
        <li key={skill} className="flex justify-between gap-2 text-sm">
          <span className="font-bold">{c.skills[skill] || skill}</span>
          <span className="text-[var(--g-muted)] tabular-nums">{fmt(p.weakItem, { n: reviewItemCount })}</span>
        </li>
      ))}
    </ul>
  )
}

/**
 * /:lang/game/progress — tab Tiến độ (prototype: vProgress trong 047-man-tien-do.js, medalSec, ppProgCard, vMiniSec).
 * Bố cục plan 1.5.3, không có rail: hàng KPI 4 ô, cấp độ và lịch chuỗi ngày, biểu đồ XP rộng,
 * kỹ năng và thành tích chia 2 cột, rồi Language Passport và Minigame.
 * Không port: Cat Score, thống kê bạn bè (dữ liệu mẫu) và bảng xếp hạng (chờ BE).
 * Có server: chuỗi ngày và biểu đồ XP lấy từ GET streak/calendar, huy chương từ GET achievements (useMedalBoard).
 * Ngôn ngữ có Lộ trình server thì số bài, số phút học tuần này và kỹ năng cần ôn lấy từ GET progress/summary; % cấp và Hộ chiếu đọc state
 * đã được CatGameProgressSync đổ tiến độ server vào.
 */
const ProgressPage = () => {
  const { lang } = useParams()
  const g = useCatGameText()
  const p = g.progress
  const c = useLearnText().curriculum
  const state = useCatGameState()
  const server = state.source === "server"
  const serverPath = isServerMode(state)
  const cal = useGetStreakCalendarQuery({ days: CALENDAR_DAYS }, { skip: !server })
  const summary = useGetProgressSummaryQuery({ lang }, { skip: !serverPath })
  const minigameStats = useMinigameStats(lang)
  const today = server && cal.data ? cal.data.today : todayKey()
  const days = server ? (cal.data?.items || []).filter((d) => d.active).map((d) => d.date) : state.days
  const xpLog = server ? Object.fromEntries((cal.data?.items || []).map((d) => [d.date, d.xpEarned])) : state.xpLog
  const level = levelOf(state, lang)
  const pct = levelProgressOf(state, lang)
  const stage = catStageOf(state, lang)
  const medals = useMedalBoard()
  const lessons = serverPath ? (summary.data?.lessonsDone ?? "…") : state.stats.lessons
  const calendar = Array.from({ length: CALENDAR_DAYS }, (_, i) => shiftDay(today, i - CALENDAR_DAYS + 1))
  const skills = Object.entries(state.skills[lang])
  const stamps = stampCount(state, lang)

  return (
    <div className="flex flex-col gap-5">
      <div>
        <h1 className="g-display text-2xl font-extrabold sm:text-3xl">{fmt(p.title, { lang: g.langNames[lang] })}</h1>
        <p className="mt-1 text-sm text-[var(--g-muted)]">{p.subtitle}</p>
      </div>
      <TabHint id="progress" />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi icon={Flame} label={p.kpi.streak} value={state.streak} sub={fmt(p.kpi.best, { n: state.best })} />
        <Kpi icon={Zap} label={p.kpi.xp} value={state.xp} />
        <Kpi
          icon={BookCheck}
          label={p.kpi.lessons}
          value={lessons}
          sub={
            serverPath
              ? summary.data && fmt(p.kpi.minutesWeek, { n: summary.data.minutesThisWeek })
              : fmt(p.kpi.perfect, { n: state.stats.perfect })
          }
        />
        <Kpi icon={Award} label={p.kpi.achievements} value={medals.loading ? "…" : `${medals.got}/${medals.total}`} />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <section className="g-card p-4" aria-labelledby="pg-level">
          <div className="flex items-center gap-4">
            <span className="g-display flex size-16 shrink-0 items-center justify-center rounded-2xl bg-[var(--g-red)] text-2xl font-extrabold text-white">
              {level}
            </span>
            <div className="min-w-0 flex-1">
              <h2 id="pg-level" className="g-display font-extrabold">
                {g.stages[stage]}
              </h2>
              <div
                className="g-bar mt-1.5"
                role="progressbar"
                aria-label={fmt(g.cat.levelProgress, { level })}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={pct}
              >
                <i style={{ width: `${pct}%` }} />
              </div>
              <p className="mt-1 text-xs text-[var(--g-muted)]">{fmt(p.levelPct, { pct, level })}</p>
            </div>
          </div>
          <ol className="mt-3 grid grid-cols-6 gap-1" aria-label={p.levels}>
            {LEVELS.map((lv) => {
              const reached = LEVELS.indexOf(lv) <= LEVELS.indexOf(level)
              return (
                <li
                  key={lv}
                  className={`g-display rounded-lg py-1.5 text-center font-extrabold ${
                    reached ? "bg-[var(--g-red)] text-white" : "bg-[var(--g-chip)] text-[var(--g-muted)]"
                  }`}
                  aria-current={lv === level ? "step" : undefined}
                >
                  {lv}
                </li>
              )
            })}
          </ol>
          {level !== LEVELS[LEVELS.length - 1] && (
            <Link to={learnPath(lang, "path", level)} className="g-btn is-ghost is-small mt-3 w-full">
              {p.challenge}
            </Link>
          )}
        </section>

        {cal.isError ? (
          <ServerErrorCard error={cal.error} onRetry={cal.refetch} />
        ) : (
          <section className="g-card p-4" aria-labelledby="pg-streak" aria-busy={server && cal.isLoading}>
            <div className="flex items-baseline justify-between gap-2">
              <h2 id="pg-streak" className="g-display font-extrabold">
                {fmt(p.streak.title, { n: state.streak })}
              </h2>
              <span className="text-sm text-[var(--g-muted)]">{fmt(p.kpi.best, { n: state.best })}</span>
            </div>
            <ol className="mt-3 grid grid-cols-7 gap-1.5" aria-label={p.streak.calendar}>
              {calendar.map((d) => {
                const on = days.includes(d)
                return (
                  <li
                    key={d}
                    className={`flex aspect-square items-center justify-center rounded-lg text-sm font-bold tabular-nums ${
                      on ? "bg-[var(--g-red)] text-white" : "bg-[var(--g-chip)] text-[var(--g-muted)]"
                    } ${d === today ? "ring-2 ring-[var(--g-gold)]" : ""}`}
                    aria-label={on ? fmt(p.streak.active, { date: d }) : d}
                  >
                    {Number(d.slice(8))}
                  </li>
                )
              })}
            </ol>
            <p className="mt-2 text-xs text-[var(--g-muted)]">{p.streak.legend}</p>
          </section>
        )}
      </div>

      {(!server || cal.data) && <XpChart xpLog={xpLog} today={today} goal={goalXpOf(state)} />}

      <div className="grid gap-4 lg:grid-cols-2 lg:items-start">
        <section className="g-card p-4" aria-labelledby="pg-skills">
          <h2 id="pg-skills" className="g-display mb-3 font-extrabold">
            {serverPath ? p.skills.weakTitle : p.skills.title}
          </h2>
          {serverPath ? (
            summary.isError ? (
              <ServerErrorCard error={summary.error} onRetry={summary.refetch} />
            ) : (
              summary.data && <WeakSkills items={summary.data.weakSkills} />
            )
          ) : skills.length ? (
            <ul className="flex flex-col gap-3">
              {skills.map(([sk, [ok, all]]) => {
                const acc = Math.round((ok / all) * 100)
                return (
                  <li key={sk}>
                    <div className="mb-1 flex justify-between text-sm">
                      <span className="font-bold">{c.skills[sk] || c.focus[sk] || sk}</span>
                      <span className="text-[var(--g-muted)] tabular-nums">{fmt(p.skills.acc, { acc, ok, all })}</span>
                    </div>
                    <div className="g-bar" aria-hidden="true">
                      <i style={{ width: `${acc}%` }} />
                    </div>
                  </li>
                )
              })}
            </ul>
          ) : (
            <p className="text-sm text-[var(--g-muted)]">{p.skills.empty}</p>
          )}
        </section>

        <MedalSection />
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <Link
          to={catGamePath(lang, "progress/passport")}
          className="g-card flex items-center gap-3 p-4 hover:border-[var(--g-red)]"
        >
          <span
            className="flex size-12 shrink-0 items-center justify-center rounded-xl text-white"
            style={{ background: PASSPORT_BOOKS[lang].cover }}
          >
            <Stamp size={24} aria-hidden="true" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block font-bold">{p.passport.title}</span>
            <span className="block text-sm text-[var(--g-muted)]">
              {fmt(p.passport.count, { n: stamps, total: LEVELS.length * GAME_RULES.unitsPerLevel })}
            </span>
          </span>
        </Link>
        <Link
          to={catGamePath(lang, "minigames")}
          className="g-card flex items-center gap-3 p-4 hover:border-[var(--g-red)]"
        >
          <span className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-[#58cc02] text-white">
            <Gamepad2 size={24} aria-hidden="true" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block font-bold">{g.minigame.hubTitle}</span>
            <span className="block text-sm text-[var(--g-muted)]">
              {fmt(p.minigame.count, {
                n: minigamesFor(server).length,
                played: minigamesFor(server).filter((m) => minigameStats[m.id]).length,
              })}
            </span>
          </span>
        </Link>
      </div>
    </div>
  )
}

export default ProgressPage

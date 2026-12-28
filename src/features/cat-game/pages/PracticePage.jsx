import React, { useMemo } from "react"
import { Link, useParams } from "react-router-dom"
import { BookOpenText, Headphones, Layers, MapPinned, MessageCircle, Mic, Radio, RotateCcw, Target } from "lucide-react"
import { GAME_RULES } from "../constants/catGame"
import { fmt } from "../i18n"
import useCatGameText from "../hooks/useCatGameText"
import useLessonLookup from "../hooks/useLessonLookup"
import useCatGameState from "../context/useCatGameState"
import { learnPath, playPath, practicePath } from "../utils/catGamePaths"
import { todayKey } from "../utils/catGameState"
import { PRACTICE_FILTERS, practicePool } from "../utils/practicePool"
import { REVIEW_RULES, activeReview, isDue, masteredCount } from "../utils/reviewBank"
import Cat from "../components/Cat"
import TabHint from "../components/TabHint"
import useServerReviewBank from "../hooks/useServerReviewBank"
import ServerDrillList from "../components/review/ServerDrillList"
import { isServerMode } from "../utils/catGameServer"

const badge = (n, cap) => (n > cap ? `${cap}+` : n || "")

/** Một dòng của Practice Hub (prototype: .phrow): tên, mô tả, icon màu, số đếm; `to` rỗng thì mờ đi. */
const HubRow = ({ to, title, sub, icon, color, count }) => {
  const Icon = icon
  const body = (
    <>
      <span
        className="flex size-11 shrink-0 items-center justify-center rounded-2xl text-white"
        style={{ background: color }}
      >
        <Icon size={22} aria-hidden="true" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block font-bold text-[var(--g-ink)]">{title}</span>
        <span className="block text-sm text-[var(--g-muted)]">{sub}</span>
      </span>
      {count !== "" && count !== undefined && <span className="g-tag shrink-0 tabular-nums">{count}</span>}
    </>
  )
  const cls = "g-card flex h-full items-center gap-3 p-4"
  return to ? (
    <Link to={to} className={`${cls} hover:border-[var(--g-red)]`}>
      {body}
    </Link>
  ) : (
    <div className={`${cls} opacity-60`} aria-disabled="true">
      {body}
    </div>
  )
}

/**
 * /:lang/game/practice — tab Luyện (prototype: vPractice trong 109-practice-hub.js).
 * Thẻ đầu là "Luyện điểm yếu"; bên dưới là lưới 2 cột theo nhóm Hội thoại, Luyện kỹ năng, Ôn tập, Bộ sưu tập.
 * Không port: gọi video (gói Plus) và Minigame (bước Tiến độ).
 */
const PracticePage = () => {
  const { lang } = useParams()
  const g = useCatGameText()
  const p = g.practice
  const state = useCatGameState()
  const { lessonsOf } = useLessonLookup(lang)
  const bank = state.review[lang]
  const today = todayKey()
  // Lộ trình học ở server: số mục ôn lấy từ Review Bank của server (không có ngày đến hạn, không đếm mục thành thạo).
  const { server, total } = useServerReviewBank(lang)
  const counts = useMemo(() => {
    const active = activeReview(bank)
    return {
      mistakes: server ? total || 0 : active.length,
      due: server ? total || 0 : active.filter((it) => isDue(it, today)).length,
      mastered: server ? 0 : masteredCount(bank),
      ...Object.fromEntries(
        ["words", "listen", "speak", "mixed"].map((k) => [
          k,
          practicePool(state, lang, lessonsOf, PRACTICE_FILTERS[k]).length,
        ]),
      ),
    }
  }, [bank, today, state, lang, lessonsOf, server, total])

  const session = (mode) => playPath(lang, "practice", mode)
  // Chế độ API: bỏ các lượt lấy câu tại chỗ (Từ vựng, Nghe, Nói), Nhiệm vụ đời thực và Radio.
  const local = !isServerMode(state)
  const canWeak = counts.mistakes > 0 || (local && counts.mixed > 0)

  return (
    <div className="flex flex-col gap-6">
      <section aria-labelledby="practice-title" className="g-card flex flex-col gap-4 p-5 sm:flex-row sm:items-center">
        <div className="mx-auto w-28 shrink-0 sm:mx-0">
          <Cat pose="wave" eyes="happy" mouth="smile" skin={state.skin} props={state.wear} />
        </div>
        <div className="min-w-0 flex-1">
          <h1 id="practice-title" className="g-display text-2xl font-extrabold">
            {p.title}
          </h1>
          <p className="mt-1 font-bold">{p.weak.title}</p>
          <p className="text-sm text-[var(--g-muted)]">
            {counts.mistakes ? fmt(p.weak.mistakes, { n: counts.mistakes }) : p.weak.fromLessons}
          </p>
        </div>
        {canWeak ? (
          <Link to={session("weak")} className="g-btn shrink-0">
            <Target size={18} aria-hidden="true" />
            {p.weak.start}
          </Link>
        ) : (
          <p className="text-sm text-[var(--g-muted)] sm:max-w-48">{p.weak.empty}</p>
        )}
      </section>
      <TabHint id="practice" />

      <section aria-labelledby="practice-talk">
        <h2 id="practice-talk" className="g-display mb-3 text-lg font-extrabold">
          {p.groups.talk}
        </h2>
        <div className="grid gap-3 md:grid-cols-2">
          <HubRow to={learnPath(lang, "ai")} title={p.ai.title} sub={p.ai.sub} icon={MessageCircle} color="#ffb020" />
          {local && (
            <HubRow
              to={practicePath(lang, "missions")}
              title={p.missions.title}
              sub={p.missions.sub}
              icon={MapPinned}
              color="#2bb673"
            />
          )}
        </div>
      </section>

      <section aria-labelledby="practice-skills">
        <h2 id="practice-skills" className="g-display mb-3 text-lg font-extrabold">
          {p.groups.skills}
        </h2>
        <ul className="grid gap-3 md:grid-cols-2">
          {[
            ["mistakes", RotateCcw, "#ff9600", counts.mistakes, 99],
            ["words", Layers, "#1cb0f6", counts.words, 30],
            ["listen", Headphones, "#1899d6", counts.listen, 30],
            ["speak", Mic, "#2bb673", counts.speak, 30],
          ]
            .filter(([key]) => local || key === "mistakes")
            .map(([key, icon, color, n, cap]) => (
              <li key={key}>
                <HubRow
                  to={n ? session(key) : ""}
                  title={p.rows[key].title}
                  sub={n ? p.rows[key].sub : p.rows[key].empty}
                  icon={icon}
                  color={color}
                  count={badge(n, cap)}
                />
              </li>
            ))}
          {state.source === "server" && <ServerDrillList />}
        </ul>
      </section>

      <section aria-labelledby="practice-review">
        <h2 id="practice-review" className="g-display mb-3 text-lg font-extrabold">
          {p.groups.review}
        </h2>
        <div className="grid gap-3 md:grid-cols-2">
          <HubRow
            to={practicePath(lang, "review")}
            title={p.bank.title}
            sub={
              server
                ? fmt(p.bank.server.summary, { n: counts.mistakes })
                : fmt(p.bank.summary, { n: counts.mistakes, due: counts.due, mastered: counts.mastered })
            }
            icon={BookOpenText}
            color="#e3222f"
            count={badge(counts.due, 99)}
          />
        </div>
        <p className="mt-3 text-xs text-[var(--g-muted)]">
          {fmt(p.note, { xp: GAME_RULES.xpPerReview, size: REVIEW_RULES.size })}
        </p>
      </section>

      {local && (
        <section aria-labelledby="practice-collection">
          <h2 id="practice-collection" className="g-display mb-3 text-lg font-extrabold">
            {p.groups.collection}
          </h2>
          <div className="grid gap-3 md:grid-cols-2">
            <HubRow
              to={practicePath(lang, "radio")}
              title={p.radio.title}
              sub={p.radio.sub}
              icon={Radio}
              color="#ff6b8a"
            />
          </div>
        </section>
      )}
    </div>
  )
}

export default PracticePage

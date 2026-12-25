import React from "react"
import { Link, useParams } from "react-router-dom"
import { Check, Lock } from "lucide-react"
import { fmt } from "../i18n"
import useCatGameText from "../hooks/useCatGameText"
import useCatGameState from "../context/useCatGameState"
import { LEVELS } from "../constants/catGame"
import { MISSIONS } from "../constants/missions"
import { levelOf } from "../utils/catGameState"
import { catGamePath, playPath } from "../utils/catGamePaths"
import SectionHeader from "../components/SectionHeader"

/**
 * /:lang/game/practice/missions — Nhiệm vụ thực tế (prototype: vMissions trong 050-man-nhiem-vu.js). Mỗi tình huống
 * mở khi cấp đang học đạt cấp của nhiệm vụ; hiện điểm cao nhất nếu đã hoàn thành.
 */
const MissionsPage = () => {
  const { lang } = useParams()
  const g = useCatGameText()
  const t = g.missions
  const state = useCatGameState()
  const level = LEVELS.indexOf(levelOf(state, lang))
  const best = state.missions[lang]
  return (
    <div className="flex flex-col gap-5">
      <SectionHeader
        title={t.title}
        subtitle={t.subtitle}
        backTo={catGamePath(lang, "practice")}
        backLabel={g.tabs.practice}
      />
      <ul className="grid gap-3 md:grid-cols-2">
        {MISSIONS[lang].map((m) => {
          const open = level >= LEVELS.indexOf(m.level)
          const score = best[m.id]
          const body = (
            <>
              <span
                className={`flex size-11 shrink-0 items-center justify-center rounded-2xl font-extrabold ${
                  score !== undefined ? "bg-[var(--g-ok)] text-white" : "bg-[var(--g-chip)]"
                }`}
                aria-hidden="true"
              >
                {score !== undefined ? <Check size={20} /> : open ? m.level : <Lock size={18} />}
              </span>
              <span className="min-w-0 flex-1">
                <b className="block">{t.names[m.id]}</b>
                <span className="block text-sm text-[var(--g-muted)]" lang={lang}>
                  {m.title}
                </span>
                <small className="text-[var(--g-muted)]">
                  {!open
                    ? fmt(t.locked, { level: m.level })
                    : score !== undefined
                      ? fmt(t.best, { n: score })
                      : fmt(t.level, { level: m.level })}
                </small>
              </span>
            </>
          )
          return (
            <li key={m.id}>
              {open ? (
                <Link
                  to={playPath(lang, "mission", m.id)}
                  className="g-card flex items-center gap-3 p-4 hover:border-[var(--g-red)]"
                >
                  {body}
                </Link>
              ) : (
                <div className="g-card flex items-center gap-3 p-4 opacity-60" aria-disabled="true">
                  {body}
                </div>
              )}
            </li>
          )
        })}
      </ul>
    </div>
  )
}

export default MissionsPage

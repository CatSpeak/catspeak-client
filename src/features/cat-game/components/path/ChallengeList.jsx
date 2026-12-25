import React from "react"
import { Link } from "react-router-dom"
import { Trophy } from "lucide-react"
import { GAME_RULES } from "../../constants/catGame"
import { fmt } from "../../i18n"
import useLearnText from "../../hooks/useLearnText"
import { playPath } from "../../utils/catGamePaths"

/**
 * Danh sách Challenge lên cấp cao hơn (prototype: vChPick trong 049-man-challenge.js).
 * Cấp đang phải chờ (gần đạt lần trước) thì khoá tới ngày hết chờ.
 */
const ChallengeList = ({ lang, levels }) => {
  const c = useLearnText().path.challenge
  return (
    <section className="g-card p-4">
      <h2 className="g-display text-lg font-extrabold text-[var(--g-ink)]">{c.listTitle}</h2>
      <p className="mt-1 text-sm text-[var(--g-muted)]">
        {fmt(c.listBody, { pct: Math.round(GAME_RULES.challenge.pass * 100) })}
      </p>
      {levels.length === 0 ? (
        <p className="mt-3 text-sm text-[var(--g-muted)]">{c.top}</p>
      ) : (
        <ul className="mt-3 flex flex-col gap-2">
          {levels.map(({ level, until }) => {
            const body = (
              <>
                <span className="g-lvl inline-flex items-center justify-center !min-h-10 !min-w-12">{level}</span>
                <span className="min-w-0 flex-1">
                  <span className="block font-semibold text-[var(--g-ink)]">{fmt(c.item, { level })}</span>
                  <span className="text-xs text-[var(--g-muted)]">
                    {until ? fmt(c.cooldown, { date: until }) : fmt(c.reward, { food: GAME_RULES.food.challenge })}
                  </span>
                </span>
                <Trophy size={18} aria-hidden="true" className="shrink-0 text-[var(--g-muted)]" />
              </>
            )
            return (
              <li key={level}>
                {until ? (
                  <div className="flex items-center gap-3 rounded-xl border border-[var(--g-line)] p-2 opacity-70">
                    {body}
                  </div>
                ) : (
                  <Link
                    to={playPath(lang, "challenge", level)}
                    className="flex items-center gap-3 rounded-xl border border-[var(--g-line)] p-2 hover:border-[var(--g-red)]"
                  >
                    {body}
                  </Link>
                )}
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}

export default ChallengeList

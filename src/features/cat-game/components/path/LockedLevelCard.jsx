import React from "react"
import { Link } from "react-router-dom"
import { GAME_RULES } from "../../constants/catGame"
import { fmt } from "../../i18n"
import useLearnText from "../../hooks/useLearnText"
import useCatGameState from "../../context/useCatGameState"
import { playPath } from "../../utils/catGamePaths"
import Cat from "../Cat"

/** Cấp chưa mở: thẻ nhảy cấp bằng Challenge (prototype: khối "Nhảy cấp lên …" đầu vPath). */
const LockedLevelCard = ({ lang, level, current, until }) => {
  const ch = useLearnText().path.challenge
  const state = useCatGameState()
  return (
    <section className="g-card flex flex-col items-center gap-2 p-6 text-center">
      <div className="w-28">
        <Cat pose="point" props={["glasses", "book"]} mouth="smile" skin={state.skin} />
      </div>
      <h2 className="g-display text-xl font-extrabold text-[var(--g-ink)]">{fmt(ch.lockedTitle, { level })}</h2>
      <p className="max-w-md text-sm text-[var(--g-muted)]">
        {fmt(ch.lockedBody, {
          level,
          current,
          count: GAME_RULES.challenge.questions,
          pct: Math.round(GAME_RULES.challenge.pass * 100),
        })}
      </p>
      {until ? (
        <p className="text-sm font-semibold text-[var(--g-acc)]">{fmt(ch.cooldown, { date: until })}</p>
      ) : (
        <Link to={playPath(lang, "challenge", level)} className="g-btn mt-2">
          {ch.cta}
        </Link>
      )}
    </section>
  )
}

export default LockedLevelCard

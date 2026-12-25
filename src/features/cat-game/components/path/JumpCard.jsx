import React from "react"
import { Link } from "react-router-dom"
import { Star } from "lucide-react"
import { GAME_RULES } from "../../constants/catGame"
import { fmt } from "../../i18n"
import useLearnText from "../../hooks/useLearnText"

/**
 * Thẻ thi nhảy unit (prototype: jumpCard trong 215-thi-nhay-unit.js), hiện trong unit còn khoá.
 * `skipped` là các unit chưa qua nằm trước unit đích.
 */
const JumpCard = ({ unit, name, skipped, to }) => {
  const j = useLearnText().path.jump
  const levels = [...new Set(skipped.map((x) => x.level))].join(", ")
  const rule = GAME_RULES.jump
  return (
    <section className="g-card g-jump mt-3 p-4">
      <div className="flex items-center gap-3">
        <span className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-[var(--uc)] text-white">
          <Star size={22} aria-hidden="true" />
        </span>
        <div className="min-w-0">
          <h3 className="font-bold text-[var(--g-ink)]">{fmt(j.title, { n: unit + 1, name })}</h3>
          <p className="text-sm text-[var(--g-muted)]">{fmt(j.skip, { count: skipped.length, levels })}</p>
        </div>
      </div>
      <ul className="my-3 list-disc pl-5 text-sm leading-relaxed text-[var(--g-ink)]">
        <li>{fmt(j.rule1, { count: rule.questions })}</li>
        <li>{j.rule2}</li>
        <li>{fmt(j.rule3, { max: rule.maxWrong, over: rule.maxWrong + 1 })}</li>
        <li>{fmt(j.rule4, { n: unit + 1 })}</li>
      </ul>
      <Link to={to} className="g-btn w-full">
        {j.cta}
      </Link>
    </section>
  )
}

export default JumpCard

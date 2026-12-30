import useCatGameText from "../hooks/useCatGameText"
import { fmt } from "../i18n"
import { levelOf, levelProgressOf } from "../utils/catGameState"
import useCatGameState from "../context/useCatGameState"

const Meter = ({ label, valueText, percent, variant }) => (
  <div className="min-w-0 flex-1">
    <div className="mb-1 flex items-baseline justify-between gap-2 text-[13px] text-[var(--g-muted)]">
      <span>{label}</span>
      <span className="font-bold tabular-nums">{valueText}</span>
    </div>
    <div
      className={`g-bar ${variant === "food" ? "is-food" : ""}`}
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(percent)}
    >
      <i style={{ width: `${Math.max(0, Math.min(100, percent))}%` }} />
    </div>
  </div>
)

/** Thanh No bụng và tiến độ cấp (prototype: hàng .row dưới sân khấu). */
const CatMeters = ({ lang, className = "" }) => {
  const g = useCatGameText()
  const state = useCatGameState()
  const level = levelOf(state, lang)
  const progress = levelProgressOf(state, lang)
  return (
    <div className={`flex gap-4 ${className}`}>
      <Meter label={g.cat.fullness} valueText={`${state.full}%`} percent={state.full} variant="food" />
      <Meter label={fmt(g.cat.levelProgress, { level })} valueText={`${progress}%`} percent={progress} />
    </div>
  )
}

export default CatMeters

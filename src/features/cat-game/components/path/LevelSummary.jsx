import React from "react"
import { fmt } from "../../i18n"
import useLearnText from "../../hooks/useLearnText"

/** Tóm tắt cấp (prototype: .lvsum): số unit đã qua, thanh tiến độ, chú thích màu kỹ năng của nút. */
const LevelSummary = ({ level, passed, total }) => {
  const p = useLearnText().path
  const pct = Math.round((passed / total) * 100)
  return (
    <section className="g-card px-4 py-3">
      <div className="flex items-baseline justify-between gap-2">
        <b className="g-display text-base font-extrabold text-[var(--g-ink)]">
          {fmt(p.levelSummary, { level, done: passed, total })}
        </b>
        <span className="font-extrabold text-[var(--g-acc)]">{pct}%</span>
      </div>
      <span
        className="g-lvbar"
        role="progressbar"
        aria-label={fmt(p.levelSummary, { level, done: passed, total })}
        aria-valuenow={pct}
        aria-valuemin={0}
        aria-valuemax={100}
      >
        <i style={{ width: `${pct}%` }} />
      </span>
      <div className="flex flex-wrap gap-1.5">
        {["s0", "s1", "s2", "s3", "s4"].map((k) => (
          <span key={k} className={`g-nsk ${k}`}>
            {p.legend[k]}
          </span>
        ))}
      </div>
    </section>
  )
}

export default LevelSummary

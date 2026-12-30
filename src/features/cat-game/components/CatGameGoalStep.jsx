import React, { useState } from "react"
import { fmt } from "../i18n"
import useCatGameText from "../hooks/useCatGameText"
import { DAILY_GOALS, DEFAULT_DAILY_MINUTES } from "../constants/shop"
import Choices from "./Choices"

/** Mục đích học, cùng mã với mobile (CatQuickstartScreen). */
const PURPOSES = ["work", "study", "travel", "talk", "exam", "hobby"]

/**
 * Bước chọn mục tiêu khi tài khoản mở game lần đầu (mobile: bước "goal" của CatQuickstartScreen): học để làm gì và
 * mỗi ngày học bao lâu. Gọi `onStart({ purpose, minutes })`, hoặc `onStart(null)` khi bỏ qua.
 * Mục đích không bắt buộc chọn.
 */
const CatGameGoalStep = ({ lang, onStart }) => {
  const g = useCatGameText()
  const t = g.onboarding
  const [purpose, setPurpose] = useState(null)
  const [minutes, setMinutes] = useState(DEFAULT_DAILY_MINUTES)

  return (
    <section aria-labelledby="goal-step" className="g-card flex w-full max-w-lg flex-col gap-4 p-6">
      <div>
        <h1 id="goal-step" className="g-display text-2xl font-extrabold">
          {fmt(t.title, { lang: g.langNames[lang] || "" })}
        </h1>
        <p className="mt-1 text-sm text-[var(--g-muted)]">{t.intro}</p>
      </div>
      <div className="flex flex-col gap-2">
        <h2 className="font-bold">{t.purposeTitle}</h2>
        <Choices
          label={t.purposeTitle}
          value={purpose}
          onChange={setPurpose}
          cols="grid-cols-2 sm:grid-cols-3"
          options={PURPOSES.map((p) => [p, t.purposes[p]])}
        />
      </div>
      <div className="flex flex-col gap-2">
        <h2 className="font-bold">{t.timeTitle}</h2>
        <Choices
          label={t.timeTitle}
          value={minutes}
          onChange={setMinutes}
          options={Object.entries(DAILY_GOALS).map(([m, xp]) => [
            Number(m),
            fmt(g.settings.learning.minutes, { n: m }),
            `${xp} XP`,
          ])}
        />
      </div>
      <div className="flex flex-col gap-2">
        <button type="button" className="g-btn" onClick={() => onStart({ purpose, minutes })}>
          {t.start}
        </button>
        <button type="button" className="g-btn is-ghost" onClick={() => onStart(null)}>
          {t.skip}
        </button>
      </div>
    </section>
  )
}

export default CatGameGoalStep

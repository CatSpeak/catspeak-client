import React from "react"
import { fmt } from "../../i18n"
import useCatGameText from "../../hooks/useCatGameText"

const Row = ({ label, value }) => (
  <li className="flex items-center justify-between gap-3 py-2">
    <span>{label}</span>
    <b className="shrink-0 tabular-nums">{value}</b>
  </li>
)

/**
 * Mức thưởng và giới hạn mỗi ngày từ GET config/runtime (`learnRewards`, `antiFarmCaps`), để người chơi biết vì sao
 * chơi thêm không được thưởng. Server không trả số XP và cá đã nhận hôm nay, chỉ có CatXu (biểu đồ 7 ngày của ví),
 * nên chỉ CatXu có thanh tiến độ.
 */
const RewardLimits = ({ config, todayCatXu, num }) => {
  const t = useCatGameText().wallet.limits
  const r = config.learnRewards || {}
  const c = config.antiFarmCaps || {}
  const xp = (n) => fmt(t.xp, { n: num(n) })
  const food = (n) => fmt(t.food, { n: num(n) })
  const rewards = [
    [t.correct, r.xpPerCorrectExercise, xp],
    [t.lesson, r.foodLesson, food],
    [t.perfect, r.foodPerfect, food],
    [t.unitTest, r.foodUnitTest, food],
    [t.challenge, r.foodChallenge, food],
    [t.writeChar, r.xpWriteChar, xp],
  ].filter(([, n]) => n > 0)
  const capXp = (n) => fmt(t.capXp, { n: num(n) })
  const caps = [
    [t.minigameXp, c.dailyMinigameXpCap, capXp],
    [t.minigameFood, c.dailyMinigameFoodCap, (n) => fmt(t.capFood, { n: num(n) })],
    [t.writeXp, c.dailyWriteXpCap, capXp],
  ].filter(([, n]) => n > 0)
  const catXuCap = c.dailyTotalCatXuCap
  const pct = catXuCap > 0 ? Math.min(100, Math.round((todayCatXu / catXuCap) * 100)) : 0
  const replay = c.replayLessonXpRatio

  return (
    <section aria-labelledby="wallet-limits" className="g-card p-4">
      <h2 id="wallet-limits" className="g-display font-extrabold">
        {t.title}
      </h2>
      <div className="mt-2 grid gap-4 md:grid-cols-2">
        {rewards.length > 0 && (
          <div>
            <h3 className="text-sm font-bold text-[var(--g-muted)]">{t.rewards}</h3>
            <ul className="divide-y divide-[var(--g-line)] text-sm">
              {rewards.map(([label, n, f]) => (
                <Row key={label} label={label} value={f(n)} />
              ))}
            </ul>
          </div>
        )}
        <div>
          <h3 className="text-sm font-bold text-[var(--g-muted)]">{t.caps}</h3>
          <ul className="divide-y divide-[var(--g-line)] text-sm">
            {caps.map(([label, n, f]) => (
              <Row key={label} label={label} value={f(n)} />
            ))}
          </ul>
          {catXuCap > 0 && (
            <div className="mt-2">
              <div className="flex justify-between gap-3 text-sm">
                <span>{t.catXu}</span>
                <b className="tabular-nums">
                  {num(todayCatXu)} / {num(catXuCap)}
                </b>
              </div>
              <div
                className="g-bar mt-1"
                role="progressbar"
                aria-label={t.catXu}
                aria-valuemin={0}
                aria-valuemax={catXuCap}
                aria-valuenow={Math.min(todayCatXu, catXuCap)}
              >
                <i style={{ width: `${pct}%` }} />
              </div>
            </div>
          )}
        </div>
      </div>
      <ul className="mt-3 flex list-disc flex-col gap-1 pl-5 text-sm text-[var(--g-muted)]">
        {replay > 0 && replay < 1 && <li>{fmt(t.replay, { pct: Math.round(replay * 100) })}</li>}
        {c.writeRewardFirstCompletionOnly && <li>{t.writeFirst}</li>}
        <li>{t.note}</li>
      </ul>
    </section>
  )
}

export default RewardLimits

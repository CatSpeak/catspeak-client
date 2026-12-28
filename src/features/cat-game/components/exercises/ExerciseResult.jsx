import React from "react"
import { Link } from "react-router-dom"
import { RotateCcw, Star } from "lucide-react"
import useLearnText from "../../hooks/useLearnText"
import useCatGameText from "../../hooks/useCatGameText"
import useCatGameState from "../../context/useCatGameState"
import { FishIcon } from "../GameIcons"
import { GAME_RULES } from "../../constants/catGame"
import { SKILLS } from "../../utils/curriculum"
import { fmt } from "../../i18n"
import UnitDoneHero from "./UnitDoneHero"
import { BTN_PRIMARY, BTN_SECONDARY, PANEL, TEXT_MUTED, TEXT_STRONG } from "../ui"

const formatTime = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`

/** Ghi chú dưới phần thưởng, theo loại bài và kết quả. */
const outcomeNote = (reward, progress, t) => {
  switch (reward.kind) {
    case "test":
      return reward.passed ? "" : fmt(t.testFail, { pct: Math.round(GAME_RULES.testPass * 100) })
    case "jump":
      return reward.passed
        ? fmt(t.jump.pass, { n: progress.unit + 1 })
        : fmt(t.jump.fail, { max: GAME_RULES.jump.maxWrong })
    case "challenge":
      return fmt(t.challenge[reward.status], { level: progress.level })
    case "review": {
      const note = reward.life ? t.review.life : t.review.full
      return reward.mastered ? `${note} ${fmt(t.review.mastered, { n: reward.mastered })}` : note
    }
    case "drill":
      return t.drill
    default:
      // Server có thể không cộng XP khi học lại (ReplayLessonXpRatio), nên ghi chú theo số thực nhận.
      return reward.food === 0 ? (reward.xp === 0 ? t.repeatNone : t.repeat) : ""
  }
}

/** Điểm theo kỹ năng (màn kết quả Challenge của prototype). */
const SkillBreakdown = ({ log }) => {
  const g = useLearnText()
  const t = useCatGameText().rewards
  const groups = SKILLS.map((skill) => {
    const items = log.filter((x) => x.group === skill)
    return { skill, ok: items.filter((x) => x.ok).length, total: items.length }
  }).filter((x) => x.total)
  return (
    <div className="mt-5 w-full text-left">
      <p className={`text-xs font-semibold uppercase tracking-wide ${TEXT_MUTED}`}>{t.bySkill}</p>
      <ul className="mt-2 flex flex-col gap-2">
        {groups.map((x) => (
          <li key={x.skill} className="flex items-center gap-3 text-sm">
            <span className={`w-14 ${TEXT_STRONG}`}>{g.curriculum.skills[x.skill]}</span>
            <span
              className={`g-bar flex-1 ${x.ok / x.total < GAME_RULES.challenge.border ? "is-food" : ""}`}
              role="progressbar"
              aria-label={g.curriculum.skills[x.skill]}
              aria-valuenow={Math.round((x.ok / x.total) * 100)}
              aria-valuemin={0}
              aria-valuemax={100}
            >
              <i style={{ width: `${(x.ok / x.total) * 100}%` }} />
            </span>
            <span className={`w-10 text-right tabular-nums ${TEXT_MUTED}`}>
              {x.ok}/{x.total}
            </span>
          </li>
        ))}
      </ul>
    </div>
  )
}

/** Số sao theo độ chính xác (celebShow): 100% được 3 sao, từ 80% được 2 sao, còn lại 1 sao. */
const STAR_KINDS = new Set(["lesson", "topic", "test"])
const starsOf = (accuracy) => (accuracy >= 100 ? 3 : accuracy >= 80 ? 2 : 1)

const Stars = ({ n, label }) => (
  <div className="g-stars mb-3" role="img" aria-label={label}>
    {[0, 1, 2].map((i) => (
      <span key={i} className={i < n ? "is-on" : ""} style={{ "--i": i }}>
        <Star className="size-3/5" fill="currentColor" strokeWidth={0} aria-hidden="true" />
      </span>
    ))}
  </div>
)

/** Phần thưởng của bài vừa xong (state.lastReward) và ghi chú kết quả. */
const RewardSummary = ({ progress }) => {
  const t = useCatGameText().rewards
  const reward = useCatGameState().lastReward
  if (!reward || reward.key !== progress.key) return null
  const note = outcomeNote(reward, progress, t)
  return (
    <div className="mt-5 w-full" aria-live="polite">
      <div className="flex justify-center gap-2">
        {reward.food > 0 && (
          <span className="g-tag gap-1.5">
            <FishIcon className="size-4" />
            {fmt(t.food, { n: reward.food })}
          </span>
        )}
        <span className="g-tag">{fmt(t.xp, { n: reward.xp })}</span>
      </div>
      {note && <p className={`mt-2 text-sm ${TEXT_MUTED}`}>{note}</p>}
      {reward.passed && progress.continueTo && (
        <Link to={progress.continueTo} className={`${BTN_PRIMARY} mt-4 w-full`}>
          {fmt(t.jump.go, { n: progress.unit + 1 })}
        </Link>
      )}
    </div>
  )
}

/** Kết quả một lượt: 3 chỉ số, phần thưởng (nếu bài có nối state game) và danh sách câu sai. */
const ExerciseResult = ({ title, log, seconds, exitTo, onRetry, progress }) => {
  const g = useLearnText()
  const r = g.result
  const reward = useCatGameState().lastReward
  // Đã mở unit hoặc cấp, hay Challenge đang phải chờ: không cho làm lại ngay.
  const own = progress && reward?.key === progress.key
  const canRetry =
    !own ||
    !(
      (progress.kind === "jump" && reward.passed) ||
      (progress.kind === "challenge" && (reward.status === "pass" || reward.status === "border"))
    )
  const ok = log.filter((x) => x.ok).length
  const accuracy = log.length ? Math.round((ok / log.length) * 100) : 0
  const heading = accuracy >= 80 ? r.great : accuracy >= 50 ? r.good : r.tryAgain
  const unitDone = own && progress.kind === "test" && reward.passed && progress.info
  const stars = own && STAR_KINDS.has(progress.kind) && reward.passed ? starsOf(accuracy) : 0
  const wrong = log.filter((x) => !x.ok)
  const stats = [
    { label: r.accuracy, value: `${accuracy}%` },
    { label: r.correct, value: `${ok}/${log.length}` },
    { label: r.time, value: formatTime(seconds) },
  ]

  return (
    <div className="min-h-dvh bg-[var(--g-bg)] px-4 py-10 lg:py-16">
      <div className="mx-auto grid max-w-5xl gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
        {unitDone && <UnitDoneHero progress={progress} reward={reward} accuracy={accuracy} />}
        <section className={`${PANEL} flex flex-col items-center p-8 text-center lg:self-start`}>
          {stars > 0 && <Stars n={stars} label={fmt(r.stars, { n: stars })} />}
          <p className={`text-sm ${TEXT_MUTED}`}>{title}</p>
          {unitDone ? (
            <h2 className={`mt-1 text-2xl font-bold ${TEXT_STRONG}`}>{heading}</h2>
          ) : (
            <h1 className={`mt-1 text-2xl font-bold ${TEXT_STRONG}`}>{heading}</h1>
          )}
          <dl className="mt-6 grid w-full grid-cols-3 gap-3">
            {stats.map((s) => (
              <div key={s.label} className="rounded-xl bg-[var(--g-chip)] p-3">
                <dt className={`text-xs ${TEXT_MUTED}`}>{s.label}</dt>
                <dd className={`mt-1 text-xl font-bold tabular-nums ${TEXT_STRONG}`}>{s.value}</dd>
              </div>
            ))}
          </dl>
          {progress && <RewardSummary progress={progress} />}
          {progress?.kind === "challenge" && <SkillBreakdown log={log} />}
          <div className="mt-8 flex w-full flex-col gap-2">
            {canRetry && (
              <button type="button" onClick={onRetry} className={BTN_PRIMARY}>
                <RotateCcw size={16} aria-hidden="true" />
                {r.retry}
              </button>
            )}
            <Link to={exitTo} className={BTN_SECONDARY}>
              {r.back}
            </Link>
          </div>
        </section>

        <section className={`${PANEL} p-6`}>
          <h2 className={`text-base font-bold ${TEXT_STRONG}`}>{r.wrongList}</h2>
          {wrong.length === 0 ? (
            <p className={`mt-3 text-sm ${TEXT_MUTED}`}>{r.noWrong}</p>
          ) : (
            <ol className="mt-4 flex flex-col divide-y divide-[var(--g-line)]">
              {wrong.map((x, i) => (
                <li key={i} className="py-3 text-sm">
                  <p className={`font-medium ${TEXT_STRONG}`}>{x.prompt}</p>
                  <p className="mt-1 text-rose-700 dark:text-rose-300">
                    {r.yourAnswer}: {x.yours || "—"}
                  </p>
                  <p className="text-emerald-700 dark:text-emerald-300">
                    {g.exercise.answerIs.replace("{answer}", x.correct)}
                  </p>
                </li>
              ))}
            </ol>
          )}
        </section>
      </div>
    </div>
  )
}

export default ExerciseResult

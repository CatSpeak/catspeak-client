import React, { useCallback, useRef, useState } from "react"
import { Link, useParams } from "react-router-dom"
import { fmt } from "../i18n"
import useLearnText from "../hooks/useLearnText"
import useCatGameTrack from "../hooks/useCatGameTrack"
import useSfx from "../hooks/useSfx"
import useCatGameState from "../context/useCatGameState"
import { useStartPlacementMutation, useSubmitPlacementMutation } from "../api/catGameApi"
import { learnPath } from "../utils/catGamePaths"
import { levelOf } from "../utils/catGameState"
import { newRequestId } from "../utils/catGameServer"
import { toAnswer } from "../utils/serverExercise"
import ServerExerciseSession from "../components/exercises/ServerExerciseSession"
import Cat from "../components/Cat"

const Screen = ({ children }) => (
  <div className="grid min-h-dvh place-items-center bg-[var(--g-bg)] p-6">{children}</div>
)

const pct = (n) => Math.round((n || 0) * 100)

const Result = ({ lang, result, before }) => {
  const g = useLearnText()
  const t = g.placement
  const state = useCatGameState()
  return (
    <Screen>
      <section
        className="g-card flex w-full max-w-md flex-col items-center gap-3 p-6 text-center"
        aria-labelledby="pl-res"
      >
        <div className="w-28">
          <Cat pose="cheer" mouth="smile" skin={state.skin} props={state.wear} />
        </div>
        <h1 id="pl-res" className="text-sm text-[var(--g-muted)]">
          {t.resultTitle}
        </h1>
        <p className="g-display text-5xl font-extrabold text-[var(--g-red)]">{result.recommendedLevel}</p>
        <p className="text-sm">{fmt(t.accuracy, { n: pct(result.accuracy) })}</p>
        {result.bySkill?.length > 0 && (
          <ul className="flex w-full flex-col gap-2 text-left" aria-label={t.bySkill}>
            {result.bySkill.map((s) => (
              <li key={s.skill}>
                <div className="flex justify-between text-sm">
                  <span>{g.curriculum.skills[s.skill] || s.skill}</span>
                  <span className="tabular-nums">{pct(s.accuracy)}%</span>
                </div>
                <div className="g-bar" aria-hidden="true">
                  <i style={{ width: `${pct(s.accuracy)}%` }} />
                </div>
              </li>
            ))}
          </ul>
        )}
        <p className="text-sm text-[var(--g-muted)]">
          {result.applied ? fmt(t.applied, { level: result.recommendedLevel }) : fmt(t.kept, { level: before })}
        </p>
        <Link to={learnPath(lang, "path", result.applied ? result.recommendedLevel : before)} className="g-btn w-full">
          {t.toPath}
        </Link>
      </section>
    </Screen>
  )
}

/**
 * /:lang/game/play/placement — Kiểm tra trình độ, chỉ có ở chế độ API (POST /v1/games/onboarding/placement/*).
 * Server gửi tối đa 10 câu trải từ A1 tới C1, trong lúc làm không hiện đúng sai; nộp xong trả cấp đề xuất, tỉ lệ đúng
 * và tỉ lệ theo kỹ năng. Mỗi lượt chỉ nộp được một lần, nên người học chọn trước có đặt Lộ trình theo cấp đề xuất hay
 * không (`apply`): đặt thì server chuyển cấp hiện tại sang cấp đó, về unit 1.
 */
const PlacementPage = () => {
  const { lang } = useParams()
  const g = useLearnText()
  const t = g.placement
  const before = levelOf(useCatGameState(), lang)
  const [apply, setApply] = useState(true)
  const [started, setStarted] = useState(false)
  const [result, setResult] = useState(null)
  const [startPlacement] = useStartPlacementMutation()
  const [submitPlacement] = useSubmitPlacementMutation()
  const track = useCatGameTrack()
  const sfx = useSfx()
  const answers = useRef({})
  const submitIds = useRef({})

  const start = useCallback(
    (clientRequestId) => startPlacement({ lang, clientRequestId }).unwrap(),
    [startPlacement, lang],
  )
  const grade = useCallback(async (attemptId, item, answer) => {
    answers.current[attemptId] = [
      ...(answers.current[attemptId] || []),
      { exerciseId: item.q.id, answer: toAnswer(item, answer) },
    ]
    return null
  }, [])
  const finish = useCallback(
    async (attemptId) => {
      submitIds.current[attemptId] = submitIds.current[attemptId] || newRequestId()
      const response = await submitPlacement({
        attemptId,
        answers: answers.current[attemptId] || [],
        apply,
        clientRequestId: submitIds.current[attemptId],
      }).unwrap()
      track("placement_complete", { lang, level: response.recommendedLevel, accuracy: response.accuracy })
      sfx("win")
      setResult(response)
    },
    [submitPlacement, apply, track, lang, sfx],
  )

  if (result) return <Result lang={lang} result={result} before={before} />
  if (started) {
    return (
      <ServerExerciseSession
        start={start}
        grade={grade}
        finish={finish}
        lang={lang}
        title={t.title}
        exitTo={learnPath(lang, "path")}
      />
    )
  }
  return (
    <Screen>
      <section className="g-card flex w-full max-w-md flex-col gap-3 p-6" aria-labelledby="pl-intro">
        <h1 id="pl-intro" className="g-display text-2xl font-extrabold">
          {t.title}
        </h1>
        <p className="text-sm">{fmt(t.intro, { lang: g.langNames[lang] })}</p>
        <p className="text-sm text-[var(--g-muted)]">{fmt(t.current, { level: before })}</p>
        <label className="flex items-start gap-2 text-sm">
          <input type="checkbox" className="mt-1" checked={apply} onChange={(e) => setApply(e.target.checked)} />
          <span>{t.applyLabel}</span>
        </label>
        <div className="mt-2 grid gap-2 sm:grid-cols-2">
          <Link to={learnPath(lang, "path")} className="g-btn is-ghost">
            {t.later}
          </Link>
          <button
            type="button"
            className="g-btn"
            onClick={() => {
              track("placement_start", { lang })
              setStarted(true)
            }}
          >
            {t.start}
          </button>
        </div>
      </section>
    </Screen>
  )
}

export default PlacementPage

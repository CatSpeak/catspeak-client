import React, { useEffect, useMemo, useRef, useState } from "react"
import { Link, Navigate, useParams } from "react-router-dom"
import { Volume2, X } from "lucide-react"
import { fmt } from "../i18n"
import useCatGameText from "../hooks/useCatGameText"
import { useSpeak } from "../hooks/useSpeech"
import useCatGameState from "../context/useCatGameState"
import useCatGameDispatch from "../context/useCatGameDispatch"
import { GAME_RULES } from "../constants/catGame"
import { MISSIONS } from "../constants/missions"
import { shuffle } from "../utils/random"
import { practicePath } from "../utils/catGamePaths"
import Cat from "../components/Cat"

const Listen = ({ text, label, speak }) => (
  <button
    type="button"
    onClick={() => speak(text)}
    aria-label={label}
    className="inline-flex size-9 shrink-0 items-center justify-center rounded-full bg-[var(--g-chip)] hover:text-[var(--g-red)]"
  >
    <Volume2 size={18} aria-hidden="true" />
  </button>
)

/**
 * /:lang/game/play/mission/:missionId — một nhiệm vụ thực tế (prototype: vMission, mAnswer trong 050, 057).
 * 4 bước: học cụm từ → nghe → đóng vai → điểm (Functional Mission Score). Điểm = số câu đúng (câu nghe và từng lượt
 * đóng vai) trên tổng số câu; từ 60% là hoàn thành.
 * Không port: trả lời bằng micro trong lượt đóng vai (prototype chỉ ghi lại câu nói, vẫn phải chọn câu trả lời).
 */
const MissionPlayPage = () => {
  const { lang, missionId } = useParams()
  const g = useCatGameText()
  const t = g.missions
  const state = useCatGameState()
  const dispatch = useCatGameDispatch()
  const speak = useSpeak(lang)
  const mission = MISSIONS[lang]?.find((m) => m.id === missionId)
  const [run, setRun] = useState(0)
  const [step, setStep] = useState(0)
  const [listenAns, setListenAns] = useState(null)
  const [turn, setTurn] = useState(0)
  const [history, setHistory] = useState([])
  const [good, setGood] = useState(0)
  const reported = useRef(-1)
  // Lần này có phải lần đầu hoàn thành không (để báo đúng phần thưởng), chốt trước khi kết quả được ghi.
  const [isNew, setIsNew] = useState(() => state.missions[lang]?.[missionId] === undefined)
  // Thứ tự câu trả lời của từng lượt, xáo lại mỗi lần chơi.
  const orders = useMemo(
    () => (mission ? mission.turns.map((x) => shuffle(x.replies.map((_, i) => i))) : []),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `run` đổi khi chơi lại để xáo lại
    [mission, run],
  )
  const total = mission ? mission.turns.length + 1 : 1
  const score = Math.round((good / total) * 100)
  const passed = score >= GAME_RULES.mission.pass

  useEffect(() => {
    if (step !== 3 || reported.current === run) return
    reported.current = run
    dispatch({ type: "missionFinished", lang, id: missionId, score })
  }, [step, run, dispatch, lang, missionId, score])

  if (!mission) return <Navigate to={practicePath(lang, "missions")} replace />

  const answerListen = (i) => {
    setListenAns(i)
    if (i === mission.listen.a) setGood((n) => n + 1)
  }
  const reply = (i) => {
    const cur = mission.turns[turn]
    const ok = i === 0
    if (ok) setGood((n) => n + 1)
    setHistory([...history, { say: cur.say, reply: cur.replies[i], ok, better: ok ? null : cur.replies[0] }])
    if (turn + 1 >= mission.turns.length) setStep(3)
    else {
      setTurn(turn + 1)
      setTimeout(() => speak(mission.turns[turn + 1].say), 400)
    }
  }
  const again = () => {
    setIsNew(state.missions[lang][missionId] === undefined)
    setRun(run + 1)
    setStep(0)
    setListenAns(null)
    setTurn(0)
    setHistory([])
    setGood(0)
  }
  const startRoleplay = () => {
    setStep(2)
    setTimeout(() => speak(mission.turns[0].say), 300)
  }
  return (
    <div className="flex min-h-dvh flex-col">
      <header className="sticky top-0 z-10 border-b border-[var(--g-line)] bg-[var(--g-bg)]">
        <div className="mx-auto flex max-w-2xl items-center gap-3 px-4 py-3">
          <Link
            to={practicePath(lang, "missions")}
            aria-label={t.exit}
            className="flex size-10 shrink-0 items-center justify-center rounded-full text-[var(--g-muted)] hover:bg-[var(--g-chip)]"
          >
            <X size={22} aria-hidden="true" />
          </Link>
          <h1 className="min-w-0 flex-1 truncate font-bold">{t.names[mission.id]}</h1>
          <span className="g-tag">{fmt(t.step, { n: step + 1, total: 4 })}</span>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-4 px-4 py-6">
        {step === 0 && (
          <>
            <h2 className="g-display text-2xl font-extrabold">{t.steps[0]}</h2>
            <ul className="flex flex-col gap-2">
              {mission.phrases.map((p, i) => (
                <li key={p} className="g-card flex items-center gap-3 p-3">
                  <span className="min-w-0 flex-1">
                    <b className="block" lang={lang}>
                      {p}
                    </b>
                    {mission.readings?.[i] && <small className="text-[var(--g-muted)]">{mission.readings[i]}</small>}
                  </span>
                  <Listen text={p} label={fmt(t.listenTo, { text: p })} speak={speak} />
                </li>
              ))}
            </ul>
            <button type="button" className="g-btn" onClick={() => setStep(1)}>
              {t.toListen}
            </button>
          </>
        )}

        {step === 1 && (
          <>
            <h2 className="g-display text-2xl font-extrabold">{t.steps[1]}</h2>
            <p className="font-bold">{mission.listen.q}</p>
            <button type="button" className="g-btn is-ghost self-start" onClick={() => speak(mission.listen.say)}>
              <Volume2 size={18} aria-hidden="true" />
              {t.play}
            </button>
            {listenAns !== null && (
              <p className="text-sm text-[var(--g-muted)]" lang={lang}>
                {fmt(t.transcript, { text: mission.listen.say })}
              </p>
            )}
            <div className="grid gap-2">
              {mission.listen.o.map((o, i) => (
                <button
                  key={o}
                  type="button"
                  disabled={listenAns !== null}
                  onClick={() => answerListen(i)}
                  className={`g-opt${listenAns !== null && i === mission.listen.a ? " is-right" : ""}${
                    listenAns === i && i !== mission.listen.a ? " is-wrong" : ""
                  }`}
                >
                  {o}
                </button>
              ))}
            </div>
            {listenAns !== null && (
              <button type="button" className="g-btn" onClick={startRoleplay}>
                {t.toRoleplay}
              </button>
            )}
          </>
        )}

        {step === 2 && (
          <>
            <h2 className="g-display text-2xl font-extrabold">
              {fmt(t.roleplay, { n: turn + 1, total: mission.turns.length })}
            </h2>
            <ol className="flex flex-col gap-2" aria-live="polite">
              {history.map((h, i) => (
                <li key={i} className="flex flex-col gap-2">
                  <p className="g-card max-w-[85%] self-start p-3" lang={lang}>
                    {h.say}
                  </p>
                  <p
                    className={`max-w-[85%] self-end rounded-2xl border-2 p-3 ${
                      h.ok ? "border-[var(--g-ok)] bg-[var(--g-okbg)]" : "border-[var(--g-red)] bg-[var(--g-badbg)]"
                    }`}
                    lang={lang}
                  >
                    {h.reply}
                    {h.better && (
                      <small className="mt-1 block text-[var(--g-muted)]">{fmt(t.better, { text: h.better })}</small>
                    )}
                  </p>
                </li>
              ))}
              <li className="flex items-center gap-2 self-start">
                <p className="g-card p-3 font-bold" lang={lang}>
                  {mission.turns[turn].say}
                </p>
                <Listen text={mission.turns[turn].say} label={t.play} speak={speak} />
              </li>
            </ol>
            <p className="text-sm font-semibold">{t.pick}</p>
            <div className="grid gap-2">
              {orders[turn].map((i) => (
                <button key={i} type="button" className="g-opt" onClick={() => reply(i)} lang={lang}>
                  {mission.turns[turn].replies[i]}
                </button>
              ))}
            </div>
          </>
        )}

        {step === 3 && (
          <section className="g-card flex flex-col items-center gap-2 p-6 text-center" aria-labelledby="mission-end">
            <p className="text-sm text-[var(--g-muted)]">{t.steps[3]}</p>
            <p className="g-display text-5xl font-extrabold tabular-nums">{score}%</p>
            <Cat
              pose={passed ? "cheer" : "down"}
              eyes={passed ? "happy" : "open"}
              mouth="smile"
              skin={state.skin}
              props={passed ? ["stars", ...state.wear] : state.wear}
              className="w-32"
            />
            <h2 id="mission-end" className="g-display text-2xl font-extrabold">
              {passed ? t.passed : t.failed}
            </h2>
            <p className="text-sm text-[var(--g-muted)]">
              {passed
                ? fmt(isNew ? t.rewardFirst : t.reward, {
                    xp: GAME_RULES.mission.xp,
                    fish: GAME_RULES.food.mission,
                  })
                : fmt(t.need, { n: GAME_RULES.mission.pass })}
            </p>
            <div className="mt-3 grid w-full gap-2 sm:grid-cols-2">
              <button type="button" className="g-btn is-ghost" onClick={again}>
                {t.again}
              </button>
              <Link to={practicePath(lang, "missions")} className="g-btn">
                {t.back}
              </Link>
            </div>
          </section>
        )}
      </main>
    </div>
  )
}

export default MissionPlayPage

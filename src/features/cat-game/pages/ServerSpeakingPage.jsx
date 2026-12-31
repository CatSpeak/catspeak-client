import React, { useCallback, useEffect, useState } from "react"
import { Link, useParams } from "react-router-dom"
import { ArrowLeft, Languages, Lightbulb, Mic, Send, SkipForward, Square } from "lucide-react"
import { useFinishSpeakingMutation, useSpeakingTurnMutation, useStartSpeakingMutation } from "../api/catGameApi"
import { useSpeak } from "../hooks/useSpeech"
import useSpeechInput from "../hooks/useSpeechInput"
import { fmt } from "../i18n"
import useLearnText from "../hooks/useLearnText"
import useCatGameDispatch from "../context/useCatGameDispatch"
import { learnPath } from "../utils/catGamePaths"
import { newRequestId, sendOnce, serverErrorKind } from "../utils/catGameServer"
import ServerErrorCard from "../components/ServerErrorCard"
import SpeakButton from "../components/SpeakButton"
import { BTN_GHOST, BTN_PRIMARY, BTN_SECONDARY, INPUT, PANEL, TEXT_MUTED, TEXT_STRONG } from "../components/ui"

/**
 * /:lang/game/play/ai-server/:scenarioId — hội thoại luyện nói có lưu (đợt 6, POST /v1/speaking/*). Mèo nói theo kịch
 * bản của server; người học nói (nhận giọng của trình duyệt) hoặc gõ câu trả lời. Server chấm nội dung qua AI Gateway
 * (không chấm phát âm), trả nhận xét và có thể kèm câu sửa (`correctedSentence`); Gateway chưa bật hay lỗi thì chấm
 * theo mức trùng với câu mẫu. Bỏ qua một lượt thì không bị trừ gì. Xong lượt cuối thì gửi finish để nhận thưởng.
 */
const ServerSpeakingPage = () => {
  const { lang, scenarioId } = useParams()
  const g = useLearnText()
  const a = g.ai
  const s = a.server
  const x = g.exercise
  const dispatch = useCatGameDispatch()
  const speak = useSpeak(lang)
  const [startSpeaking] = useStartSpeakingMutation()
  const [sendTurn] = useSpeakingTurnMutation()
  const [finishSpeaking] = useFinishSpeakingMutation()
  const [start, setStart] = useState(() => ({ id: newRequestId(), tries: 0 }))
  const [session, setSession] = useState(null)
  const [startError, setStartError] = useState(null)
  const [turn, setTurn] = useState(null)
  const [log, setLog] = useState([])
  const [draft, setDraft] = useState("")
  const [showVi, setShowVi] = useState(false)
  const [hint, setHint] = useState(false)
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState(null)
  const [finishId] = useState(newRequestId)
  const [summary, setSummary] = useState(null)

  const onFinal = useCallback((text) => setDraft((d) => (d ? `${d} ${text}` : text)), [])
  const mic = useSpeechInput(lang, onFinal)

  useEffect(() => {
    let live = true
    sendOnce(start.id, () => startSpeaking({ scenarioId: Number(scenarioId), clientRequestId: start.id }).unwrap())
      .then((res) => {
        if (!live) return
        setSession(res)
        setTurn(res.currentTurn)
        setStartError(null)
      })
      .catch((error) => live && setStartError(error))
    return () => {
      live = false
    }
  }, [scenarioId, start, startSpeaking])

  useEffect(() => {
    if (turn?.prompt) speak(turn.prompt)
  }, [turn, speak])

  const run = (call, onData) => {
    setBusy(true)
    setFailed(null)
    call()
      .unwrap()
      .then(onData)
      .catch((error) => setFailed({ error, retry: () => run(call, onData) }))
      .finally(() => setBusy(false))
  }

  const finish = () =>
    run(
      () => finishSpeaking({ sessionId: session.sessionId, clientRequestId: finishId }),
      (res) => {
        setSummary(res)
        dispatch({ type: "serverFinished", kind: "speaking", lang, response: res })
      },
    )

  const submit = (skipped) => {
    const transcript = skipped ? "" : draft.trim().slice(0, 400)
    if ((!skipped && !transcript) || busy) return
    mic.stop()
    const current = turn
    run(
      () => sendTurn({ sessionId: session.sessionId, turnIndex: current.turnIndex, transcript, skipped }),
      (res) => {
        setLog((l) => [...l, { turn: current, transcript, ...res }])
        setDraft("")
        setHint(false)
        setShowVi(false)
        setTurn(res.nextTurn)
      },
    )
  }

  const back = (
    <Link to={learnPath(lang, "ai")} className={`${BTN_SECONDARY} self-start`}>
      <ArrowLeft size={16} aria-hidden="true" />
      {g.modes.ai.name}
    </Link>
  )
  const failedCard = failed && (
    <section role="alert" className={`${PANEL} flex flex-col items-start gap-3 p-4`}>
      <p className="text-sm">
        {/* Quá 45 giây là AI chấm chậm chứ không phải mất mạng: server vẫn nhận, gửi lại lượt đó sẽ ghi đè. */}
        {failed.error?.status === "TIMEOUT_ERROR"
          ? x.serverSlow
          : serverErrorKind(failed.error) === "offline"
            ? x.serverOffline
            : x.serverFailed}
      </p>
      <button type="button" className={BTN_SECONDARY} onClick={failed.retry}>
        {x.retry}
      </button>
    </section>
  )

  if (startError)
    return (
      <main className="mx-auto flex w-full max-w-3xl flex-col gap-4 px-4 py-6">
        {back}
        <ServerErrorCard error={startError} onRetry={() => setStart((r) => ({ ...r, tries: r.tries + 1 }))} />
      </main>
    )
  if (!session)
    return (
      <main className="mx-auto w-full max-w-3xl px-4 py-6">
        <p role="status" className={TEXT_MUTED}>
          {g.loading}
        </p>
      </main>
    )

  return (
    <main className="mx-auto flex w-full max-w-3xl flex-col gap-4 px-4 py-6">
      {back}
      <header>
        <h1 className={`g-display text-2xl font-extrabold ${TEXT_STRONG}`}>{session.titleVi}</h1>
        {session.descriptionVi && <p className={TEXT_MUTED}>{session.descriptionVi}</p>}
      </header>

      <ol className="flex flex-col gap-3" aria-live="polite">
        {log.map((l) => (
          <li key={l.turn.turnIndex} className="flex flex-col gap-1">
            <p className={`${PANEL} self-start px-4 py-2.5`} lang={lang}>
              {l.turn.prompt}
            </p>
            <p
              className="max-w-[80%] self-end rounded-2xl rounded-br-md bg-[var(--g-red)] px-4 py-2.5 text-white"
              lang={lang}
            >
              {l.skipped ? s.skipped : l.transcript}
            </p>
            <p className={`self-end text-right text-xs ${TEXT_MUTED}`}>
              {!l.skipped && (
                <>
                  {a.score}: <b className={TEXT_STRONG}>{l.score}</b> ·{" "}
                </>
              )}
              {l.feedbackVi}
            </p>
            {l.correctedSentence && (
              <p className={`self-end text-right text-sm ${TEXT_STRONG}`} lang={lang}>
                {fmt(s.corrected, { text: l.correctedSentence })}
              </p>
            )}
            {l.sampleAnswer && (
              <p className={`self-end text-right text-xs ${TEXT_MUTED}`} lang={lang}>
                {fmt(s.sample, { text: l.sampleAnswer })}
              </p>
            )}
          </li>
        ))}
      </ol>

      {summary ? (
        <section className={`${PANEL} p-6 text-center`} aria-labelledby="sp-summary">
          <h2 id="sp-summary" className={`g-display text-xl font-extrabold ${TEXT_STRONG}`}>
            {fmt(s.average, { n: summary.averageScore })}
          </h2>
          <p className="mt-2">{summary.summaryVi}</p>
          <ul className={`mt-2 text-sm ${TEXT_MUTED}`}>
            {summary.tipsVi.map((tip) => (
              <li key={tip}>{tip}</li>
            ))}
          </ul>
          <p className="mt-3 text-sm font-semibold">
            {fmt(s.reward, { xp: summary.reward?.xp || 0, food: summary.reward?.food || 0 })}
          </p>
          <Link to={learnPath(lang, "ai")} className={`${BTN_PRIMARY} mt-4`}>
            {s.done}
          </Link>
        </section>
      ) : turn ? (
        <section className={`${PANEL} flex flex-col gap-3 p-4`} aria-labelledby="sp-turn">
          <h2 id="sp-turn" className="sr-only">
            {fmt(s.turn, { n: turn.turnIndex + 1, total: session.turnCount })}
          </h2>
          <div className="flex items-start gap-2">
            <p className="flex-1 rounded-2xl rounded-tl-md bg-[var(--g-chip)] px-4 py-2.5" lang={lang}>
              {turn.prompt}
            </p>
            <SpeakButton text={turn.prompt} lang={lang} className="!size-9" />
          </div>
          <div className="flex flex-wrap gap-1">
            {turn.promptVi && (
              <button type="button" onClick={() => setShowVi((v) => !v)} className={`${BTN_GHOST} !h-8 text-xs`}>
                <Languages size={14} aria-hidden="true" />
                {showVi ? a.hideTranslate : a.translate}
              </button>
            )}
            {turn.hintVi && (
              <button
                type="button"
                onClick={() => setHint(true)}
                className={`${BTN_GHOST} !h-8 text-xs`}
                disabled={hint}
              >
                <Lightbulb size={14} aria-hidden="true" />
                {s.hint}
              </button>
            )}
          </div>
          {showVi && <p className={`text-sm ${TEXT_MUTED}`}>{turn.promptVi}</p>}
          {hint && <p className="text-sm">💡 {turn.hintVi}</p>}
          <form
            onSubmit={(e) => {
              e.preventDefault()
              submit(false)
            }}
            className="flex items-center gap-2"
          >
            {mic.supported && (
              <button
                type="button"
                onClick={mic.listening ? mic.stop : mic.start}
                aria-label={mic.listening ? x.stop : x.speak}
                className={`flex size-11 shrink-0 items-center justify-center rounded-full text-white cursor-pointer ${
                  mic.listening ? "animate-pulse bg-rose-600" : "bg-sky-600 hover:bg-sky-700"
                }`}
              >
                {mic.listening ? <Square size={16} aria-hidden="true" /> : <Mic size={20} aria-hidden="true" />}
              </button>
            )}
            <input
              type="text"
              value={mic.interim ? `${draft} ${mic.interim}`.trim() : draft}
              onChange={(e) => setDraft(e.target.value)}
              placeholder={mic.supported ? a.placeholderMic : a.placeholder}
              aria-label={a.placeholder}
              maxLength={400}
              lang={lang}
              className={`${INPUT} !py-2.5`}
            />
            <button
              type="submit"
              disabled={!draft.trim() || busy}
              className={`${BTN_PRIMARY} !px-4`}
              aria-label={a.send}
            >
              <Send size={18} aria-hidden="true" />
            </button>
          </form>
          {mic.failed && (
            <p role="alert" className={`text-sm ${TEXT_MUTED}`}>
              {x.speechFailed}
            </p>
          )}
          <button type="button" className={`${BTN_GHOST} self-start`} onClick={() => submit(true)} disabled={busy}>
            <SkipForward size={16} aria-hidden="true" />
            {s.skip}
          </button>
        </section>
      ) : (
        <button
          type="button"
          className={`${BTN_PRIMARY} self-center`}
          onClick={finish}
          disabled={busy}
          aria-busy={busy}
        >
          {busy ? x.sending : s.finish}
        </button>
      )}
      {failedCard}
    </main>
  )
}

export default ServerSpeakingPage

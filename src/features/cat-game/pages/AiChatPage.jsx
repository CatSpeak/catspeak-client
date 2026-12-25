import React, { useCallback, useEffect, useRef, useState } from "react"
import { Link, Navigate, useParams } from "react-router-dom"
import { Info, Languages, Mic, Send, Square } from "lucide-react"
import { learnPath } from "../utils/catGamePaths"
import { shared, useLangData } from "../data"
import { scriptedReply, summarize } from "../utils/aiScript"
import { useSpeak, useSpeechRecognition } from "../hooks/useSpeech"
import { fmt } from "../i18n"
import useLearnText from "../hooks/useLearnText"
import useCatGameDispatch from "../context/useCatGameDispatch"
import SectionHeader from "../components/SectionHeader"
import SpeakButton from "../components/SpeakButton"
import { BTN_PRIMARY, BTN_SECONDARY, BTN_GHOST, INPUT, PANEL, TEXT_MUTED, TEXT_STRONG } from "../components/ui"

const REPLY_DELAY = 700

const Bubble = ({ msg, lang, onToggle }) => {
  const a = useLearnText().ai
  if (msg.role === "me") {
    return (
      <li className="flex flex-col items-end gap-1">
        <p className="max-w-[80%] rounded-2xl rounded-br-md bg-[var(--g-red)] px-4 py-2.5 text-white" lang={lang}>
          {msg.text}
        </p>
        <p className={`max-w-[80%] text-right text-xs ${TEXT_MUTED}`}>
          {a.score}: <b className={TEXT_STRONG}>{msg.score}</b> · {msg.feedback}
        </p>
      </li>
    )
  }
  return (
    <li className="flex items-start gap-2">
      <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-sky-100 text-sm font-bold text-sky-700 dark:bg-sky-950 dark:text-sky-300">
        M
      </span>
      <div className="max-w-[80%]">
        <p className={`rounded-2xl rounded-tl-md bg-[var(--g-chip)] px-4 py-2.5 ${TEXT_STRONG}`} lang={lang}>
          {msg.text}
        </p>
        {msg.showVi && <p className={`mt-1 px-1 text-sm ${TEXT_MUTED}`}>{msg.vi}</p>}
        <div className="mt-1 flex items-center gap-1">
          <SpeakButton text={msg.text} lang={lang} className="!size-8" />
          <button type="button" onClick={onToggle} className={`${BTN_GHOST} !h-8 text-xs`}>
            <Languages size={14} aria-hidden="true" />
            {msg.showVi ? a.hideTranslate : a.translate}
          </button>
        </div>
      </div>
    </li>
  )
}

const Summary = ({ lang, scenario, msgs, onRetry }) => {
  const a = useLearnText().ai
  const mine = msgs.filter((m) => m.role === "me")
  const { average, tier } = summarize(mine.map((m) => m.score))
  return (
    <div className={`${PANEL} mx-auto w-full max-w-2xl p-8 text-center`}>
      <p className={`text-sm ${TEXT_MUTED}`}>
        {a.summary.title} · {scenario.name}
      </p>
      <h2 className={`mt-1 text-2xl font-bold ${TEXT_STRONG}`}>{a.summary[tier]}</h2>
      <dl className="mx-auto mt-6 grid max-w-sm grid-cols-2 gap-3">
        {[
          [a.summary.turns, mine.length],
          [a.summary.average, average],
        ].map(([label, value]) => (
          <div key={label} className="rounded-xl bg-[var(--g-chip)] p-3">
            <dt className={`text-xs ${TEXT_MUTED}`}>{label}</dt>
            <dd className={`mt-1 text-2xl font-bold tabular-nums ${TEXT_STRONG}`}>{value}</dd>
          </div>
        ))}
      </dl>
      <section className="mt-6 text-left">
        <h3 className={`text-sm font-bold ${TEXT_STRONG}`}>{a.summary.tips}</h3>
        <ul className="mt-2 flex flex-col divide-y divide-[var(--g-line)] text-sm">
          {mine.map((m, i) => (
            <li key={i} className="py-2">
              <p className={TEXT_STRONG} lang={lang}>
                {m.text}
              </p>
              <p className={TEXT_MUTED}>
                {m.score} · {m.feedback}
              </p>
            </li>
          ))}
        </ul>
      </section>
      <p className={`mt-4 text-xs ${TEXT_MUTED}`}>{a.scriptedNote}</p>
      <div className="mt-6 flex flex-col justify-center gap-2 sm:flex-row">
        <button type="button" onClick={onRetry} className={BTN_PRIMARY}>
          {a.summary.retry}
        </button>
        <Link to={learnPath(lang, "ai")} className={BTN_SECONDARY}>
          {a.summary.back}
        </Link>
      </div>
    </div>
  )
}

/**
 * Khung chat một tình huống. Từ `lg`: khung chat cao cố định (cuộn bên trong) và cột phải thông tin
 * tình huống + nút kết thúc. Lời đáp lấy theo kịch bản cho tới khi có AI thật.
 */
const AiChat = ({ lang, scenario, onRetry }) => {
  const g = useLearnText()
  const a = g.ai
  const data = useLangData(lang)
  const speak = useSpeak(lang)
  const greeting = { role: "ai", text: scenario.greet, vi: scenario.greetVi, showVi: false }
  const [msgs, setMsgs] = useState([greeting])
  const dispatch = useCatGameDispatch()
  const [draft, setDraft] = useState("")
  const [typing, setTyping] = useState(false)
  const [ended, setEnded] = useState(false)
  const listRef = useRef(null)
  const timerRef = useRef(null)
  const turns = msgs.filter((m) => m.role === "me").length

  const onFinal = useCallback((text) => setDraft((d) => (d ? `${d} ${text}` : text)), [])
  const mic = useSpeechRecognition(lang, onFinal)

  useEffect(() => {
    speak(scenario.greet)
  }, [speak, scenario, lang])
  useEffect(() => () => clearTimeout(timerRef.current), [])
  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: "smooth" })
  }, [msgs, typing])

  const send = (e) => {
    e.preventDefault()
    const text = draft.trim().slice(0, 400)
    if (!text || typing) return
    mic.stop()
    const r = scriptedReply({
      lang,
      turn: turns + 1,
      text,
      replies: data.fallbackReplies,
      repliesVi: shared.fallbackRepliesVi,
    })
    setMsgs((m) => [...m, { role: "me", text, score: r.score, feedback: r.short ? a.feedbackShort : a.feedbackOk }])
    setDraft("")
    dispatch({ type: "aiTurn" })
    setTyping(true)
    timerRef.current = setTimeout(() => {
      setTyping(false)
      setMsgs((m) => [...m, { role: "ai", text: r.reply, vi: r.replyVi, showVi: false }])
      speak(r.reply)
    }, REPLY_DELAY)
  }

  const toggleVi = (i) => setMsgs((m) => m.map((x, k) => (k === i ? { ...x, showVi: !x.showVi } : x)))

  if (ended) return <Summary lang={lang} scenario={scenario} msgs={msgs} onRetry={onRetry} />

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_300px] lg:items-start">
      <section className={`${PANEL} flex h-[min(72dvh,760px)] min-h-[420px] flex-col`}>
        <ol ref={listRef} className="flex flex-1 flex-col gap-4 overflow-y-auto p-5" aria-live="polite">
          {msgs.map((m, i) => (
            <Bubble key={i} msg={m} lang={lang} onToggle={() => toggleVi(i)} />
          ))}
          {typing && <li className={`pl-11 text-sm ${TEXT_MUTED}`}>{a.typing}…</li>}
        </ol>
        <form onSubmit={send} className="flex items-center gap-2 border-t border-[var(--g-line)] p-3">
          {mic.supported && (
            <button
              type="button"
              onClick={mic.listening ? mic.stop : mic.start}
              aria-label={mic.listening ? g.exercise.stop : g.exercise.speak}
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
            maxLength={400}
            lang={lang}
            className={`${INPUT} !py-2.5`}
          />
          <button
            type="submit"
            disabled={!draft.trim() || typing}
            className={`${BTN_PRIMARY} !px-4`}
            aria-label={a.send}
          >
            <Send size={18} aria-hidden="true" />
            <span className="hidden sm:inline">{a.send}</span>
          </button>
        </form>
      </section>
      <aside className="flex flex-col gap-4 lg:sticky lg:top-24">
        <section className={`${PANEL} p-5`}>
          <p className={`text-xs font-semibold uppercase tracking-wide ${TEXT_MUTED}`}>{a.scenario}</p>
          <h3 className={`mt-1 font-bold ${TEXT_STRONG}`}>{scenario.name}</h3>
          <p className={`mt-1 text-sm ${TEXT_MUTED}`}>{scenario.desc}</p>
          <button
            type="button"
            onClick={() => setEnded(true)}
            disabled={turns === 0 || typing}
            className={`${BTN_PRIMARY} mt-5 w-full`}
          >
            {fmt(a.end, { count: turns })}
          </button>
        </section>
        <section className="flex gap-3 rounded-2xl bg-amber-50 p-4 text-sm text-amber-900 dark:bg-amber-950/40 dark:text-amber-100">
          <Info size={18} className="mt-0.5 shrink-0" aria-hidden="true" />
          <p>
            <b>{a.scripted}.</b> {a.scriptedNote}
          </p>
        </section>
      </aside>
    </div>
  )
}

/** /:lang/game/play/ai/:scenarioId */
const AiChatPage = () => {
  const { lang, scenarioId } = useParams()
  const g = useLearnText()
  const [run, setRun] = useState(0)
  const scenario = useLangData(lang).scenarios.find((s) => s.id === scenarioId)
  if (!scenario) return <Navigate to={learnPath(lang, "ai")} replace />
  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-5 px-4 py-6 lg:px-8 lg:py-10">
      <SectionHeader title={scenario.name} backTo={learnPath(lang, "ai")} backLabel={g.modes.ai.name} />
      <AiChat key={`${scenarioId}-${run}`} lang={lang} scenario={scenario} onRetry={() => setRun((r) => r + 1)} />
    </div>
  )
}

export default AiChatPage

import React, { useCallback, useEffect, useRef, useState } from "react"
import { Link, Navigate, useLocation, useNavigate, useParams } from "react-router-dom"
import { Clock, LogOut } from "lucide-react"
import { learnPath } from "../utils/catGamePaths"
import { buildReport, hasAnswer, isObjective, listeningScript } from "../utils/exam"
import { fmt } from "../i18n"
import useLearnText from "../hooks/useLearnText"
import { BTN_PRIMARY, PANEL, TEXT_MUTED, TEXT_STRONG } from "../components/ui"
import useExam from "../hooks/useExam"
import useExamAudio from "../hooks/useExamAudio"
import { ObjectiveSection, SpeakSection, WriteSection } from "../components/exam/ExamSections"
import ExamResult from "../components/exam/ExamResult"

const mmss = (ms) => {
  const t = Math.max(0, Math.ceil(ms / 1000))
  return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, "0")}`
}

/** Danh sách số câu của phần đang thi (cột phải từ `lg`): đã làm tô màu, bấm để nhảy tới câu. */
const QuestionNav = ({ section, answers, onJump, title }) => {
  const { sec, items } = section
  return (
    <nav aria-label={title} className={`${PANEL} flex flex-col gap-3 p-4`}>
      <p className={`text-xs font-semibold uppercase tracking-wide ${TEXT_MUTED}`}>{title}</p>
      {sec.parts.map((p, pi) => {
        const its = items.filter((it) => it.pi === pi)
        if (!its.length) return null
        return (
          <div key={pi}>
            <p className={`mb-1 text-xs font-semibold ${TEXT_STRONG}`}>{p.n}</p>
            <div className="flex flex-wrap gap-1">
              {its.map((it) => (
                <button
                  key={it.id}
                  type="button"
                  onClick={() => onJump(it)}
                  className={`flex size-8 items-center justify-center rounded-md text-xs font-semibold cursor-pointer ${
                    hasAnswer(answers[it.id])
                      ? "bg-[var(--g-red)] text-white"
                      : "bg-[var(--g-chip)] text-[var(--g-ink)] hover:bg-[var(--g-chip)]"
                  }`}
                >
                  {it.n}
                </button>
              ))}
            </div>
          </div>
        )
      })}
    </nav>
  )
}

/**
 * Phòng thi toàn màn hình (FocusLayout). Thứ tự: giới thiệu phần → làm bài → phần kế tiếp → bảng điểm.
 * Thi thật: phần đọc/viết đếm ngược `sec.time`, phần nghe tự phát hết audio một lượt rồi cho `sec.after`
 * giây kiểm tra lại; hết giờ thì tự nộp. Luyện tập: không giờ, nghe lại từng part, xem lời thoại.
 * Câu trả lời chỉ nằm trong state của trang.
 */
const ExamRoom = ({ lang, exam, built, selected, mode }) => {
  const g = useLearnText()
  const r = g.exam.room
  const navigate = useNavigate()
  const practice = mode === "practice"
  const audio = useExamAudio(lang)
  const [k, setK] = useState(0)
  const [phase, setPhase] = useState("intro")
  const [partIndex, setPartIndex] = useState(0)
  const [answers, setAnswers] = useState({})
  const [endAt, setEndAt] = useState(null)
  const [now, setNow] = useState(() => Date.now())
  const [timedOut, setTimedOut] = useState(false)
  const [report, setReport] = useState(null)
  const [plays, setPlays] = useState(0)
  const answersRef = useRef(answers)
  useEffect(() => {
    answersRef.current = answers
  }, [answers])

  const si = selected[k]
  const section = built[si]
  const { sec, items } = section

  const onAnswer = useCallback((id, v) => setAnswers((a) => ({ ...a, [id]: v })), [])

  const submit = useCallback(
    (auto = false) => {
      audio.stop()
      setEndAt(null)
      setTimedOut(auto)
      if (k < selected.length - 1) {
        setK(k + 1)
        setPhase("intro")
        return
      }
      setReport(buildReport(exam, built, selected, answersRef.current))
      setPhase("result")
    },
    [audio, k, selected, exam, built],
  )

  // Hết giờ thì tự nộp: gọi qua ref trong callback của interval, không gọi setState trong thân effect.
  const submitRef = useRef(submit)
  useEffect(() => {
    submitRef.current = submit
  }, [submit])

  useEffect(() => {
    if (!endAt) return undefined
    const id = setInterval(() => {
      const t = Date.now()
      setNow(t)
      if (t >= endAt) submitRef.current(true)
    }, 500)
    return () => clearInterval(id)
  }, [endAt])

  const playPart = (pi) => {
    setPartIndex(pi)
    setPlays((n) => n + 1)
    audio.play(
      listeningScript(
        exam,
        sec.parts[pi],
        items.filter((it) => it.pi === pi),
      ),
    )
  }

  const begin = async () => {
    setPhase("run")
    setPartIndex(0)
    setPlays(0)
    setNow(Date.now())
    if (!practice && sec.time) setEndAt(Date.now() + sec.time * 1000)
    if (sec.type !== "listen" || practice) return
    for (let pi = 0; pi < sec.parts.length; pi += 1) {
      setPartIndex(pi)
      setPlays(1)
      const finished = await audio.play(
        listeningScript(
          exam,
          sec.parts[pi],
          items.filter((it) => it.pi === pi),
        ),
      )
      if (!finished) return
    }
    if (sec.after) setEndAt(Date.now() + sec.after * 1000)
  }

  const jump = (item) => {
    setPartIndex(item.pi)
    requestAnimationFrame(() =>
      document.getElementById(`q-${item.id}`)?.scrollIntoView({ block: "center", behavior: "smooth" }),
    )
  }

  const exit = () => {
    if (window.confirm(r.exitConfirm)) navigate(learnPath(lang, "exam", exam.id))
  }

  const trySubmit = () => {
    const missing = isObjective(sec) ? items.filter((it) => !hasAnswer(answers[it.id])).length : 0
    if (missing && !window.confirm(fmt(r.confirmSubmit, { count: missing }))) return
    submit(false)
  }

  if (phase === "result") {
    return (
      <ExamResult
        exam={exam}
        report={report}
        answers={answers}
        onAgain={() => navigate(learnPath(lang, "exam", exam.id))}
        backTo={learnPath(lang, "exam")}
      />
    )
  }

  const answered = items.filter((it) => hasAnswer(answers[it.id])).length
  const isLast = k === selected.length - 1

  return (
    <div className="flex min-h-dvh flex-col">
      <header className="sticky top-0 z-20 border-b border-[var(--g-line)] bg-[var(--g-bg)]">
        <div className="mx-auto flex h-16 max-w-screen-xl items-center gap-4 px-4 lg:px-8">
          <span className="rounded-md px-2 py-1 text-xs font-bold text-white" style={{ backgroundColor: exam.col }}>
            {exam.badge}
          </span>
          <div className="min-w-0 flex-1">
            <p className={`truncate text-sm font-semibold ${TEXT_STRONG}`} lang={lang}>
              {sec.n}
            </p>
            <p className={`text-xs ${TEXT_MUTED}`}>
              {fmt(r.part, { current: k + 1, total: selected.length })}
              {phase === "run" && isObjective(sec) && ` · ${fmt(r.answered, { done: answered, total: items.length })}`}
            </p>
          </div>
          {phase === "run" && (
            <span
              className={`hidden items-center gap-1.5 rounded-full px-3 py-1 text-sm font-semibold tabular-nums sm:inline-flex ${
                endAt && endAt - now < 60000
                  ? "bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300"
                  : "bg-[var(--g-chip)] text-[var(--g-ink)]"
              }`}
            >
              <Clock size={14} aria-hidden="true" />
              {endAt ? `${r.timeLeft} ${mmss(endAt - now)}` : r.unlimited}
            </span>
          )}
          {phase === "run" && (
            <button type="button" onClick={trySubmit} className={`${BTN_PRIMARY} !h-10`}>
              {isLast ? r.submit : r.nextSection}
            </button>
          )}
          <button
            type="button"
            onClick={exit}
            aria-label={r.exit}
            className="flex size-10 items-center justify-center rounded-full text-[var(--g-muted)] hover:bg-[var(--g-chip)] cursor-pointer"
          >
            <LogOut size={20} aria-hidden="true" />
          </button>
        </div>
      </header>

      {phase === "intro" ? (
        <main className="flex flex-1 items-center justify-center px-4 py-10">
          <div className={`${PANEL} w-full max-w-xl p-8 text-center`}>
            {timedOut && (
              <p className="mb-4 rounded-xl bg-amber-50 p-3 text-sm text-amber-900 dark:bg-amber-950/40 dark:text-amber-100">
                {r.timeUp}
              </p>
            )}
            <p className={`text-sm ${TEXT_MUTED}`}>{fmt(r.part, { current: k + 1, total: selected.length })}</p>
            <h1 className={`mt-1 text-2xl font-bold ${TEXT_STRONG}`} lang={lang}>
              {sec.n}
            </h1>
            {sec.ins && <p className={`mt-3 text-sm ${TEXT_MUTED}`}>{sec.ins}</p>}
            <p className={`mt-4 text-sm font-semibold ${TEXT_STRONG}`}>
              {!practice && sec.time ? `${r.timeLeft}: ${mmss(sec.time * 1000)}` : r.unlimited}
            </p>
            <button type="button" onClick={begin} className={`${BTN_PRIMARY} mt-6`}>
              {fmt(r.begin, { name: sec.n })}
            </button>
          </div>
        </main>
      ) : (
        <main className="mx-auto grid w-full max-w-screen-xl flex-1 gap-6 px-4 py-6 lg:grid-cols-[minmax(0,1fr)_240px] lg:px-8">
          <div className="min-w-0">
            {sec.type === "write" ? (
              <WriteSection
                exam={exam}
                section={section}
                partIndex={partIndex}
                onPart={setPartIndex}
                answers={answers}
                onAnswer={onAnswer}
              />
            ) : sec.type === "speak" ? (
              <SpeakSection
                exam={exam}
                section={section}
                partIndex={partIndex}
                onPart={setPartIndex}
                answers={answers}
                onAnswer={onAnswer}
                practice={practice}
              />
            ) : (
              <ObjectiveSection
                exam={exam}
                section={section}
                partIndex={partIndex}
                onPart={(pi) => {
                  if (practice) audio.stop()
                  setPartIndex(pi)
                }}
                answers={answers}
                onAnswer={onAnswer}
                practice={practice}
                audio={audio}
                onReplay={playPart}
                playsLabel={fmt(r.plays, { count: plays, max: practice ? "∞" : 1 })}
              />
            )}
          </div>
          {isObjective(sec) && (
            <aside className="hidden lg:block">
              <div className="sticky top-24">
                <QuestionNav section={section} answers={answers} onJump={jump} title={r.questionNav} />
              </div>
            </aside>
          )}
        </main>
      )}
    </div>
  )
}

/** /:lang/learn/exam/:examId/room — cần `state` từ phòng chờ (phần đã chọn, chế độ). */
const ExamRoomPage = () => {
  const { lang, examId } = useParams()
  const { state } = useLocation()
  const { exam, built } = useExam(lang, examId)
  if (!exam) return <Navigate to={learnPath(lang, "exam")} replace />
  const selected = (state?.selected || []).filter((si) => exam.secs[si])
  if (!selected.length) return <Navigate to={learnPath(lang, "exam", exam.id)} replace />
  return (
    <ExamRoom
      lang={lang}
      exam={exam}
      built={built}
      selected={selected}
      mode={state.mode === "practice" ? "practice" : "real"}
    />
  )
}

export { Link }
export default ExamRoomPage

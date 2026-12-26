import React, { useEffect, useState } from "react"
import { Link, useParams, useSearchParams } from "react-router-dom"
import { ArrowLeft, Timer } from "lucide-react"
import { useAnswerExamMutation, useStartExamMutation, useSubmitExamMutation } from "../api/catGameApi"
import { fmt } from "../i18n"
import useLearnText from "../hooks/useLearnText"
import useTicker from "../hooks/useTicker"
import useCatGameDispatch from "../context/useCatGameDispatch"
import { learnPath } from "../utils/catGamePaths"
import { newRequestId, sendOnce, serverErrorKind } from "../utils/catGameServer"
import { errorCodeOf } from "../hooks/useSoloGame"
import { clock } from "../utils/escapeGame"
import { shuffle } from "../utils/random"
import ServerErrorCard from "../components/ServerErrorCard"
import {
  BTN_PRIMARY,
  BTN_SECONDARY,
  INPUT,
  OPTION_BAD,
  OPTION_BASE,
  OPTION_OK,
  OPTION_SELECTED,
  PANEL,
  TEXT_MUTED,
  TEXT_STRONG,
} from "../components/ui"

/** Câu hỏi của mọi phần, theo thứ tự đề, kèm phần chứa nó (để hiện tiêu đề, hướng dẫn, đoạn đọc). */
const questionsOf = (attempt) =>
  attempt.sections.flatMap((sec) =>
    sec.parts.flatMap((part, pi) => part.questions.map((q, qi) => ({ ...q, sec, part, first: qi === 0, pi }))),
  )

/** Kết quả nộp bài: điểm quy đổi, điểm từng phần, đáp án và giải thích từng câu, thưởng. */
const Result = ({ lang, result, questions }) => {
  const ex = useLearnText().exam
  const s = ex.server
  const byId = Object.fromEntries(result.answers.map((a) => [a.questionId, a]))
  return (
    <div className="flex flex-col gap-4">
      <section className={`${PANEL} p-6 text-center`} aria-labelledby="sx-result">
        <h1 id="sx-result" className={`g-display text-2xl font-extrabold ${TEXT_STRONG}`}>
          {result.scaledDisplay}
        </h1>
        <p className={`mt-1 ${TEXT_MUTED}`}>
          {fmt(s.score, { raw: result.rawScore, max: result.maxScore, pct: Math.round(result.accuracy * 100) })}
        </p>
        {result.autoSubmitted && <p className="mt-1 text-sm font-semibold text-[var(--g-red)]">{s.autoSubmitted}</p>}
        <p className="mt-2 text-sm font-semibold">
          {fmt(s.reward, { xp: result.reward?.xp || 0, food: result.reward?.food || 0 })}
        </p>
        <ul className="mt-4 flex flex-wrap justify-center gap-2">
          {result.sections.map((sec) => (
            <li key={sec.sectionId} className="rounded-xl bg-[var(--g-chip)] px-3 py-2 text-sm">
              <b>{sec.titleVi}</b> · {sec.rawScore}/{sec.maxScore}
            </li>
          ))}
        </ul>
      </section>
      <ol className="flex flex-col gap-2">
        {questions.map((q, i) => {
          const a = byId[q.questionId]
          return (
            <li
              key={q.questionId}
              className={`${PANEL} border-2 p-4 ${a?.correct ? "border-[var(--g-ok)]" : "border-[var(--g-red)]"}`}
            >
              <p className={`font-semibold ${TEXT_STRONG}`} lang={lang}>
                {i + 1}. {q.prompt}
              </p>
              <p className="mt-1 text-sm">
                <span className="sr-only">{a?.correct ? s.right : s.wrong}</span>
                {fmt(s.answerIs, { a: a?.correctAnswer ?? "—" })}
              </p>
              {a?.explanationVi && <p className={`mt-1 text-sm ${TEXT_MUTED}`}>{a.explanationVi}</p>}
            </li>
          )
        })}
      </ol>
    </div>
  )
}

/**
 * /:lang/game/play/exam-server/:examId/:setNo — làm một đề thi thử có lưu (đợt 6, POST /v1/exams/*).
 * `?mode=practice` thì không giới hạn giờ và chấm từng câu ngay; mặc định là thi thật: server tính giờ, chỉ chấm khi
 * nộp, hết giờ thì server tự nộp. Mỗi câu chọn xong là gửi lên server để lưu. Đáp án đúng của seed luôn là "a" nên
 * thứ tự đáp án được xáo một lần khi mở đề.
 */
const ServerExamRoomPage = () => {
  const { lang, examId, setNo } = useParams()
  const [params] = useSearchParams()
  const mode = params.get("mode") === "practice" ? "practice" : "real"
  const g = useLearnText()
  const ex = g.exam
  const s = ex.server
  const x = g.exercise
  const dispatch = useCatGameDispatch()
  const [startExam] = useStartExamMutation()
  const [answerExam] = useAnswerExamMutation()
  const [submitExam] = useSubmitExamMutation()
  const [startId, setStartId] = useState(() => ({ id: newRequestId(), tries: 0 }))
  const [opened, setOpened] = useState(null)
  const [startError, setStartError] = useState(null)
  const [answers, setAnswers] = useState({})
  const [texts, setTexts] = useState({})
  const [checked, setChecked] = useState({})
  const [failed, setFailed] = useState(null)
  const [submitId] = useState(newRequestId)
  const [sending, setSending] = useState(false)
  const [result, setResult] = useState(null)
  const [now, setNow] = useState(() => Date.now())

  useEffect(() => {
    let live = true
    sendOnce(startId.id, () => startExam({ examId, setNo: Number(setNo), mode, clientRequestId: startId.id }).unwrap())
      .then((attempt) => {
        if (!live) return
        const end = attempt.deadlineUtc
          ? Date.now() + (Date.parse(attempt.deadlineUtc) - Date.parse(attempt.startedAtUtc))
          : null
        const questions = questionsOf(attempt).map((q) => (q.options ? { ...q, options: shuffle(q.options) } : q))
        setOpened({ attempt, questions, end })
        setStartError(null)
      })
      .catch((error) => live && setStartError(error))
    return () => {
      live = false
    }
  }, [examId, setNo, mode, startId, startExam])

  const submit = () => {
    if (sending || result || !opened) return
    setSending(true)
    setFailed(null)
    submitExam({ attemptId: opened.attempt.attemptId, clientRequestId: submitId })
      .unwrap()
      .then((res) => {
        setResult(res)
        dispatch({ type: "serverFinished", kind: "exam", lang, response: res })
      })
      .catch((error) => setFailed({ error, retry: submit }))
      .finally(() => setSending(false))
  }

  const answer = (q, value) => {
    if (result || checked[q.questionId]) return
    setAnswers((a) => ({ ...a, [q.questionId]: value }))
    setFailed(null)
    answerExam({ attemptId: opened.attempt.attemptId, questionId: q.questionId, answer: value })
      .unwrap()
      .then((res) => mode === "practice" && setChecked((c) => ({ ...c, [q.questionId]: res })))
      .catch((error) => {
        // Hết giờ: server đã tự nộp bài, lấy kết quả.
        if (errorCodeOf(error) === "EXAM_TIME_EXPIRED") submit()
        else setFailed({ error, retry: () => answer(q, value) })
      })
  }

  const timed = Boolean(opened?.end) && !result
  // Hết giờ thì nộp; nộp lỗi thì chờ người học bấm gửi lại, không tự gửi lại liên tục.
  useTicker(timed && !sending && !failed, 500, (t0) => {
    setNow(t0)
    if (t0 >= opened.end) submit()
  })
  const left = timed ? Math.max(0, Math.round((opened.end - now) / 1000)) : 0

  const back = (
    <Link to={learnPath(lang, "exam")} className={`${BTN_SECONDARY} self-start`}>
      <ArrowLeft size={16} aria-hidden="true" />
      {g.modes.exam.name}
    </Link>
  )

  if (startError)
    return (
      <main className="mx-auto flex w-full max-w-3xl flex-col gap-4 px-4 py-6">
        {back}
        <ServerErrorCard error={startError} onRetry={() => setStartId((r) => ({ ...r, tries: r.tries + 1 }))} />
      </main>
    )
  if (!opened)
    return (
      <main className="mx-auto w-full max-w-3xl px-4 py-6">
        <p role="status" className={TEXT_MUTED}>
          {g.loading}
        </p>
      </main>
    )

  const { attempt, questions } = opened
  const done = questions.filter((q) => answers[q.questionId] !== undefined).length

  return (
    <main className="mx-auto flex w-full max-w-3xl flex-col gap-4 px-4 py-6">
      <header className="sticky top-0 z-10 flex flex-wrap items-center gap-3 border-b border-[var(--g-line)] bg-[var(--g-bg)] py-3">
        {back}
        <h1 className={`min-w-0 flex-1 truncate font-bold ${TEXT_STRONG}`}>{attempt.examTitleVi}</h1>
        <span className="g-tag">{mode === "practice" ? s.practice : s.real}</span>
        {timed && (
          <span role="timer" className="g-tag tabular-nums" aria-label={fmt(s.timeLeft, { t: clock(left) })}>
            <Timer size={16} aria-hidden="true" />
            {clock(left)}
          </span>
        )}
      </header>

      {result ? (
        <Result lang={lang} result={result} questions={questions} />
      ) : (
        <>
          <ol className="flex flex-col gap-3">
            {questions.map((q, i) => {
              const fb = checked[q.questionId]
              const chosen = answers[q.questionId]
              return (
                <li key={q.questionId} className="flex flex-col gap-2">
                  {q.first && (
                    <div className="mt-2">
                      <h2 className={`font-bold ${TEXT_STRONG}`}>{q.part.title}</h2>
                      {q.part.instructionVi && <p className={`text-sm ${TEXT_MUTED}`}>{q.part.instructionVi}</p>}
                      {q.part.passage && (
                        <p className={`${PANEL} mt-2 whitespace-pre-line p-4`} lang={lang}>
                          {q.part.passage}
                        </p>
                      )}
                    </div>
                  )}
                  <fieldset className={`${PANEL} flex flex-col gap-2 p-4`}>
                    <legend className={`font-semibold ${TEXT_STRONG}`} lang={lang}>
                      {i + 1}. {q.prompt}
                    </legend>
                    {q.options ? (
                      <div className="grid gap-2 sm:grid-cols-2">
                        {q.options.map((o) => {
                          const picked = chosen?.optionId === o.id
                          const state =
                            fb && picked ? (fb.correct ? OPTION_OK : OPTION_BAD) : picked ? OPTION_SELECTED : ""
                          return (
                            <button
                              key={o.id}
                              type="button"
                              aria-pressed={picked}
                              disabled={Boolean(fb)}
                              onClick={() => answer(q, { optionId: o.id })}
                              className={`${OPTION_BASE} ${state}`}
                              lang={lang}
                            >
                              {o.text}
                            </button>
                          )
                        })}
                      </div>
                    ) : (
                      <form
                        className="flex gap-2"
                        onSubmit={(e) => {
                          e.preventDefault()
                          if (texts[q.questionId]?.trim()) answer(q, { text: texts[q.questionId].trim() })
                        }}
                      >
                        <input
                          value={texts[q.questionId] || ""}
                          onChange={(e) => setTexts((t) => ({ ...t, [q.questionId]: e.target.value }))}
                          disabled={Boolean(fb)}
                          aria-label={fmt(s.answerFor, { n: i + 1 })}
                          lang={lang}
                          className={INPUT}
                        />
                        <button type="submit" className={BTN_SECONDARY} disabled={Boolean(fb)}>
                          {s.save}
                        </button>
                      </form>
                    )}
                    {fb && (
                      <p role="status" className="text-sm">
                        <b>{fb.correct ? s.right : s.wrong}</b>
                        {fb.correctAnswer != null && ` · ${fmt(s.answerIs, { a: fb.correctAnswer })}`}
                        {fb.explanationVi && <span className={`block ${TEXT_MUTED}`}>{fb.explanationVi}</span>}
                      </p>
                    )}
                  </fieldset>
                </li>
              )
            })}
          </ol>
          {failed && (
            <section role="alert" className={`${PANEL} flex flex-col items-start gap-3 p-4`}>
              <p className="text-sm">
                {serverErrorKind(failed.error) === "offline" ? x.serverOffline : x.serverFailed}
              </p>
              <button type="button" className={BTN_SECONDARY} onClick={failed.retry}>
                {x.retry}
              </button>
            </section>
          )}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className={`text-sm ${TEXT_MUTED}`}>{fmt(s.progress, { n: done, total: questions.length })}</span>
            <button type="button" className={BTN_PRIMARY} onClick={submit} disabled={sending} aria-busy={sending}>
              {sending ? x.sending : s.submit}
            </button>
          </div>
        </>
      )}
    </main>
  )
}

export default ServerExamRoomPage

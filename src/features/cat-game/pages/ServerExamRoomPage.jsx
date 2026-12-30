import React, { useEffect, useState } from "react"
import { Link, useParams, useSearchParams } from "react-router-dom"
import { ArrowLeft, Square, Timer, Volume2 } from "lucide-react"
import { useAnswerExamMutation, useGetExamsQuery, useStartExamMutation, useSubmitExamMutation } from "../api/catGameApi"
import { fmt } from "../i18n"
import useLearnText from "../hooks/useLearnText"
import useTicker from "../hooks/useTicker"
import useExamAudio from "../hooks/useExamAudio"
import useCatGameDispatch from "../context/useCatGameDispatch"
import { learnPath } from "../utils/catGamePaths"
import { newRequestId, sendOnce, serverErrorKind } from "../utils/catGameServer"
import { errorCodeOf } from "../hooks/useSoloGame"
import { clock } from "../utils/escapeGame"
import { shuffle } from "../utils/random"
import { audioSteps, questionsOf } from "../utils/serverExam"
import ServerErrorCard from "../components/ServerErrorCard"
import ServerExamTicket from "../components/exam/ServerExamTicket"
import ServerExamQuestion from "../components/exam/ServerExamQuestion"
import ServerExamResult from "../components/exam/ServerExamResult"
import { BTN_PRIMARY, BTN_SECONDARY, PANEL, TEXT_MUTED, TEXT_STRONG } from "../components/ui"

/** Nút đọc kịch bản phần nghe. Thi thật chỉ nghe một lần (`playOnce`); luyện tập nghe lại được và xem lời thoại. */
const PartAudio = ({ part, partKey, audio, played, onPlayed, playOnce, lang }) => {
  const s = useLearnText().exam.server
  const steps = audioSteps(part)
  if (!steps.length) return null
  const mine = audio.playing && audio.key === partKey
  const used = playOnce && played
  return (
    <div className="mt-2 flex flex-col gap-2">
      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          className={BTN_SECONDARY}
          disabled={used && !mine}
          onClick={() => (mine ? audio.stop() : audio.start(partKey, steps).then(onPlayed))}
        >
          {mine ? <Square size={16} aria-hidden="true" /> : <Volume2 size={16} aria-hidden="true" />}
          {mine ? s.audioStop : s.audioPlay}
        </button>
        <span className={`text-sm ${TEXT_MUTED}`}>{used ? s.audioUsed : playOnce ? s.audioOnce : s.audioAgain}</span>
      </div>
      {!playOnce && (
        <details className="text-sm">
          <summary className="cursor-pointer font-semibold">{s.script}</summary>
          <p className={`${PANEL} mt-2 whitespace-pre-line p-3`} lang={lang}>
            {steps.map((x) => x.text).join("\n")}
          </p>
        </details>
      )}
    </div>
  )
}

/** Thêm khoá phần đang phát cho useExamAudio, để mỗi phần biết audio đang đọc có phải của mình không. */
const usePartAudio = (lang) => {
  const audio = useExamAudio(lang)
  const [key, setKey] = useState(null)
  return {
    ...audio,
    key,
    start: (partKey, steps) => {
      setKey(partKey)
      return audio.play(steps)
    },
  }
}

/**
 * /:lang/game/play/exam-server/:examId/:setNo — làm một đề thi thử có lưu (POST /v1/exams/*).
 * Vào trang là phiếu dự thi: tên, phần thi, chế độ (`?mode=practice` chọn sẵn luyện tập). Luyện tập thì không giới hạn
 * giờ và chấm từng câu ngay; thi thật thì server tính giờ, chỉ chấm khi nộp, hết giờ thì server tự nộp. Mỗi câu trả lời
 * là gửi lên server để lưu. Đáp án đúng của seed luôn là "a" nên thứ tự đáp án được xáo một lần khi mở đề.
 */
const ServerExamRoomPage = () => {
  const { lang, examId, setNo } = useParams()
  const [params] = useSearchParams()
  const g = useLearnText()
  const ex = g.exam
  const s = ex.server
  const x = g.exercise
  const dispatch = useCatGameDispatch()
  const exams = useGetExamsQuery({ lang })
  const [startExam] = useStartExamMutation()
  const [answerExam] = useAnswerExamMutation()
  const [submitExam] = useSubmitExamMutation()
  const [ticket, setTicket] = useState(null)
  const [opened, setOpened] = useState(null)
  const [startError, setStartError] = useState(null)
  const [answers, setAnswers] = useState({})
  const [essays, setEssays] = useState({})
  const [checked, setChecked] = useState({})
  const [played, setPlayed] = useState({})
  const [failed, setFailed] = useState(null)
  const [submitId] = useState(newRequestId)
  const [sending, setSending] = useState(false)
  const [result, setResult] = useState(null)
  const [now, setNow] = useState(() => Date.now())
  const audio = usePartAudio(lang)

  useEffect(() => {
    if (!ticket) return undefined
    let live = true
    const { id, sectionIds, candidateName, mode } = ticket
    sendOnce(id, () =>
      startExam({ examId, setNo: Number(setNo), mode, sectionIds, candidateName, clientRequestId: id }).unwrap(),
    )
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
  }, [examId, setNo, ticket, startExam])

  const submit = () => {
    if (sending || result || !opened) return
    audio.stop()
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

  const practice = opened?.attempt.mode === "practice"
  const answer = (q, value) => {
    if (result || checked[q.questionId]) return
    setAnswers((a) => ({ ...a, [q.questionId]: value }))
    setFailed(null)
    answerExam({ attemptId: opened.attempt.attemptId, questionId: q.questionId, answer: value })
      .unwrap()
      .then((res) => practice && setChecked((c) => ({ ...c, [q.questionId]: res })))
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
  const page = (children) => <main className="mx-auto flex w-full max-w-4xl flex-col gap-4 px-4 py-6">{children}</main>

  if (startError || exams.isError)
    return page(
      <>
        {back}
        <ServerErrorCard
          error={startError || exams.error}
          onRetry={startError ? () => setTicket((t) => ({ ...t })) : exams.refetch}
        />
      </>,
    )

  if (!ticket) {
    const exam = exams.data?.items.find((e) => e.examId === examId)
    const set = exam?.sets.find((x) => x.setNumber === Number(setNo))
    if (exams.isLoading)
      return page(
        <p role="status" className={TEXT_MUTED}>
          {g.loading}
        </p>,
      )
    if (!set)
      return page(
        <>
          {back}
          <p className={`${PANEL} p-6`}>{s.notFound}</p>
        </>,
      )
    return page(
      <>
        {back}
        <ServerExamTicket
          exam={exam}
          set={set}
          mode={params.get("mode") === "practice" ? "practice" : "real"}
          onStart={(opts) => setTicket({ ...opts, id: newRequestId() })}
        />
      </>,
    )
  }

  if (!opened)
    return page(
      <p role="status" className={TEXT_MUTED}>
        {g.loading}
      </p>,
    )

  const { attempt, questions } = opened
  const done = questions.filter((q) => answers[q.questionId] !== undefined).length

  return page(
    <>
      <header className="sticky top-0 z-10 flex flex-wrap items-center gap-3 border-b border-[var(--g-line)] bg-[var(--g-bg)] py-3">
        {back}
        <div className="min-w-0 flex-1">
          <h1 className={`truncate font-bold ${TEXT_STRONG}`}>{attempt.examTitleVi}</h1>
          <p className={`truncate text-xs ${TEXT_MUTED}`}>
            {fmt(s.candidate, { no: attempt.candidateNo, name: attempt.candidateName || s.noName })}
          </p>
        </div>
        <span className="g-tag">{practice ? s.practice : s.real}</span>
        {timed && (
          <span role="timer" className="g-tag tabular-nums" aria-label={fmt(s.timeLeft, { t: clock(left) })}>
            <Timer size={16} aria-hidden="true" />
            {clock(left)}
          </span>
        )}
      </header>

      {result ? (
        <ServerExamResult lang={lang} result={result} questions={questions} mine={answers} />
      ) : (
        <>
          <ol className="flex flex-col gap-3">
            {questions.map((q, i) => (
              <li key={q.questionId} className="flex flex-col gap-2">
                {q.first && (
                  <div className="mt-2">
                    <h2 className={`font-bold ${TEXT_STRONG}`}>{q.part.title}</h2>
                    {q.part.instructionVi && <p className={`text-sm ${TEXT_MUTED}`}>{q.part.instructionVi}</p>}
                    <PartAudio
                      part={q.part}
                      partKey={q.partKey}
                      audio={audio}
                      played={played[q.partKey]}
                      onPlayed={() => setPlayed((p) => ({ ...p, [q.partKey]: true }))}
                      playOnce={attempt.playOnce}
                      lang={lang}
                    />
                    {q.part.passage && (
                      <p className={`${PANEL} mt-2 whitespace-pre-line p-4`} lang={lang}>
                        {q.part.passage}
                      </p>
                    )}
                  </div>
                )}
                <ServerExamQuestion
                  q={q}
                  n={i + 1}
                  lang={lang}
                  answer={answers[q.questionId]}
                  fb={checked[q.questionId]}
                  text={essays[q.questionId] || ""}
                  setText={(t) => setEssays((e) => ({ ...e, [q.questionId]: t }))}
                  onSend={(value) => answer(q, value)}
                  locked={sending}
                  playing={audio.playing && audio.qid === q.questionId}
                />
              </li>
            ))}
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
    </>,
  )
}

export default ServerExamRoomPage

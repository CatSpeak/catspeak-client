import React, { useCallback, useEffect, useMemo, useState } from "react"
import { Link } from "react-router-dom"
import { CheckCircle2, CloudOff, X, XCircle } from "lucide-react"
import QuestionView from "./QuestionView"
import ExerciseResult from "./ExerciseResult"
import NoLivesPanel from "./NoLivesPanel"
import { gradeItem, isAnswerReady, prepareItem } from "../../utils/grade"
import useLearnText from "../../hooks/useLearnText"
import { fmt } from "../../i18n"
import { BTN_PRIMARY, PANEL, TEXT_MUTED, TEXT_STRONG } from "../ui"
import useCatGameState from "../../context/useCatGameState"
import useCatGameDispatch from "../../context/useCatGameDispatch"
import useSfx from "../../hooks/useSfx"
import { learnPath } from "../../utils/catGamePaths"
import { serverErrorKind } from "../../utils/catGameServer"

const CHOICE_TYPES = new Set(["mc", "fill", "ls", "rd"])
/** Câu chọn bằng các ô bấm, cần Enter để bấm ô đang focus. */
const TILE_TYPES = new Set(["match", "order"])
/** Bài mất tim khi sai (BR-003). Bài chủ đề học tự do, không mất tim. */
const LIFE_KINDS = new Set(["lesson", "test"])
/** Gửi lại câu đã xếp hàng khi mất mạng, như mobile. */
const RESEND_MS = 10000

/** Câu trả lời của người học để hiện lại trong danh sách câu sai. */
const describeAnswer = (item, answer, g) => {
  const { q } = item
  if (answer.skipped) return g.exercise.skipped
  if (CHOICE_TYPES.has(q.t)) return q.o[answer.sel] ?? ""
  if (q.t === "tf") return answer.sel ? g.exercise.true : g.exercise.false
  if (q.t === "order") return (answer.picked || []).map((k) => item.tokens[k]).join(" ")
  if (q.t === "match")
    return Object.entries(answer.pairs || {})
      .map(([l, r]) => `${q.p[l][0]} = ${q.p[r][1]}`)
      .join(" · ")
  return answer.text || ""
}

const describeCorrect = (item, graded, g) =>
  item.q.t === "tf" ? (graded.answer ? g.exercise.true : g.exercise.false) : graded.answer

/**
 * Một lượt làm bài, toàn màn hình trong CatGamePlayLayout. Bố cục cho web:
 * thanh trên (thoát, tiêu đề, tiến độ) → thẻ câu hỏi giữa trang (max-w-3xl) → chân trang dính đáy
 * với nhận xét và nút Kiểm tra / Tiếp tục. Phím 1–4 chọn đáp án, Enter để kiểm tra hoặc đi tiếp.
 * `progress` ({ kind, key, level, unitCount }) nối kết quả vào state game: chấm từng câu (XP, tim)
 * và khi xong bài (cá, bài đã xong, lên cấp). Không có `progress` thì chỉ chấm trong phiên.
 *
 * `server` thay cách chấm ở client bằng server (bài của Lộ trình khi đã nối API):
 *   grade(item, answer) → Promise<kết quả như gradeItem | null>. null là chưa chấm (Challenge nộp cả bài một lần):
 *     câu đó vào danh sách và đi tiếp, không hiện đúng sai.
 *   finish(log) → Promise<log mới | undefined>. Gọi khi xong câu cuối; trả log mới nếu server chấm lúc nộp bài.
 * Hai hàm tự ghi vào state game, nên Run không dispatch "answer" và "lessonFinished" nữa.
 * Lỗi mạng hoặc lỗi server thì giữ nguyên câu trả lời, hiện thông báo và cho bấm lại.
 * Lưu nháp khi mất mạng (Lộ trình server, như mobile):
 *   grade trả `{ queued: true }`: câu được xếp hàng, chưa chấm; người học làm tiếp câu sau.
 *   sync(itemOf) → Promise<{ results[{ id, result }], offline?, restart?, noLives? }>: gửi các câu đã xếp hàng theo
 *   thứ tự. Chạy 10 giây một lần và khi trình duyệt có mạng lại, và trước khi nộp bài.
 *   onLog(log): gọi mỗi khi log đổi, để lưu nháp.
 * `initialLog` là log của nháp đã mở lại: làm tiếp từ câu chưa trả lời, hết câu thì chỉ còn nộp bài.
 */
export const Run = ({ questions, lang, title, exitTo, onRetry, progress, server, initialLog }) => {
  const sfx = useSfx()
  const g = useLearnText()
  const dispatch = useCatGameDispatch()
  const { lives } = useCatGameState()
  const outOfLives = Boolean(progress) && LIFE_KINDS.has(progress.kind) && lives <= 0
  const items = useMemo(() => questions.map((q) => prepareItem(q)), [questions])
  const [index, setIndex] = useState(() => Math.min(initialLog?.length || 0, questions.length - 1))
  const [answer, setAnswer] = useState({})
  const [graded, setGraded] = useState(null)
  const [log, setLog] = useState(() => initialLog || [])
  const [startedAt] = useState(() => Date.now())
  const [finishedAt, setFinishedAt] = useState(null)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState(null)
  // Đã trả lời hết, đang nộp bài (hoặc nộp lỗi và chờ bấm lại).
  const [ending, setEnding] = useState(() => (initialLog?.length || 0) >= questions.length)
  const sync = server?.sync
  const onLog = server?.onLog
  const queuedCount = log.filter((x) => x.queued).length

  const item = items[index]
  const ready = item && isAnswerReady(item, answer)
  const isLast = index === items.length - 1

  /** Ghi kết quả server vừa chấm vào các câu đã xếp hàng. */
  const merge = useCallback(
    (logNow, results) => {
      const byId = new Map(results.map((r) => [r.id, r.result]))
      return logNow.map((e) => {
        const r = e.queued && byId.get(e.id)
        if (!r) return e
        const it = items.find((x) => x.q.id === e.id)
        return { ...e, ok: r.ok, correct: describeCorrect(it, r, g), pending: false, queued: false }
      })
    },
    [items, g],
  )
  const itemOf = useCallback((id) => items.find((x) => x.q.id === id), [items])

  useEffect(() => {
    onLog?.(log)
  }, [onLog, log])

  useEffect(() => {
    if (!sync || !queuedCount) return undefined
    const resend = () =>
      sync(itemOf)
        .then((r) => {
          if (r.restart) onRetry()
          else setLog((prev) => merge(prev, r.results))
        })
        .catch(() => {})
    const timer = setInterval(resend, RESEND_MS)
    window.addEventListener("online", resend)
    return () => {
      clearInterval(timer)
      window.removeEventListener("online", resend)
    }
  }, [sync, queuedCount, itemOf, merge, onRetry])

  const finish = useCallback(
    async (finalLog) => {
      const end = Date.now()
      if (server) {
        setEnding(true)
        setPending(true)
        setError(null)
        try {
          let logNow = finalLog
          if (sync && finalLog.some((x) => x.queued)) {
            const r = await sync(itemOf)
            if (r.restart) {
              onRetry()
              return
            }
            logNow = merge(finalLog, r.results)
            setLog(logNow)
            if (r.offline) {
              setError("offline")
              return
            }
            // Hết tim giữa lúc gửi: màn hết tim thay chỗ, không nộp bài.
            if (r.noLives) return
          }
          const updated = await server.finish(logNow)
          if (updated) setLog(updated)
        } catch (e) {
          setError(serverErrorKind(e))
          return
        } finally {
          setPending(false)
        }
      } else if (progress) {
        const wrong = finalLog.filter((x) => !x.ok).length
        dispatch({
          type: "lessonFinished",
          lang,
          ...progress,
          ok: finalLog.length - wrong,
          total: items.length,
          answered: finalLog.length,
          avgMs: (end - startedAt) / finalLog.length,
        })
      }
      setFinishedAt(end)
      sfx("complete")
    },
    [server, sync, itemOf, merge, onRetry, progress, dispatch, lang, items.length, startedAt, sfx],
  )

  /** Sang câu sau, hoặc nộp bài khi đã hết câu hay bị dừng. */
  const advance = useCallback(
    (logNow) => {
      // Thi nhảy unit: sai quá `maxWrong` câu là dừng bài ngay (JMAX của prototype).
      const wrong = logNow.filter((x) => !x.ok && !x.pending).length
      const stopped = progress?.maxWrong !== undefined && wrong > progress.maxWrong
      if (isLast || stopped) {
        finish(logNow)
        return
      }
      setIndex((i) => i + 1)
      setAnswer({})
      setGraded(null)
    },
    [progress, isLast, finish],
  )

  /** Chấm câu trả lời `ans`: câu hiện tại, hoặc `{ skipped: true }` khi bỏ qua câu nói (chỉ có ở server). */
  const submit = useCallback(
    async (ans) => {
      if (graded || pending) return
      let result
      if (server) {
        setPending(true)
        setError(null)
        try {
          result = await server.grade(item, ans)
        } catch (e) {
          setError(serverErrorKind(e))
          return
        } finally {
          setPending(false)
        }
      } else {
        result = gradeItem(item, ans, lang)
        if (progress) dispatch({ type: "answer", lang, kind: progress.kind, correct: result.ok, question: item.q })
      }
      const entry = {
        id: item.q.id,
        group: item.q.group,
        prompt: item.q.q || item.q.say || g.exercise.prompts[item.q.t],
        yours: describeAnswer(item, ans, g),
      }
      if (result === null || result?.queued) {
        const logNow = [...log, { ...entry, ok: false, pending: true, correct: "", ...(result && { queued: true }) }]
        setLog(logNow)
        advance(logNow)
        return
      }
      setGraded(result)
      if (!result.skipped) sfx(result.ok ? "correct" : "wrong")
      setLog((prev) => [...prev, { ...entry, ok: result.ok, correct: describeCorrect(item, result, g) }])
    },
    [graded, pending, server, item, lang, g, progress, dispatch, log, advance, sfx],
  )

  const check = useCallback(() => {
    if (ready) submit(answer)
  }, [ready, submit, answer])

  const skip = useCallback(() => {
    setAnswer({ skipped: true })
    submit({ skipped: true })
  }, [submit])

  const next = useCallback(() => {
    if (pending) return
    if (ending) {
      finish(log)
      return
    }
    if (!graded) return
    // Hết tim giữa bài: bỏ câu đang hiện, màn NoLivesPanel thay chỗ (không tính là xong bài).
    if (outOfLives) {
      setGraded(null)
      return
    }
    advance(log)
  }, [pending, ending, graded, outOfLives, finish, log, advance])

  useEffect(() => {
    if (finishedAt || (outOfLives && !graded)) return undefined
    const onKey = (e) => {
      if (e.altKey || e.ctrlKey || e.metaKey) return
      const typing = e.target instanceof HTMLElement && /^(INPUT|TEXTAREA)$/.test(e.target.tagName)
      // Nối từ và xếp câu chọn bằng nút: Enter trên một ô phải bấm ô đó, không phải Kiểm tra.
      const onTile =
        !graded && TILE_TYPES.has(item?.q.t) && e.target instanceof HTMLElement && e.target.closest("main button")
      if (e.key === "Enter" && onTile) return
      if (e.key === "Enter") {
        e.preventDefault()
        if (graded || ending) next()
        else check()
        return
      }
      if (typing || graded || !item) return
      const n = Number(e.key)
      if (!Number.isInteger(n) || n < 1) return
      if (CHOICE_TYPES.has(item.q.t) && item.order[n - 1] !== undefined) setAnswer({ sel: item.order[n - 1] })
      if (item.q.t === "tf" && n <= 2) setAnswer({ sel: n === 1 })
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [item, graded, ending, check, next, finishedAt, outOfLives])

  if (finishedAt) {
    return (
      <ExerciseResult
        title={title}
        log={log}
        seconds={Math.round((finishedAt - startedAt) / 1000)}
        exitTo={exitTo}
        onRetry={onRetry}
        progress={progress}
      />
    )
  }

  if (outOfLives && !graded) return <NoLivesPanel backTo={learnPath(lang)} />

  const pct = Math.round((index / items.length) * 100)
  // Server chỉ gửi đáp án đúng và lời giải sau khi chấm: ghép vào câu hỏi để tô màu đáp án.
  const shown = graded?.reveal ? { ...item, q: { ...item.q, ...graded.reveal } } : item
  const explain = graded && shown.q.ex

  return (
    <div className="flex min-h-dvh flex-col bg-[var(--g-bg)]">
      <header className="sticky top-0 z-10 border-b border-[var(--g-line)] bg-[var(--g-bg)] backdrop-blur">
        <div className="mx-auto flex h-16 max-w-5xl items-center gap-4 px-4 lg:px-8">
          <Link
            to={exitTo}
            aria-label={g.exercise.exit}
            className="flex size-10 shrink-0 items-center justify-center rounded-full text-[var(--g-muted)] hover:bg-[var(--g-chip)]"
          >
            <X size={22} aria-hidden="true" />
          </Link>
          <div className="min-w-0 flex-1">
            <div className="flex items-baseline justify-between gap-3">
              <h1 className={`truncate text-sm font-semibold ${TEXT_STRONG}`}>{title}</h1>
              <p className={`shrink-0 text-xs ${TEXT_MUTED}`}>
                {fmt(g.exercise.progress, { current: index + 1, total: items.length })}
              </p>
            </div>
            <div
              className="g-bar is-lesson mt-2"
              role="progressbar"
              aria-label={title}
              aria-valuenow={pct}
              aria-valuemin={0}
              aria-valuemax={100}
            >
              <i style={{ width: `${pct}%` }} />
            </div>
          </div>
        </div>
      </header>

      <main className="flex-1 px-4 py-8 lg:py-12">
        <div className={`${PANEL} mx-auto w-full max-w-3xl p-6 lg:p-10`}>
          <p className={`mb-5 text-xs font-semibold uppercase tracking-wide ${TEXT_MUTED}`}>
            {g.exercise.prompts[item.q.t]}
          </p>
          <QuestionView
            key={index}
            item={shown}
            lang={lang}
            answer={answer}
            onAnswer={setAnswer}
            onSkip={server && item.q.t === "sr" ? skip : undefined}
            checked={Boolean(graded) || ending}
          />
        </div>
        <p className={`mx-auto mt-4 hidden max-w-3xl text-center text-xs lg:block ${TEXT_MUTED}`}>
          {g.exercise.shortcuts}
        </p>
      </main>

      <footer
        className={`g-feedback sticky bottom-0 ${graded && !graded.skipped ? (graded.ok ? "is-ok" : "is-no") : ""}`}
      >
        <div
          className="mx-auto flex max-w-3xl flex-col gap-3 px-4 py-4 sm:flex-row sm:items-center sm:justify-between"
          aria-live="polite"
        >
          <div className="min-w-0">
            {graded?.skipped && <p className="g-feedback-title text-base font-bold">{g.exercise.skippedNote}</p>}
            {graded && !graded.skipped && (
              <>
                <p className="g-feedback-title flex items-center gap-2 text-base font-bold">
                  {graded.ok ? <CheckCircle2 size={20} aria-hidden="true" /> : <XCircle size={20} aria-hidden="true" />}
                  {graded.ok ? g.exercise.correct : g.exercise.wrong}
                  {graded.score !== undefined && (
                    <span className="text-sm font-medium">
                      · {fmt(g.exercise.similarity, { pct: Math.round(graded.score * 100) })}
                    </span>
                  )}
                </p>
                {!graded.ok && (
                  <p className={`mt-1 text-sm ${TEXT_STRONG}`}>
                    {fmt(g.exercise.answerIs, { answer: describeCorrect(item, graded, g) })}
                  </p>
                )}
                {explain && <p className={`mt-1 text-sm ${TEXT_MUTED}`}>{explain}</p>}
              </>
            )}
            {!graded && !error && (queuedCount > 0 || log.length === initialLog?.length) && (
              <p className="g-feedback-title flex items-center gap-2 text-sm font-bold">
                <CloudOff size={18} aria-hidden="true" />
                {queuedCount > 0 && !ending ? fmt(g.exercise.draftQueued, { n: queuedCount }) : g.exercise.draftResumed}
              </p>
            )}
            {error && (
              <p role="alert" className={`mt-1 text-sm font-semibold ${TEXT_STRONG}`}>
                {error === "offline"
                  ? sync
                    ? g.exercise.draftSaved
                    : g.exercise.serverOffline
                  : g.exercise.serverFailed}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={graded || ending ? next : check}
            disabled={pending || (!graded && !ending && !ready)}
            aria-busy={pending}
            className={`${BTN_PRIMARY} sm:min-w-40`}
          >
            {pending
              ? g.exercise.sending
              : ending
                ? error
                  ? g.exercise.retry
                  : g.exercise.finish
                : graded
                  ? isLast
                    ? g.exercise.finish
                    : g.exercise.next
                  : error
                    ? g.exercise.retry
                    : g.exercise.check}
          </button>
        </div>
      </footer>
    </div>
  )
}

/**
 * Bọc `Run` để "Làm lại" bắt đầu lượt mới (xáo lại đáp án). `makeQuestions` được gọi mỗi lượt,
 * nên bài tổng kết có bộ câu mới mỗi lần làm.
 */
const ExerciseSession = ({ makeQuestions, lang, title, exitTo, progress }) => {
  const [run, setRun] = useState(0)
  const questions = useMemo(() => makeQuestions(), [makeQuestions, run]) // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <Run
      key={run}
      questions={questions}
      lang={lang}
      title={title}
      exitTo={exitTo}
      progress={progress}
      onRetry={() => setRun((r) => r + 1)}
    />
  )
}

export default ExerciseSession

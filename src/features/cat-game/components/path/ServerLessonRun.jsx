import React, { useCallback, useEffect, useMemo, useRef } from "react"
import { useSelector } from "react-redux"
import { Navigate } from "react-router-dom"
import { selectCurrentUser } from "@/store/slices/authSlice"
import { fmt } from "../../i18n"
import useLearnText from "../../hooks/useLearnText"
import useServerPathLesson from "../../hooks/useServerPathLesson"
import useCatGameDispatch from "../../context/useCatGameDispatch"
import {
  useAnswerLessonMutation,
  useCompleteLessonMutation,
  useGetUnitHandbookQuery,
  useStartLessonMutation,
} from "../../api/catGameApi"
import { learnPath } from "../../utils/catGamePaths"
import { lessonKey, unitTestKey } from "../../utils/catGameState"
import { newRequestId, serverErrorKind } from "../../utils/catGameServer"
import { clearLessonDraft, loadLessonDraft, saveLessonDraft } from "../../utils/lessonDraft"
import { toAnswer, toGraded } from "../../utils/serverExercise"
import LoadState from "../LoadState"
import ServerErrorCard from "../ServerErrorCard"
import ServerExerciseSession from "../exercises/ServerExerciseSession"

/**
 * Một bài (0–7) hoặc bài tổng kết ("test", bài 9 ở server) của Lộ trình server, cho
 * /:lang/game/play/path/:level/:unit/:lesson. Server chấm từng câu và trừ tim; xong bài thì server tính XP, cá,
 * con dấu (complete), FE chỉ ghi lại để hiện màn kết quả.
 * Mất mạng thì câu trả lời được xếp hàng và lưu nháp trên máy (utils/lessonDraft.js), như mobile: người học làm tiếp,
 * có mạng thì gửi lại theo thứ tự. Mở lại bài có nháp thì làm tiếp đúng lượt đó. Server bỏ qua câu gửi trùng.
 */
const ServerLessonRun = ({ lang, level, unitIndex, lessonParam }) => {
  const g = useLearnText()
  const { path: p, curriculum: c } = g
  const dispatch = useCatGameDispatch()
  const { path, unit, lesson } = useServerPathLesson(lang, level, unitIndex, lessonParam)
  const handbook = useGetUnitHandbookQuery(unit?.unitId, { skip: !unit })
  const [startLesson] = useStartLessonMutation()
  const [answerLesson] = useAnswerLessonMutation()
  const [completeLesson] = useCompleteLessonMutation()
  const completeIds = useRef({})
  const accountId = useSelector(selectCurrentUser)?.accountId
  const session = useRef(null)
  const queue = useRef([])
  const logRef = useRef([])
  const syncing = useRef(null)
  const isTest = lessonParam === "test"
  const lessonId = lesson?.lessonId
  const back = `${learnPath(lang, "path", level)}?unit=${unitIndex}`

  const draft = useMemo(() => loadLessonDraft(accountId, lessonId), [accountId, lessonId])
  useEffect(() => {
    if (!draft) return
    session.current = draft.session
    queue.current = draft.pending
    logRef.current = draft.log
  }, [draft])

  const saveDraft = useCallback(
    () =>
      session.current &&
      saveLessonDraft(accountId, lessonId, { session: session.current, log: logRef.current, pending: queue.current }),
    [accountId, lessonId],
  )
  const onLog = useCallback(
    (log) => {
      logRef.current = log
      if (queue.current.length) saveDraft()
    },
    [saveDraft],
  )

  const start = useCallback(
    async (clientRequestId) => {
      const res = await startLesson({ lessonId, source: "path", clientRequestId }).unwrap()
      clearLessonDraft(accountId, lessonId)
      session.current = res
      queue.current = []
      logRef.current = []
      return res
    },
    [startLesson, lessonId, accountId],
  )
  const send = useCallback(
    async (attemptId, exerciseId, answer) => {
      try {
        const res = await answerLesson({ lessonId, attemptId, exerciseId, answer }).unwrap()
        if (res.hearts) dispatch({ type: "serverHearts", hearts: res.hearts.hearts })
        return res
      } catch (e) {
        if (e?.data?.errorCode === "GAME_NO_LIVES_LEFT") dispatch({ type: "serverHearts", hearts: 0 })
        throw e
      }
    },
    [answerLesson, lessonId, dispatch],
  )
  const grade = useCallback(
    async (attemptId, item, answer) => {
      const body = toAnswer(item, answer)
      // Còn câu chưa gửi được thì xếp hàng tiếp: server phải nhận câu trả lời đúng thứ tự.
      if (!queue.current.length) {
        try {
          return toGraded(item, await send(attemptId, item.q.id, body))
        } catch (e) {
          if (serverErrorKind(e) !== "offline") throw e
        }
      }
      queue.current = [...queue.current, { exerciseId: item.q.id, answer: body }]
      return { queued: true }
    },
    [send],
  )
  /** Gửi các câu đã xếp hàng theo thứ tự; chỉ một lần gửi chạy cùng lúc. */
  const sync = useCallback(
    (attemptId, itemOf) => {
      const run = async () => {
        const results = []
        while (queue.current.length) {
          const next = queue.current[0]
          try {
            const res = await send(attemptId, next.exerciseId, next.answer)
            queue.current = queue.current.slice(1)
            results.push({ id: next.exerciseId, result: toGraded(itemOf(next.exerciseId), res) })
          } catch (e) {
            if (serverErrorKind(e) === "offline") return { results, offline: true }
            const code = e?.data?.errorCode
            if (
              code !== "LEARN_ATTEMPT_COMPLETED" &&
              code !== "LEARN_ATTEMPT_NOT_FOUND" &&
              code !== "GAME_NO_LIVES_LEFT"
            )
              throw e
            queue.current = []
            clearLessonDraft(accountId, lessonId)
            // Lượt làm bài đã hết hạn ở server: làm lại từ câu 1.
            return code === "GAME_NO_LIVES_LEFT" ? { results, noLives: true } : { results, restart: true }
          }
        }
        clearLessonDraft(accountId, lessonId)
        return { results }
      }
      syncing.current ??= run().finally(() => {
        syncing.current = null
      })
      return syncing.current
    },
    [send, accountId, lessonId],
  )
  const key = isTest ? unitTestKey(level, unitIndex) : lessonKey(level, unitIndex, Number(lessonParam))
  const finish = useCallback(
    async (attemptId) => {
      completeIds.current[attemptId] = completeIds.current[attemptId] || newRequestId()
      let response
      try {
        response = await completeLesson({
          lessonId,
          attemptId,
          clientRequestId: completeIds.current[attemptId],
        }).unwrap()
      } catch (e) {
        // Đã trả lời hết mà chưa nộp được: giữ nháp để mở lại bài sau vẫn nộp tiếp.
        if (serverErrorKind(e) === "offline") saveDraft()
        throw e
      }
      clearLessonDraft(accountId, lessonId)
      dispatch({ type: "serverFinished", lang, kind: isTest ? "test" : "lesson", key, level, response })
    },
    [completeLesson, lessonId, dispatch, lang, isTest, key, level, saveDraft, accountId],
  )

  const unitLabel = fmt(p.unitLabel, { level, n: unitIndex + 1 })
  const nextUnit = path.data?.units.find((u) => u.unitNumber === unitIndex + 2)
  const words = handbook.data?.vocab?.length || 0
  const progress = useMemo(
    () =>
      isTest
        ? {
            kind: "test",
            key,
            level,
            info: unit && {
              label: unitLabel,
              name: unit.titleVi,
              words,
              grammar: unit.grammarTitle,
              next: nextUnit
                ? {
                    href: `${learnPath(lang, "path", level)}?unit=${unitIndex + 1}`,
                    label: `${fmt(p.unitLabel, { level, n: nextUnit.unitNumber })} · ${nextUnit.titleVi}`,
                  }
                : null,
              notebook: learnPath(lang, "path", level, unitIndex, "notebook"),
            },
          }
        : { kind: "lesson", key, level },
    [isTest, key, level, unit, unitLabel, words, nextUnit, lang, unitIndex, p.unitLabel],
  )

  if (!path.data) {
    return (
      <div className="grid min-h-dvh place-items-center p-6">
        {path.error ? (
          <ServerErrorCard
            error={path.error}
            onRetry={path.refetch}
            retrying={path.isFetching}
            backTo={back}
            backLabel={g.exercise.exit}
          />
        ) : (
          <LoadState />
        )}
      </div>
    )
  }
  if (!lesson || lesson.status === "locked") return <Navigate to={back} replace />

  const lessonName = isTest
    ? c.unitTest
    : `${fmt(c.lesson, { n: lesson.lessonNumber })} · ${c.skills[lesson.skill]} · ${c.focus[lesson.focus]}`

  return (
    <ServerExerciseSession
      key={lessonId}
      start={start}
      grade={grade}
      finish={finish}
      sync={sync}
      onLog={onLog}
      resume={draft && { session: draft.session, log: draft.log }}
      lang={lang}
      title={`${unitLabel} · ${unit.titleVi} — ${lessonName}`}
      exitTo={back}
      progress={progress}
    />
  )
}

export default ServerLessonRun

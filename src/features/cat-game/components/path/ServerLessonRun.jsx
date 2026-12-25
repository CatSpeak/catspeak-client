import React, { useCallback, useMemo, useRef } from "react"
import { Navigate } from "react-router-dom"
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
import { newRequestId } from "../../utils/catGameServer"
import { toAnswer, toGraded } from "../../utils/serverExercise"
import LoadState from "../LoadState"
import ServerErrorCard from "../ServerErrorCard"
import ServerExerciseSession from "../exercises/ServerExerciseSession"

/**
 * Một bài (0–7) hoặc bài tổng kết ("test", bài 9 ở server) của Lộ trình server, cho
 * /:lang/game/play/path/:level/:unit/:lesson. Server chấm từng câu và trừ tim; xong bài thì server tính XP, cá,
 * con dấu (complete), FE chỉ ghi lại để hiện màn kết quả.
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
  const isTest = lessonParam === "test"
  const lessonId = lesson?.lessonId
  const back = `${learnPath(lang, "path", level)}?unit=${unitIndex}`

  const start = useCallback(
    (clientRequestId) => startLesson({ lessonId, source: "path", clientRequestId }).unwrap(),
    [startLesson, lessonId],
  )
  const grade = useCallback(
    async (attemptId, item, answer) => {
      try {
        const res = await answerLesson({
          lessonId,
          attemptId,
          exerciseId: item.q.id,
          answer: toAnswer(item, answer),
        }).unwrap()
        if (res.hearts) dispatch({ type: "serverHearts", hearts: res.hearts.hearts })
        return toGraded(item, res)
      } catch (e) {
        if (e?.data?.errorCode === "GAME_NO_LIVES_LEFT") dispatch({ type: "serverHearts", hearts: 0 })
        throw e
      }
    },
    [answerLesson, lessonId, dispatch],
  )
  const key = isTest ? unitTestKey(level, unitIndex) : lessonKey(level, unitIndex, Number(lessonParam))
  const finish = useCallback(
    async (attemptId) => {
      completeIds.current[attemptId] = completeIds.current[attemptId] || newRequestId()
      const response = await completeLesson({
        lessonId,
        attemptId,
        clientRequestId: completeIds.current[attemptId],
      }).unwrap()
      dispatch({ type: "serverFinished", lang, kind: isTest ? "test" : "lesson", key, level, response })
    },
    [completeLesson, lessonId, dispatch, lang, isTest, key, level],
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
      lang={lang}
      title={`${unitLabel} · ${unit.titleVi} — ${lessonName}`}
      exitTo={back}
      progress={progress}
    />
  )
}

export default ServerLessonRun

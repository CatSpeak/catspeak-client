import React, { useCallback, useMemo, useRef } from "react"
import { Navigate } from "react-router-dom"
import useLearnText from "../../hooks/useLearnText"
import useCatGameDispatch from "../../context/useCatGameDispatch"
import {
  useAnswerLessonMutation,
  useCompleteLessonMutation,
  useGetTopicLessonsQuery,
  useStartLessonMutation,
} from "../../api/catGameApi"
import { learnPath } from "../../utils/catGamePaths"
import { topicLessonKey } from "../../utils/catGameState"
import { newRequestId } from "../../utils/catGameServer"
import { toAnswer, toGraded } from "../../utils/serverExercise"
import LoadState from "../LoadState"
import ServerErrorCard from "../ServerErrorCard"
import ServerExerciseSession from "../exercises/ServerExerciseSession"

/**
 * Một bài chủ đề ở server (/:lang/game/play/topics/:code/:lesson, `lesson` là vị trí trong danh sách bài).
 * Server chấm từng câu nhưng không trừ tim; xong bài thì complete cộng XP và cá (lần đầu).
 */
const ServerTopicRun = ({ lang, code, index }) => {
  const g = useLearnText()
  const dispatch = useCatGameDispatch()
  const topic = useGetTopicLessonsQuery({ code, lang })
  const [startLesson] = useStartLessonMutation()
  const [answerLesson] = useAnswerLessonMutation()
  const [completeLesson] = useCompleteLessonMutation()
  const completeIds = useRef({})
  const lesson = topic.data?.items?.[index] || null
  const lessonId = lesson?.lessonId
  const back = learnPath(lang, "topics", code)
  const key = topicLessonKey(code, index)

  const start = useCallback(
    (clientRequestId) => startLesson({ lessonId, source: "topic", clientRequestId }).unwrap(),
    [startLesson, lessonId],
  )
  const grade = useCallback(
    async (attemptId, item, answer) => {
      const res = await answerLesson({
        lessonId,
        attemptId,
        exerciseId: item.q.id,
        answer: toAnswer(item, answer),
      }).unwrap()
      return toGraded(item, res)
    },
    [answerLesson, lessonId],
  )
  const finish = useCallback(
    async (attemptId) => {
      completeIds.current[attemptId] = completeIds.current[attemptId] || newRequestId()
      const response = await completeLesson({
        lessonId,
        attemptId,
        clientRequestId: completeIds.current[attemptId],
      }).unwrap()
      dispatch({ type: "serverFinished", lang, kind: "topic", key, response })
    },
    [completeLesson, lessonId, dispatch, lang, key],
  )
  const progress = useMemo(() => ({ kind: "topic", key }), [key])

  if (!topic.data) {
    return (
      <div className="grid min-h-dvh place-items-center p-6">
        {topic.error ? (
          <ServerErrorCard
            error={topic.error}
            onRetry={topic.refetch}
            retrying={topic.isFetching}
            backTo={back}
            backLabel={g.exercise.exit}
          />
        ) : (
          <LoadState />
        )}
      </div>
    )
  }
  if (!lesson) return <Navigate to={back} replace />

  return (
    <ServerExerciseSession
      key={lessonId}
      start={start}
      grade={grade}
      finish={finish}
      lang={lang}
      title={`${topic.data.titleVi} — ${lesson.titleVi}`}
      exitTo={back}
      progress={progress}
    />
  )
}

export default ServerTopicRun

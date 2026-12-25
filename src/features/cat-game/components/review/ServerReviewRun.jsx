import React, { useCallback, useMemo, useRef } from "react"
import useLearnText from "../../hooks/useLearnText"
import useCatGameDispatch from "../../context/useCatGameDispatch"
import { useCompleteReviewChallengeMutation, useStartReviewChallengeMutation } from "../../api/catGameApi"
import { newRequestId } from "../../utils/catGameServer"
import { mergeSubmitted, toAnswer } from "../../utils/serverExercise"
import ServerExerciseSession from "../exercises/ServerExerciseSession"

/**
 * Review Challenge ở server: tối đa 5 mục sai nhiều nhất của Review Bank. Như Challenge, server chỉ chấm khi nộp cả
 * bài (complete); xong thì hồi 1 tim, mỗi câu đúng 5 XP, mục đúng 2 lần liên tiếp thì thành thạo.
 * Bank rỗng (422 VALIDATION_FAILED) thì quay về Review Bank.
 */
const ServerReviewRun = ({ lang, title, exitTo }) => {
  const x = useLearnText().exercise
  const dispatch = useCatGameDispatch()
  const [startReview] = useStartReviewChallengeMutation()
  const [completeReview] = useCompleteReviewChallengeMutation()
  const answers = useRef({})
  const completeIds = useRef({})

  const start = useCallback((clientRequestId) => startReview({ lang, clientRequestId }).unwrap(), [startReview, lang])
  const grade = useCallback(async (attemptId, item, answer) => {
    answers.current[attemptId] = [
      ...(answers.current[attemptId] || []),
      { exerciseId: item.q.id, answer: toAnswer(item, answer) },
    ]
    return null
  }, [])
  const finish = useCallback(
    async (attemptId, log) => {
      completeIds.current[attemptId] = completeIds.current[attemptId] || newRequestId()
      const response = await completeReview({
        attemptId,
        answers: answers.current[attemptId] || [],
        clientRequestId: completeIds.current[attemptId],
      }).unwrap()
      dispatch({ type: "serverFinished", lang, kind: "review", key: "review", response })
      return mergeSubmitted(log, response.answers, x)
    },
    [completeReview, dispatch, lang, x],
  )
  const progress = useMemo(() => ({ kind: "review", key: "review" }), [])

  return (
    <ServerExerciseSession
      start={start}
      grade={grade}
      finish={finish}
      lang={lang}
      title={title}
      exitTo={exitTo}
      progress={progress}
      leaveOn={["VALIDATION_FAILED"]}
    />
  )
}

export default ServerReviewRun

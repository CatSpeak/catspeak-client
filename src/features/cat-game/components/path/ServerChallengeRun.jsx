import React, { useCallback, useMemo, useRef } from "react"
import { fmt } from "../../i18n"
import useLearnText from "../../hooks/useLearnText"
import useCatGameDispatch from "../../context/useCatGameDispatch"
import { useStartChallengeMutation, useSubmitChallengeMutation } from "../../api/catGameApi"
import { learnPath } from "../../utils/catGamePaths"
import { newRequestId } from "../../utils/catGameServer"
import { mergeSubmitted, toAnswer } from "../../utils/serverExercise"
import ServerExerciseSession from "../exercises/ServerExerciseSession"

/**
 * Challenge lên cấp của Lộ trình server (/:lang/game/play/challenge/:level). Server chỉ chấm khi nộp cả bài
 * (challenges/submit), nên trong lúc làm không hiện đúng sai; nộp xong thì danh sách câu ở màn kết quả lấy đúng sai
 * và đáp án từ server. Từ 80% là lên cấp, 60–79% là "gần đạt" (FE cho chờ một ngày như bản không lưu).
 */
const ServerChallengeRun = ({ lang, level }) => {
  const g = useLearnText()
  const x = g.exercise
  const dispatch = useCatGameDispatch()
  const [startChallenge] = useStartChallengeMutation()
  const [submitChallenge] = useSubmitChallengeMutation()
  const answers = useRef({})
  const submitIds = useRef({})
  const key = `challenge:${level}`

  const start = useCallback(
    (clientRequestId) => startChallenge({ lang, targetLevel: level, clientRequestId }).unwrap(),
    [startChallenge, lang, level],
  )
  const grade = useCallback(async (attemptId, item, answer) => {
    answers.current[attemptId] = [
      ...(answers.current[attemptId] || []),
      { exerciseId: item.q.id, answer: toAnswer(item, answer) },
    ]
    return null
  }, [])
  const finish = useCallback(
    async (attemptId, log) => {
      submitIds.current[attemptId] = submitIds.current[attemptId] || newRequestId()
      const response = await submitChallenge({
        attemptId,
        answers: answers.current[attemptId] || [],
        clientRequestId: submitIds.current[attemptId],
      }).unwrap()
      dispatch({ type: "serverFinished", lang, kind: "challenge", key, level, response })
      return mergeSubmitted(log, response.answers, x)
    },
    [submitChallenge, dispatch, lang, key, level, x],
  )
  const progress = useMemo(() => ({ kind: "challenge", key, level }), [key, level])

  return (
    <ServerExerciseSession
      start={start}
      grade={grade}
      finish={finish}
      lang={lang}
      title={fmt(g.path.challenge.session, { level })}
      exitTo={learnPath(lang, "path", level)}
      progress={progress}
    />
  )
}

export default ServerChallengeRun

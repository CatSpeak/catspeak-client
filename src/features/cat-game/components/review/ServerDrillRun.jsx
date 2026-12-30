import React, { useCallback, useMemo, useRef } from "react"
import useLearnText from "../../hooks/useLearnText"
import useCatGameDispatch from "../../context/useCatGameDispatch"
import { useCompleteSkillDrillMutation, useLazyGetSkillDrillQuery } from "../../api/catGameApi"
import { practicePath } from "../../utils/catGamePaths"
import { newRequestId } from "../../utils/catGameServer"
import { mergeSubmitted, toAnswer } from "../../utils/serverExercise"
import ServerExerciseSession from "../exercises/ServerExerciseSession"

/**
 * Một bài Luyện kỹ năng của server (/:lang/game/play/practice/skill?drill=<id>). Server không mở phiên: lấy câu
 * (GET skill-drills/{id}) rồi nộp cả bài (POST skill-drills/{id}/complete), nên trong lúc làm không hiện đúng sai, nộp
 * xong thì màn kết quả lấy đúng sai và đáp án từ server như Challenge lên cấp. Mã lượt làm là clientRequestId của lượt.
 */
const ServerDrillRun = ({ lang, drillId, title }) => {
  const x = useLearnText().exercise
  const dispatch = useCatGameDispatch()
  const [getDrill] = useLazyGetSkillDrillQuery()
  const [completeDrill] = useCompleteSkillDrillMutation()
  const answers = useRef({})
  const submitIds = useRef({})

  const start = useCallback(
    async (clientRequestId) => {
      const drill = await getDrill(drillId).unwrap()
      return { attemptId: clientRequestId, exercises: drill.exercises || [] }
    },
    [getDrill, drillId],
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
      const response = await completeDrill({
        drillId,
        answers: answers.current[attemptId] || [],
        clientRequestId: submitIds.current[attemptId],
      }).unwrap()
      dispatch({ type: "serverFinished", lang, kind: "drill", key: `drill:${drillId}`, response })
      return mergeSubmitted(log, response.answers, x)
    },
    [completeDrill, dispatch, lang, drillId, x],
  )
  const progress = useMemo(() => ({ kind: "drill", key: `drill:${drillId}` }), [drillId])

  return (
    <ServerExerciseSession
      start={start}
      grade={grade}
      finish={finish}
      lang={lang}
      title={title}
      exitTo={practicePath(lang)}
      progress={progress}
    />
  )
}

export default ServerDrillRun

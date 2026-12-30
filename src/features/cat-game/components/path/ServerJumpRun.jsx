import React, { useCallback, useMemo, useRef } from "react"
import { Navigate } from "react-router-dom"
import { GAME_RULES } from "../../constants/catGame"
import { fmt } from "../../i18n"
import useLearnText from "../../hooks/useLearnText"
import useServerPathLesson from "../../hooks/useServerPathLesson"
import useCatGameDispatch from "../../context/useCatGameDispatch"
import { useStartJumpMutation, useSubmitJumpMutation } from "../../api/catGameApi"
import { learnPath } from "../../utils/catGamePaths"
import { toAnswer, toGraded } from "../../utils/serverExercise"
import LoadState from "../LoadState"
import ServerErrorCard from "../ServerErrorCard"
import ServerExerciseSession from "../exercises/ServerExerciseSession"

/**
 * Thi nhảy tới một unit còn khoá của Lộ trình server (/:lang/game/play/jump/:level/:unit). Server lấy tối đa 25 câu
 * từ các unit tới unit đích trong cùng cấp, chấm từng câu, sai quá 3 câu thì dừng. Đạt thì server mở unit đích;
 * server không cộng XP, cá cho bài này.
 */
const ServerJumpRun = ({ lang, level, unitIndex }) => {
  const g = useLearnText()
  const dispatch = useCatGameDispatch()
  const { path, unit } = useServerPathLesson(lang, level, unitIndex)
  const [startJump] = useStartJumpMutation()
  const [submitJump] = useSubmitJumpMutation()
  const status = useRef({})
  const unitId = unit?.unitId
  const back = `${learnPath(lang, "path", level)}?unit=${unitIndex}`
  const key = `jump:${level}:${unitIndex}`

  const start = useCallback((clientRequestId) => startJump({ unitId, clientRequestId }).unwrap(), [startJump, unitId])
  const grade = useCallback(
    async (attemptId, item, answer) => {
      const res = await submitJump({
        unitId,
        attemptId,
        exerciseId: item.q.id,
        answer: toAnswer(item, answer),
      }).unwrap()
      status.current[attemptId] = res.status
      return toGraded(item, res)
    },
    [submitJump, unitId],
  )
  const finish = useCallback(
    async (attemptId) => {
      dispatch({
        type: "serverFinished",
        lang,
        kind: "jump",
        key,
        level,
        passed: status.current[attemptId] === "passed",
      })
    },
    [dispatch, lang, key, level],
  )
  const progress = useMemo(
    () => ({ kind: "jump", key, level, unit: unitIndex, maxWrong: GAME_RULES.jump.maxWrong, continueTo: back }),
    [key, level, unitIndex, back],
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
  if (!unit || unit.status !== "locked" || !path.data.levelUnlocked) return <Navigate to={back} replace />

  return (
    <ServerExerciseSession
      key={unitId}
      start={start}
      grade={grade}
      finish={finish}
      lang={lang}
      title={fmt(g.path.jump.session, { level, n: unitIndex + 1 })}
      exitTo={back}
      progress={progress}
    />
  )
}

export default ServerJumpRun

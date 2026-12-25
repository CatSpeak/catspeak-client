import React, { useCallback, useMemo, useState } from "react"
import { Navigate, useParams } from "react-router-dom"
import { GAME_RULES } from "../constants/catGame"
import { fmt } from "../i18n"
import useLearnText from "../hooks/useLearnText"
import useLessonLookup from "../hooks/useLessonLookup"
import useCatGameState from "../context/useCatGameState"
import ExerciseSession from "../components/exercises/ExerciseSession"
import { learnPath } from "../utils/catGamePaths"
import { buildChallenge } from "../utils/curriculum"
import { challengeLevels } from "../utils/pathLocks"
import { isServerPath } from "../utils/catGameServer"
import ServerChallengeRun from "../components/path/ServerChallengeRun"

/**
 * /:lang/game/play/challenge/:level — Challenge lên cấp cao hơn (prototype: act "challenge", vChResult).
 * 8 câu của cả cấp mục tiêu, xoay vòng theo kỹ năng, không trừ tim. Chỉ vào được khi cấp cao hơn cấp đang học
 * và không trong thời gian chờ; điều kiện chụp lúc vào trang để màn kết quả không bị đá ra sau khi lên cấp.
 */
const ChallengePage = () => {
  const { lang, level } = useParams()
  const ch = useLearnText().path.challenge
  const state = useCatGameState()
  const lookup = useLessonLookup(lang)
  const [allowed] = useState(() => challengeLevels(state, lang).some((x) => x.level === level && !x.until))

  const makeQuestions = useCallback(() => {
    const units = lookup.unitsOf(level)
    return buildChallenge(
      units.map((_, i) => lookup.lessonsOf(level, i)),
      GAME_RULES.challenge.questions,
    )
  }, [lookup, level])
  const progress = useMemo(() => ({ kind: "challenge", key: `challenge:${level}`, level }), [level])

  if (!allowed) return <Navigate to={learnPath(lang, "path")} replace />
  // Lộ trình đã nối API: server lấy câu hỏi và chấm cả bài (components/path/ServerChallengeRun.jsx).
  if (isServerPath(state, lang)) return <ServerChallengeRun lang={lang} level={level} />
  if (!lookup.unitsOf(level).length) return <Navigate to={learnPath(lang, "path")} replace />

  return (
    <ExerciseSession
      makeQuestions={makeQuestions}
      lang={lang}
      title={fmt(ch.session, { level })}
      exitTo={learnPath(lang, "path", level)}
      progress={progress}
    />
  )
}

export default ChallengePage

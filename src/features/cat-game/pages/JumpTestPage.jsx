import React, { useCallback, useMemo, useState } from "react"
import { Navigate, useParams } from "react-router-dom"
import { GAME_RULES } from "../constants/catGame"
import { isLevel } from "../constants/learnModes"
import { fmt } from "../i18n"
import useLearnText from "../hooks/useLearnText"
import useLessonLookup from "../hooks/useLessonLookup"
import useCatGameState from "../context/useCatGameState"
import ExerciseSession from "../components/exercises/ExerciseSession"
import { learnPath } from "../utils/catGamePaths"
import { unitTestKey } from "../utils/catGameState"
import { buildJumpTest } from "../utils/curriculum"
import { jumpRange } from "../utils/pathLocks"
import { isServerPath } from "../utils/catGameServer"
import ServerJumpRun from "../components/path/ServerJumpRun"

/** Số thứ tự unit trong URL: số nguyên không âm, hoặc null. */
const unitOf = (param) => (/^\d+$/.test(param ?? "") ? Number(param) : null)

/**
 * /:lang/game/play/jump/:level/:unit — thi nhảy unit (prototype: jumpStart, jumpFinish trong 215-thi-nhay-unit.js).
 * 25 câu lấy từ mọi unit chưa qua trước unit đích, sai quá 3 câu thì dừng, không trừ tim.
 * Danh sách unit bỏ qua chụp lúc vào trang: đạt rồi thì danh sách rỗng, nhưng màn kết quả vẫn ở lại.
 */
const LocalJumpTestPage = () => {
  const { lang, level, unit: unitParam } = useParams()
  const j = useLearnText().path.jump
  const state = useCatGameState()
  const lookup = useLessonLookup(lang)
  const unit = Number(unitParam)
  const valid = isLevel(level) && Number.isInteger(unit) && unit >= 0 && unit < lookup.unitsOf(level).length
  const [skipped] = useState(() => (valid ? jumpRange(state, lang, level, unit) : []))

  const makeQuestions = useCallback(
    () => buildJumpTest(skipped, lookup.lessonsOf, GAME_RULES.jump.perSkill),
    [skipped, lookup],
  )
  const back = `${learnPath(lang, "path", level)}?unit=${unit}`
  const progress = useMemo(
    () => ({
      kind: "jump",
      key: `jump:${level}:${unit}`,
      level,
      unit,
      skip: skipped.map((x) => unitTestKey(x.level, x.unit)),
      maxWrong: GAME_RULES.jump.maxWrong,
      continueTo: back,
    }),
    [level, unit, skipped, back],
  )

  if (!valid || !skipped.length) return <Navigate to={valid ? back : learnPath(lang, "path")} replace />

  return (
    <ExerciseSession
      makeQuestions={makeQuestions}
      lang={lang}
      title={fmt(j.session, { level, n: unit + 1 })}
      exitTo={back}
      progress={progress}
    />
  )
}

/** Lộ trình đã nối API thì thi nhảy ở server (components/path/ServerJumpRun.jsx). */
const JumpTestPage = () => {
  const { lang, level, unit: unitParam } = useParams()
  const state = useCatGameState()
  if (!isServerPath(state, lang)) return <LocalJumpTestPage />
  const unitIndex = unitOf(unitParam)
  if (!isLevel(level) || unitIndex === null) return <Navigate to={learnPath(lang, "path")} replace />
  return <ServerJumpRun lang={lang} level={level} unitIndex={unitIndex} />
}

export default JumpTestPage

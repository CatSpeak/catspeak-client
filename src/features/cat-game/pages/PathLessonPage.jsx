import React, { useCallback, useMemo, useState } from "react"
import { Navigate, useParams } from "react-router-dom"
import { learnPath } from "../utils/catGamePaths"
import { buildUnitTest } from "../utils/curriculum"
import { fmt } from "../i18n"
import useLearnText from "../hooks/useLearnText"
import usePathLesson from "../hooks/usePathLesson"
import useLessonLinks from "../hooks/useLessonLinks"
import useCatGameState from "../context/useCatGameState"
import ExerciseSession from "../components/exercises/ExerciseSession"
import { lessonKey, unitTestKey } from "../utils/catGameState"
import { isLessonOpen, isTestOpen } from "../utils/pathLocks"
import { isServerPath } from "../utils/catGameServer"
import { isLevel } from "../constants/learnModes"
import ServerLessonRun from "../components/path/ServerLessonRun"

/** Số thứ tự unit trong URL: số nguyên không âm, hoặc null. */
const unitOf = (param) => (/^\d+$/.test(param ?? "") ? Number(param) : null)

/**
 * /:lang/game/play/path/:level/:unit/:lesson — một bài (0–7) hoặc bài tổng kết ("test"), toàn màn hình.
 * Cũng phục vụ /:lang/game/play/book/:bookId/:level/:unit/:lesson của Giáo trình (học tự do, không xét khoá).
 * Bài còn khoá thì về Lộ trình. Trạng thái khoá chụp lúc vào trang, để làm xong bài không bị đá ra giữa chừng.
 */
const LocalPathLessonPage = () => {
  const { lang, level, unit: unitParam, lesson: lessonParam } = useParams()
  const c = useLearnText().curriculum
  const state = useCatGameState()
  const { valid, units, unit, unitIndex, isTest, lessonIndex, lessons } = usePathLesson(
    lang,
    level,
    unitParam,
    lessonParam,
  )
  const links = useLessonLinks()
  const [open] = useState(
    () =>
      valid &&
      links.inBook(unitIndex) &&
      (links.free ||
        (isTest
          ? isTestOpen(state, lang, level, unitIndex)
          : isLessonOpen(state, lang, level, unitIndex, lessonIndex))),
  )

  const makeQuestions = useCallback(
    () => (isTest ? buildUnitTest(lessons) : lessons[lessonIndex].questions),
    [isTest, lessons, lessonIndex],
  )
  // Số liệu cho màn Xong Unit (vUnitDone): tên unit, số từ, ngữ pháp, unit kế tiếp và sổ tay unit.
  const ready = valid && Boolean(unit)
  const hasNext = ready && unitIndex + 1 < units.length && links.inBook(unitIndex + 1)
  const unitLabel = ready ? links.unitLabel(unitIndex) : ""
  const notebook = ready ? links.unitHref(unitIndex) : ""
  const nextHref = hasNext ? links.lessonBack(unitIndex + 1) : ""
  const nextLabel = hasNext ? `${links.unitLabel(unitIndex + 1)} · ${units[unitIndex + 1].name}` : ""
  const progress = useMemo(
    () =>
      isTest
        ? {
            kind: "test",
            key: unitTestKey(level, unitIndex),
            level,
            info: unit && {
              label: unitLabel,
              name: unit.name,
              words: unit.words.length,
              grammar: unit.grammar.name,
              next: nextHref ? { href: nextHref, label: nextLabel } : null,
              notebook,
            },
          }
        : { kind: "lesson", key: lessonKey(level, unitIndex, lessonIndex), level },
    [isTest, level, unitIndex, lessonIndex, unit, unitLabel, nextHref, nextLabel, notebook],
  )

  const back = links.lessonBack(unitIndex)
  if (!valid || !open || !units.length) {
    return (
      <Navigate to={valid && links.inBook(unitIndex) ? back : learnPath(lang, links.free ? "books" : "path")} replace />
    )
  }

  const lessonName = isTest
    ? c.unitTest
    : `${fmt(c.lesson, { n: lessonIndex + 1 })} · ${c.skills[lessons[lessonIndex].skill]} · ${c.focus[lessons[lessonIndex].focus]}`

  return (
    <ExerciseSession
      key={`${level}-${unitIndex}-${lessonParam}`}
      makeQuestions={makeQuestions}
      lang={lang}
      title={`${links.unitLabel(unitIndex)} · ${unit.name} — ${lessonName}`}
      exitTo={back}
      progress={progress}
    />
  )
}

/** Lộ trình đã nối API thì bài lấy và chấm ở server (components/path/ServerLessonRun.jsx); Giáo trình vẫn học tại chỗ. */
const PathLessonPage = () => {
  const { lang, bookId, level, unit: unitParam, lesson: lessonParam } = useParams()
  const state = useCatGameState()
  if (bookId || !isServerPath(state, lang)) return <LocalPathLessonPage />
  const unitIndex = unitOf(unitParam)
  const lessonOk = lessonParam === "test" || /^[0-7]$/.test(lessonParam ?? "")
  if (!isLevel(level) || unitIndex === null || !lessonOk) return <Navigate to={learnPath(lang, "path")} replace />
  return <ServerLessonRun lang={lang} level={level} unitIndex={unitIndex} lessonParam={lessonParam} />
}

export default PathLessonPage

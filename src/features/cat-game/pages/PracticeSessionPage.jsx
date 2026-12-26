import React, { useCallback, useMemo, useState } from "react"
import { Navigate, useParams, useSearchParams } from "react-router-dom"
import { fmt } from "../i18n"
import useCatGameText from "../hooks/useCatGameText"
import useLearnText from "../hooks/useLearnText"
import useLessonLookup from "../hooks/useLessonLookup"
import useCatGameState from "../context/useCatGameState"
import { practicePath } from "../utils/catGamePaths"
import { isServerMode } from "../utils/catGameServer"
import { todayKey } from "../utils/catGameState"
import { PRACTICE_FILTERS, practicePool } from "../utils/practicePool"
import { REVIEW_RULES, pickReview, questionId } from "../utils/reviewBank"
import { shuffle } from "../utils/random"
import ExerciseSession from "../components/exercises/ExerciseSession"
import LoadState from "../components/LoadState"
import ServerReviewRun from "../components/review/ServerReviewRun"
import useServerReviewBank from "../hooks/useServerReviewBank"
import ServerDrillRun from "../components/review/ServerDrillRun"
import { useGetSkillDrillsQuery } from "../api/catGameApi"

/** Lượt luyện có tối đa 10 câu ("Luyện điểm yếu", "Lỗi sai"), lượt theo kỹ năng 8 câu (111-cua-hang.js). */
const LONG = 10
const SKILL_SIZE = 8

/**
 * Chọn câu cho từng lượt (prototype: phweak, phmis, phskill trong 111-cua-hang.js; review, weak trong act()).
 * `review` là Review Challenge: xong thì hồi 1 tim. Các lượt khác là "drill".
 */
const buildSession = (mode, state, lang, lessonsOf, skill) => {
  const bank = state.review[lang]
  const today = todayKey()
  const pool = (key) => shuffle(practicePool(state, lang, lessonsOf, PRACTICE_FILTERS[key]))
  switch (mode) {
    case "weak": {
      const picked = pickReview(bank, "review", today)
      if (picked.length >= REVIEW_RULES.size) return picked
      const ids = new Set(picked.map(questionId))
      return [...picked, ...pool("mixed").filter((q) => !ids.has(questionId(q)))].slice(0, LONG)
    }
    case "mistakes":
      return pickReview(bank, "review", today, { limit: LONG })
    case "review":
    case "due":
    case "all":
      return pickReview(bank, mode, today)
    case "area":
      return pickReview(bank, "weak", today, { skill })
    case "words":
    case "listen":
    case "speak":
      return pool(mode).slice(0, SKILL_SIZE)
    default:
      return []
  }
}

/**
 * /:lang/game/play/practice/:mode — một lượt luyện toàn màn hình. `?skill=` cho lượt ôn một kỹ năng (mode "area").
 * Câu chọn một lần lúc vào trang, để chấm xong một câu (Review Bank đổi) không làm đổi bộ câu giữa chừng.
 */
const LocalPracticeSessionPage = () => {
  const { lang, mode } = useParams()
  const [params] = useSearchParams()
  const skill = params.get("skill")
  const g = useCatGameText()
  const c = useLearnText().curriculum
  const state = useCatGameState()
  const { lessonsOf } = useLessonLookup(lang)
  const [questions] = useState(() => buildSession(mode, state, lang, lessonsOf, skill))
  const makeQuestions = useCallback(() => questions, [questions])
  const progress = useMemo(() => ({ kind: mode === "review" ? "review" : "drill", key: mode }), [mode])

  const back =
    mode === "review" || mode === "due" || mode === "all" || mode === "area"
      ? practicePath(lang, "review")
      : practicePath(lang)
  if (!questions.length) return <Navigate to={back} replace />

  const titles = g.practice.sessions
  const title = mode === "area" ? fmt(titles.area, { skill: c.skills[skill] || c.focus[skill] || skill }) : titles[mode]
  return (
    <ExerciseSession
      key={mode}
      makeQuestions={makeQuestions}
      lang={lang}
      title={title}
      exitTo={back}
      progress={progress}
    />
  )
}

/**
 * Lượt ôn mục trong Review Bank khi Lộ trình học ở server: server chỉ có một kiểu ôn (Review Challenge, 5 mục sai
 * nhiều nhất), nên "Lỗi sai", "Đến hạn", "Ôn tất cả", ôn theo kỹ năng và "Luyện điểm yếu" (khi bank còn mục) đều
 * thành Review Challenge. Các lượt luyện kỹ năng vẫn lấy câu tại chỗ.
 */
const SERVER_REVIEW_MODES = new Set(["review", "mistakes", "due", "all", "area"])

/** /:lang/game/play/practice/skill?drill=<id> — bài Luyện kỹ năng của server; tên bài lấy từ danh sách đã tải ở tab Luyện. */
const DrillSessionPage = ({ lang, drillId }) => {
  const d = useCatGameText().practice.drills
  const drill = useGetSkillDrillsQuery({ lang }).data?.items?.find((x) => x.drillId === drillId)
  return <ServerDrillRun key={drillId} lang={lang} drillId={drillId} title={drill?.titleVi || d.session} />
}

const ReviewSessionPage = ({ lang, mode }) => {
  const g = useCatGameText()
  const state = useCatGameState()
  const { server, query, total } = useServerReviewBank(lang)
  const review = server && (SERVER_REVIEW_MODES.has(mode) || (mode === "weak" && total > 0))
  if (!review) {
    // "Luyện điểm yếu" chờ biết bank còn mục hay không.
    if (server && mode === "weak" && total === undefined && !query.error)
      return (
        <div className="grid min-h-dvh place-items-center bg-[var(--g-bg)] p-6">
          <LoadState />
        </div>
      )
    if (isServerMode(state)) return <Navigate to={practicePath(lang)} replace />
    return <LocalPracticeSessionPage />
  }
  return <ServerReviewRun lang={lang} title={g.practice.sessions.review} exitTo={practicePath(lang, "review")} />
}

const PracticeSessionPage = () => {
  const { lang, mode } = useParams()
  const [params] = useSearchParams()
  const state = useCatGameState()
  if (mode !== "skill") return <ReviewSessionPage lang={lang} mode={mode} />
  const drillId = Number(params.get("drill"))
  if (state.source !== "server" || !Number.isInteger(drillId) || drillId <= 0)
    return <Navigate to={practicePath(lang)} replace />
  return <DrillSessionPage lang={lang} drillId={drillId} />
}

export default PracticeSessionPage

import React from "react"
import { Link, useParams } from "react-router-dom"
import { CloudCheck } from "lucide-react"
import { useGetExamsQuery } from "../../api/catGameApi"
import { fmt } from "../../i18n"
import useLearnText from "../../hooks/useLearnText"
import { playPath } from "../../utils/catGamePaths"
import { BTN_PRIMARY, BTN_SECONDARY, PANEL, TEXT_MUTED, TEXT_STRONG } from "../ui"
import ServerErrorCard from "../ServerErrorCard"

/**
 * Đề thi thử có lưu ở server (đợt 6: GET /v1/exams), hiện trên các đề tại chỗ khi đã đăng nhập. Server giữ giờ, chấm
 * và lưu kết quả tốt nhất; đề tại chỗ vẫn luyện được nhưng không lưu. Danh sách rỗng thì không hiện gì.
 */
const ServerExamList = () => {
  const { lang } = useParams()
  const ex = useLearnText().exam
  const s = ex.server
  const exams = useGetExamsQuery({ lang })
  if (exams.isError) return <ServerErrorCard error={exams.error} onRetry={exams.refetch} />
  const items = (exams.data?.items || []).flatMap((e) => e.sets.map((set) => ({ exam: e, set })))
  if (!items.length) return null
  return (
    <section aria-labelledby="exam-server" className="flex flex-col gap-3">
      <h2 id="exam-server" className={`flex items-center gap-2 font-bold ${TEXT_STRONG}`}>
        <CloudCheck size={20} className="text-[var(--g-ok)]" aria-hidden="true" />
        {s.title}
      </h2>
      <ul className="grid gap-4 lg:grid-cols-2">
        {items.map(({ exam, set }) => {
          const to = playPath(lang, "exam-server", exam.examId, set.setNumber)
          const best = set.bestResult
          return (
            <li key={`${exam.examId}-${set.setNumber}`} className={`${PANEL} flex flex-col gap-3 p-6`}>
              <div>
                <h3 className={`font-bold ${TEXT_STRONG}`}>{exam.titleVi}</h3>
                <p className={`text-sm ${TEXT_MUTED}`}>
                  {set.titleVi} · {fmt(s.meta, { n: set.totalQuestions, min: Math.round(set.totalDurationSec / 60) })}
                </p>
              </div>
              <p className={`text-sm ${TEXT_MUTED}`}>
                {best ? fmt(s.best, { raw: best.rawScore, max: best.maxScore, scaled: best.scaledDisplay }) : s.noBest}
              </p>
              <div className="mt-auto flex flex-wrap gap-2">
                <Link to={to} className={BTN_PRIMARY}>
                  {s.real}
                </Link>
                <Link to={`${to}?mode=practice`} className={BTN_SECONDARY}>
                  {s.practice}
                </Link>
              </div>
            </li>
          )
        })}
      </ul>
    </section>
  )
}

export default ServerExamList

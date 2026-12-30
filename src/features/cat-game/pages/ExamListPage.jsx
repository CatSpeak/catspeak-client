import React from "react"
import { Link, useParams, useSearchParams } from "react-router-dom"
import { Info } from "lucide-react"
import { learnPath } from "../utils/catGamePaths"
import { buildExam } from "../utils/exam"
import { useLangData } from "../data"
import { fmt } from "../i18n"
import useLearnText from "../hooks/useLearnText"
import SectionHeader from "../components/SectionHeader"
import { BTN_PRIMARY, BTN_SECONDARY, PANEL, TEXT_MUTED, TEXT_STRONG } from "../components/ui"
import { sectionSummary } from "../utils/examSummary"
import TabHint from "../components/TabHint"
import ServerExamList from "../components/exam/ServerExamList"
import useCatGameState from "../context/useCatGameState"
import { isServerMode } from "../utils/catGameServer"

const ExamBadge = ({ exam }) => (
  <span
    className="inline-flex h-7 items-center rounded-md px-2 text-xs font-bold tracking-wide text-white"
    style={{ backgroundColor: exam.col }}
  >
    {exam.badge}
  </span>
)

/**
 * Luyện đề: tab "Phòng thi thử" (thẻ đề, 2 cột từ `lg`) và "Luyện theo kỹ năng"
 * (mỗi đề liệt kê các phần, bấm để luyện riêng một phần ở chế độ luyện tập). `?tab=` giữ tab.
 * Đã đăng nhập thì tab đầu có thêm các đề lưu ở server (ServerExamList) trên các đề tại chỗ.
 */
const ExamListPage = () => {
  const { lang } = useParams()
  const g = useLearnText()
  const ex = g.exam
  const { exams } = useLangData(lang)
  const [params, setParams] = useSearchParams()
  const state = useCatGameState()
  const server = state.source === "server"
  const local = !isServerMode(state)
  const tab = local && params.get("tab") === "skill" ? "skill" : "room"

  return (
    <div className="flex flex-col gap-5">
      <SectionHeader
        title={g.modes.exam.name}
        subtitle={ex.subtitle}
        backTo={learnPath(lang)}
        backLabel={fmt(g.title, { lang: g.langNames[lang] })}
      />
      <TabHint id="exam" />
      <p className="flex gap-3 rounded-2xl bg-amber-50 p-4 text-sm text-amber-900 dark:bg-amber-950/40 dark:text-amber-100">
        <Info size={18} className="mt-0.5 shrink-0" aria-hidden="true" />
        {ex.disclaimer}
      </p>
      {local && (
        <div role="tablist" className="flex gap-6 border-b border-[var(--g-line)]">
          {["room", "skill"].map((key) => (
            <button
              key={key}
              type="button"
              role="tab"
              aria-selected={tab === key}
              onClick={() => setParams(key === "room" ? {} : { tab: key })}
              className={`-mb-px border-b-2 pb-2 text-sm font-semibold cursor-pointer ${
                tab === key
                  ? "border-[var(--g-red)] text-[var(--g-acc)]"
                  : `border-transparent ${TEXT_MUTED} hover:text-[var(--g-ink)]`
              }`}
            >
              {ex.tabs[key]}
            </button>
          ))}
        </div>
      )}

      {tab === "room" && server && <ServerExamList />}
      {tab === "skill" && <p className={`text-sm ${TEXT_MUTED}`}>{ex.skillIntro}</p>}

      <ul className="grid gap-4 lg:grid-cols-2">
        {(local ? exams : []).map((exam) => {
          const built = buildExam(exam)
          return (
            <li key={exam.id} className={`${PANEL} flex flex-col gap-4 p-6`}>
              <div className="flex items-start gap-3">
                <ExamBadge exam={exam} />
                <div className="min-w-0">
                  <h3 className={`font-bold ${TEXT_STRONG}`}>{exam.n}</h3>
                  <p className={`text-sm ${TEXT_MUTED}`}>
                    {exam.sub} · {exam.lvl}
                  </p>
                </div>
              </div>
              {tab === "room" ? (
                <>
                  <ul className="flex flex-col gap-1.5 text-sm">
                    {built.map(({ sec, items }) => (
                      <li key={sec.id} className="flex justify-between gap-3">
                        <span className={`font-medium ${TEXT_STRONG}`} lang={lang}>
                          {sec.n}
                        </span>
                        <span className={TEXT_MUTED}>{sectionSummary(sec, items, ex, fmt)}</span>
                      </li>
                    ))}
                  </ul>
                  <p className={`text-xs ${TEXT_MUTED}`}>{exam.real}</p>
                  <Link to={learnPath(lang, "exam", exam.id)} className={`${BTN_PRIMARY} mt-auto self-start`}>
                    {ex.enter}
                  </Link>
                </>
              ) : (
                <ul className="flex flex-col divide-y divide-[var(--g-line)]">
                  {built.map(({ sec, items }, si) => (
                    <li key={sec.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                      <span>
                        <span className={`block text-sm font-semibold ${TEXT_STRONG}`} lang={lang}>
                          {sec.n}
                        </span>
                        <span className={`text-xs ${TEXT_MUTED}`}>{sectionSummary(sec, items, ex, fmt)}</span>
                      </span>
                      <Link
                        to={`${learnPath(lang, "exam", exam.id)}?sec=${si}&mode=practice`}
                        className={BTN_SECONDARY}
                      >
                        {ex.practiceSection}
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </li>
          )
        })}
      </ul>
    </div>
  )
}

export default ExamListPage

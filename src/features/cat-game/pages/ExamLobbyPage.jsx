import React, { useState } from "react"
import { Navigate, useNavigate, useParams, useSearchParams } from "react-router-dom"
import { learnPath, playPath } from "../utils/catGamePaths"
import { fmt } from "../i18n"
import useLearnText from "../hooks/useLearnText"
import SectionHeader from "../components/SectionHeader"
import { BTN_PRIMARY, PANEL, TEXT_MUTED, TEXT_STRONG } from "../components/ui"
import { sectionSummary } from "../utils/examSummary"
import useExam from "../hooks/useExam"

const CHOICE =
  "flex cursor-pointer items-start gap-3 rounded-xl border-2 p-4 has-[:checked]:border-[var(--g-red)] has-[:checked]:bg-[var(--g-chip)] border-[var(--g-line)]"

/**
 * Phòng chờ: phiếu dự thi + chọn phần + chọn chế độ bên trái, nội quy bên phải (từ `lg`).
 * `?sec=` chọn sẵn một phần, `?mode=practice` chọn sẵn chế độ luyện tập (từ tab Luyện theo kỹ năng).
 */
const ExamLobbyPage = () => {
  const { lang, examId } = useParams()
  const g = useLearnText()
  const ex = g.exam
  const lb = ex.lobby
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const { exam, built } = useExam(lang, examId)
  const preset = params.get("sec")
  const [selected, setSelected] = useState(() =>
    exam ? (preset !== null && exam.secs[Number(preset)] ? [Number(preset)] : exam.secs.map((_, i) => i)) : [],
  )
  const [mode, setMode] = useState(params.get("mode") === "practice" ? "practice" : "real")

  if (!exam) return <Navigate to={learnPath(lang, "exam")} replace />

  const toggle = (si) =>
    setSelected((s) => (s.includes(si) ? s.filter((x) => x !== si) : [...s, si].sort((a, b) => a - b)))
  const start = () => navigate(playPath(lang, "exam", exam.id), { state: { selected, mode } })

  return (
    <div className="flex flex-col gap-5">
      <SectionHeader
        title={exam.n}
        subtitle={exam.sub}
        backTo={learnPath(lang, "exam")}
        backLabel={g.modes.exam.name}
      />
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_380px] lg:items-start">
        <div className="flex flex-col gap-6">
          <section className={`${PANEL} overflow-hidden`}>
            <div
              className="px-6 py-3 text-sm font-bold uppercase tracking-wider text-white"
              style={{ backgroundColor: exam.col }}
            >
              {lb.ticket} · {exam.badge}
            </div>
            <dl className="grid gap-4 p-6 sm:grid-cols-3">
              {[
                [lb.level, exam.lvl],
                [lb.format, exam.look === "cbt" ? lb.cbt : lb.paper],
                [lb.sections, exam.secs.length],
              ].map(([label, value]) => (
                <div key={label}>
                  <dt className={`text-xs ${TEXT_MUTED}`}>{label}</dt>
                  <dd className={`mt-0.5 font-semibold ${TEXT_STRONG}`}>{value}</dd>
                </div>
              ))}
            </dl>
          </section>

          <fieldset className={`${PANEL} p-6`}>
            <legend className={`px-1 text-sm font-bold ${TEXT_STRONG}`}>{lb.sections}</legend>
            <div className="mt-2 grid gap-3 sm:grid-cols-2">
              {built.map(({ sec, items }, si) => (
                <label key={sec.id} className={CHOICE}>
                  <input
                    type="checkbox"
                    checked={selected.includes(si)}
                    onChange={() => toggle(si)}
                    className="mt-1 size-4 accent-[var(--g-red)]"
                  />
                  <span>
                    <span className={`block font-semibold ${TEXT_STRONG}`} lang={lang}>
                      {sec.n}
                    </span>
                    <span className={`text-sm ${TEXT_MUTED}`}>{sectionSummary(sec, items, ex, fmt)}</span>
                  </span>
                </label>
              ))}
            </div>
          </fieldset>

          <fieldset className={`${PANEL} p-6`}>
            <legend className={`px-1 text-sm font-bold ${TEXT_STRONG}`}>{lb.mode}</legend>
            <div className="mt-2 grid gap-3 sm:grid-cols-2">
              {[
                ["real", lb.real, lb.realDesc],
                ["practice", lb.practice, lb.practiceDesc],
              ].map(([key, label, desc]) => (
                <label key={key} className={CHOICE}>
                  <input
                    type="radio"
                    name="exam-mode"
                    checked={mode === key}
                    onChange={() => setMode(key)}
                    className="mt-1 size-4 accent-[var(--g-red)]"
                  />
                  <span>
                    <span className={`block font-semibold ${TEXT_STRONG}`}>{label}</span>
                    <span className={`text-sm ${TEXT_MUTED}`}>{desc}</span>
                  </span>
                </label>
              ))}
            </div>
          </fieldset>
        </div>

        <aside className={`${PANEL} flex flex-col gap-4 p-6 lg:sticky lg:top-24`}>
          <h3 className={`text-sm font-bold ${TEXT_STRONG}`}>{lb.rules}</h3>
          <ol className={`flex list-decimal flex-col gap-2 pl-5 text-sm ${TEXT_MUTED}`}>
            {exam.rules.map((rule) => (
              <li key={rule}>{rule}</li>
            ))}
          </ol>
          <button type="button" onClick={start} disabled={!selected.length} className={`${BTN_PRIMARY} mt-2 w-full`}>
            {lb.start}
          </button>
          {!selected.length && <p className="text-sm text-rose-600 dark:text-rose-300">{lb.pickOne}</p>}
        </aside>
      </div>
    </div>
  )
}

export default ExamLobbyPage

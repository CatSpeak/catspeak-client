import React from "react"
import { Link } from "react-router-dom"
import { Check, X } from "lucide-react"
import { answerText, correctText, countExamWords, isCorrect } from "../../utils/exam"
import { fmt } from "../../i18n"
import useLearnText from "../../hooks/useLearnText"
import { BTN_PRIMARY, BTN_SECONDARY, PANEL, TEXT_MUTED, TEXT_STRONG } from "../ui"
import { ExamText } from "./examShared"

const Review = ({ exam, section, answers }) => {
  const res = useLearnText().exam.result
  return (
    <ol className="flex flex-col divide-y divide-[var(--g-line)]">
      {section.items.map((item) => {
        const v = answers[item.id]
        const ok = isCorrect(item, v)
        return (
          <li key={item.id} className="flex gap-3 py-3 text-sm">
            <span
              className={`flex size-7 shrink-0 items-center justify-center rounded-full ${
                ok
                  ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300"
                  : "bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300"
              }`}
              aria-label={ok ? "✓" : "✗"}
            >
              {ok ? <Check size={14} aria-hidden="true" /> : <X size={14} aria-hidden="true" />}
            </span>
            <div className="min-w-0 flex-1">
              <p className={`font-semibold ${TEXT_STRONG}`}>
                {item.n}. {item.q.q && <ExamText as="span" text={item.q.q} lang={exam.lang} />}
              </p>
              <p
                className={ok ? "text-emerald-700 dark:text-emerald-300" : "text-rose-700 dark:text-rose-300"}
                lang={exam.lang}
              >
                {res.yourAnswer}: {answerText(exam, item, v) || res.noAnswer}
              </p>
              {!ok && (
                <p className="text-emerald-700 dark:text-emerald-300" lang={exam.lang}>
                  {res.correctAnswer}: {correctText(exam, item)}
                </p>
              )}
              {item.q.x && <ExamText text={item.q.x} lang={exam.lang} className={`mt-1 text-xs ${TEXT_MUTED}`} />}
            </div>
          </li>
        )
      })}
    </ol>
  )
}

/**
 * Bảng điểm: tổng/đỗ-trượt và điểm từng kỹ năng bên trái, chi tiết từng phần bên phải (từ `lg`).
 * Phần viết/nói ghi "chưa chấm tự động" và hiện lại bài làm (kèm bài mẫu của đề viết).
 */
const ExamResult = ({ exam, report, answers, onAgain, backTo }) => {
  const g = useLearnText()
  const res = g.exam.result
  const r = g.exam.room
  const hasTotal = report.total !== undefined

  return (
    <div className="min-h-dvh px-4 py-10">
      <div className="mx-auto grid max-w-screen-xl gap-6 lg:grid-cols-[360px_minmax(0,1fr)] lg:items-start">
        <section className={`${PANEL} flex flex-col gap-5 p-6 lg:sticky lg:top-6`}>
          <div>
            <p className={`text-sm ${TEXT_MUTED}`}>
              {res.title} · {exam.badge}
            </p>
            <h1 className={`text-xl font-bold ${TEXT_STRONG}`}>{exam.n}</h1>
          </div>
          {hasTotal && (
            <div className="rounded-xl bg-[var(--g-chip)] p-5 text-center">
              <p className={`text-xs ${TEXT_MUTED}`}>{res.score}</p>
              <p className={`text-4xl font-bold tabular-nums ${TEXT_STRONG}`}>
                {report.total}
                <span className={`text-lg ${TEXT_MUTED}`}>/{report.max}</span>
              </p>
              {report.pass !== undefined && report.pass !== null && (
                <span
                  className={`mt-2 inline-block rounded-full px-3 py-1 text-sm font-bold ${
                    report.pass
                      ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300"
                      : "bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300"
                  }`}
                >
                  {report.pass ? res.pass : res.fail}
                </span>
              )}
              {report.passTotal && (
                <p className={`mt-2 text-xs ${TEXT_MUTED}`}>
                  {fmt(res.passLine, { total: report.passTotal, max: report.max })}
                </p>
              )}
            </div>
          )}
          {report.rows.length > 0 && (
            <table className="w-full text-sm">
              <tbody className="divide-y divide-[var(--g-line)]">
                {report.rows.map((row) => (
                  <tr key={row.name}>
                    <td className={`py-2 ${TEXT_STRONG}`} lang={exam.lang}>
                      {row.name}
                    </td>
                    <td className={`py-2 text-right font-bold tabular-nums ${TEXT_STRONG}`}>
                      {row.value}
                      <span className={`font-normal ${TEXT_MUTED}`}>/{row.max}</span>
                      {row.min > 0 && <span className={`ml-1 text-xs font-normal ${TEXT_MUTED}`}>(≥{row.min})</span>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          <p className={`text-xs ${TEXT_MUTED}`}>{res.estimate}</p>
          <div className="flex flex-col gap-2">
            <button type="button" onClick={onAgain} className={BTN_PRIMARY}>
              {res.again}
            </button>
            <Link to={backTo} className={BTN_SECONDARY}>
              {res.back}
            </Link>
          </div>
        </section>

        <div className="flex flex-col gap-6">
          {report.sections.map((s) => (
            <section key={s.sec.id} className={`${PANEL} p-6`}>
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h2 className={`text-lg font-bold ${TEXT_STRONG}`} lang={exam.lang}>
                  {s.sec.n}
                </h2>
                <span className={`text-sm font-semibold ${s.graded ? TEXT_STRONG : TEXT_MUTED}`}>
                  {s.graded ? fmt(res.correct, { ok: s.ok, total: s.n }) : res.notGraded}
                </span>
              </div>
              {s.graded && (
                <details className="mt-3" open={s.ok < s.n}>
                  <summary className={`cursor-pointer text-sm font-semibold ${TEXT_MUTED}`}>{res.review}</summary>
                  <Review exam={exam} section={s} answers={answers} />
                </details>
              )}
              {s.sec.type === "write" &&
                s.items.map((item) => (
                  <div key={item.id} className="mt-4 grid gap-4 lg:grid-cols-2">
                    <div>
                      <p className={`mb-1 text-sm font-semibold ${TEXT_STRONG}`}>
                        {item.p.n} · {r.yourAnswer} (
                        {fmt(r.words, { count: countExamWords(answers[item.id], exam.lang) })})
                      </p>
                      <ExamText
                        text={answers[item.id] || res.noAnswer}
                        lang={exam.lang}
                        className={`rounded-xl bg-[var(--g-bg)] p-4 text-sm ${TEXT_STRONG}`}
                      />
                    </div>
                    {item.w.model && (
                      <div>
                        <p className={`mb-1 text-sm font-semibold ${TEXT_STRONG}`}>{r.sample}</p>
                        <ExamText
                          text={item.w.model}
                          lang={exam.lang}
                          className="rounded-xl bg-emerald-50 p-4 text-sm text-emerald-950 dark:bg-emerald-950/30 dark:text-emerald-100"
                        />
                      </div>
                    )}
                  </div>
                ))}
              {s.sec.type === "speak" && (
                <ol className="mt-3 flex flex-col gap-2 text-sm">
                  {s.items.map((item) => (
                    <li key={item.id}>
                      <p className={TEXT_STRONG} lang={exam.lang}>
                        {item.n}. {item.sp.t}
                      </p>
                      {answers[item.id] && <p className={TEXT_MUTED}>{answers[item.id]}</p>}
                    </li>
                  ))}
                </ol>
              )}
            </section>
          ))}
        </div>
      </div>
    </div>
  )
}

export default ExamResult

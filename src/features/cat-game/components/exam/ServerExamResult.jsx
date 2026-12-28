import React from "react"
import { AlertCircle, CheckCircle2 } from "lucide-react"
import { fmt } from "../../i18n"
import useLearnText from "../../hooks/useLearnText"
import { keyText } from "../../utils/serverExam"
import { PANEL, TEXT_MUTED, TEXT_STRONG } from "../ui"

/** Câu trả lời đã gửi của một câu, thành chữ để hiện lại. */
const yourText = (q, mine, s, x) => {
  if (!mine) return s.noAnswer
  if (mine.skipped) return x.skipped
  if (mine.optionId) return q.options?.find((o) => o.id === mine.optionId)?.text ?? mine.optionId
  return mine.text || mine.transcript || s.noAnswer
}

/** Tiêu chí chấm bài viết (độ dài, từ khoá, cấu trúc). Điểm này chỉ để tham khảo, không cộng vào điểm thi. */
const Rubric = ({ rubric }) => {
  const s = useLearnText().exam.server
  return (
    <div className="mt-2 flex flex-col gap-1.5">
      <p className="text-sm font-bold">{fmt(s.rubricScore, { n: rubric.score })}</p>
      <ul className="flex flex-col gap-1">
        {rubric.criteria.map((c) => (
          <li key={c.key} className="flex items-start gap-2 text-sm">
            {c.passed ? (
              <CheckCircle2 size={16} className="mt-0.5 shrink-0 text-[var(--g-ok)]" aria-hidden="true" />
            ) : (
              <AlertCircle size={16} className="mt-0.5 shrink-0 text-[#d99700]" aria-hidden="true" />
            )}
            <span>
              <span className="sr-only">{c.passed ? s.right : s.wrong}: </span>
              <b>{c.titleVi}:</b> {c.detailVi}
            </span>
          </li>
        ))}
      </ul>
    </div>
  )
}

/**
 * Kết quả nộp bài: điểm quy đổi, điểm theo kỹ năng (`skills`), điểm bài viết (`essayScore`), từng phần, rồi từng câu
 * với câu đã trả lời, đáp án và giải thích. Câu `counted: false` (bài viết, câu nói bỏ qua hoặc không có dữ liệu chấm)
 * không tính vào điểm thô nên không tô đúng sai. `mine` là câu trả lời đã gửi theo questionId.
 */
const ServerExamResult = ({ lang, result, questions, mine }) => {
  const g = useLearnText()
  const s = g.exam.server
  const x = g.exercise
  const skillName = g.curriculum.skills
  const byId = Object.fromEntries(result.answers.map((a) => [a.questionId, a]))
  return (
    <div className="flex flex-col gap-4">
      <section className={`${PANEL} p-6 text-center`} aria-labelledby="sx-result">
        <h1 id="sx-result" className={`g-display text-2xl font-extrabold ${TEXT_STRONG}`}>
          {result.scaledDisplay}
        </h1>
        <p className={`mt-1 ${TEXT_MUTED}`}>
          {fmt(s.score, { raw: result.rawScore, max: result.maxScore, pct: Math.round(result.accuracy * 100) })}
        </p>
        {result.essayScore != null && (
          <p className="mt-1 text-sm font-semibold">{fmt(s.essayScore, { n: result.essayScore })}</p>
        )}
        {result.autoSubmitted && <p className="mt-1 text-sm font-semibold text-[var(--g-red)]">{s.autoSubmitted}</p>}
        <p className="mt-2 text-sm font-semibold">
          {fmt(s.reward, { xp: result.reward?.xp || 0, food: result.reward?.food || 0 })}
        </p>
        {result.skills?.length > 0 && (
          <ul className="mt-4 grid gap-2 sm:grid-cols-2" aria-label={s.bySkill}>
            {result.skills.map((k) => (
              <li key={k.skill} className="rounded-xl bg-[var(--g-chip)] px-3 py-2 text-sm">
                <b>{skillName[k.skill] || k.skill}</b> · {k.display}
                <span className={`block text-xs ${TEXT_MUTED}`}>
                  {fmt(s.skillCount, { n: k.correct, total: k.total })}
                </span>
              </li>
            ))}
          </ul>
        )}
        <ul className="mt-3 flex flex-wrap justify-center gap-2">
          {result.sections.map((sec) => (
            <li key={sec.sectionId} className="rounded-xl border border-[var(--g-line)] px-3 py-1.5 text-sm">
              <b>{sec.titleVi}</b> · {sec.rawScore}/{sec.maxScore}
            </li>
          ))}
        </ul>
      </section>
      <ol className="flex flex-col gap-2">
        {questions.map((q, i) => {
          const a = byId[q.questionId]
          const counted = a?.counted !== false
          const border = !counted
            ? "border-[var(--g-line)]"
            : a?.correct
              ? "border-[var(--g-ok)]"
              : "border-[var(--g-red)]"
          const key = keyText(a?.correctAnswer)
          return (
            <li key={q.questionId} className={`${PANEL} border-2 p-4 ${border}`}>
              <p className={`font-semibold ${TEXT_STRONG}`} lang={lang}>
                {i + 1}. {q.prompt}
              </p>
              <p className="mt-1 text-sm">
                {counted && <span className="sr-only">{a?.correct ? s.right : s.wrong}</span>}
                {fmt(s.yours, { a: yourText(q, mine[q.questionId], s, x) })}
              </p>
              {!counted && <p className={`text-xs ${TEXT_MUTED}`}>{s.notCounted}</p>}
              {key && (
                <p className="mt-1 whitespace-pre-line text-sm">
                  {fmt(q.type === "essay" || q.type === "speaking_prompt" ? s.sample : s.answerIs, { a: key })}
                </p>
              )}
              {a?.rubric?.criteria?.length > 0 && <Rubric rubric={a.rubric} />}
              {a?.explanationVi && <p className={`mt-1 text-sm ${TEXT_MUTED}`}>{a.explanationVi}</p>}
            </li>
          )
        })}
      </ol>
    </div>
  )
}

export default ServerExamResult

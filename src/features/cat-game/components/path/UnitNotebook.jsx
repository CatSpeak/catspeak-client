import React from "react"
import useLearnText from "../../hooks/useLearnText"
import SpeakButton from "../SpeakButton"
import { TEXT_MUTED, TEXT_STRONG } from "../ui"

/**
 * Sổ tay của một unit (prototype: vUnote, c6vocab, c6gram trong 042-learning-map-va-gioi-thieu-bai.js):
 * bảng từ, ngữ pháp và câu ví dụ, bấm để nghe. `compact` dùng ở cột phải của Lộ trình: xếp dọc, bảng gọn hơn.
 * `part` = "vocab" hoặc "grammar" chỉ hiện một phần, dùng cho phần lý thuyết của màn giới thiệu bài (c6theory).
 */
const UnitNotebook = ({ lang, unit, compact = false, part = "all" }) => {
  const c = useLearnText().curriculum
  const hasReading = unit.words.some((w) => w.r)
  const showVocab = part !== "grammar"
  const showGrammar = part !== "vocab"
  return (
    <div className={`grid gap-6 ${compact || part !== "all" ? "" : "xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]"}`}>
      {showVocab && (
        <section>
          <h3 className={`mb-2 text-sm font-bold ${TEXT_STRONG}`}>
            {c.vocabulary} · {unit.words.length}
          </h3>
          <div className="overflow-hidden rounded-xl border border-[var(--g-line)]">
            <table className="w-full text-sm">
              <thead className="bg-[var(--g-bg)] text-left">
                <tr className={TEXT_MUTED}>
                  <th className="px-3 py-2 font-medium">{c.word}</th>
                  {hasReading && !compact && <th className="px-3 py-2 font-medium">{c.reading}</th>}
                  <th className="px-3 py-2 font-medium">{c.meaning}</th>
                  <th className="w-11" />
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--g-line)]">
                {unit.words.map((w) => (
                  <tr key={w.w}>
                    <td className={`px-3 py-2 ${TEXT_STRONG}`}>
                      <span className="block text-base font-semibold" lang={lang}>
                        {w.w}
                      </span>
                      {hasReading && compact && (
                        <span className={`block text-xs ${TEXT_MUTED}`} lang={lang}>
                          {w.r}
                        </span>
                      )}
                    </td>
                    {hasReading && !compact && (
                      <td className={`px-3 py-2 ${TEXT_MUTED}`} lang={lang}>
                        {w.r}
                      </td>
                    )}
                    <td className={`px-3 py-2 ${TEXT_STRONG}`}>{w.m}</td>
                    <td className="px-1 py-1">
                      <SpeakButton text={w.w} lang={lang} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
      {showGrammar && (
        <div className="flex flex-col gap-6">
          <section className="rounded-xl bg-sky-50 p-4 dark:bg-sky-950/30">
            <h3 className="text-sm font-bold text-sky-900 dark:text-sky-200">
              {c.grammar}: <span lang={lang}>{unit.grammar.name}</span>
            </h3>
            <p className="mt-1 text-sm text-sky-900/80 dark:text-sky-100/80">{unit.grammar.explain}</p>
          </section>
          <section>
            <h3 className={`mb-2 text-sm font-bold ${TEXT_STRONG}`}>{c.examples}</h3>
            <ul className="flex flex-col gap-2">
              {unit.examples.map((ex) => (
                <li key={ex.full} className="flex items-start gap-3 rounded-xl border border-[var(--g-line)] p-3">
                  <SpeakButton text={ex.disp} lang={lang} />
                  <span>
                    <span className={`block text-base ${TEXT_STRONG}`} lang={lang}>
                      {ex.disp}
                    </span>
                    <span className={`text-sm ${TEXT_MUTED}`}>{ex.vi}</span>
                  </span>
                </li>
              ))}
            </ul>
          </section>
        </div>
      )}
    </div>
  )
}

export default UnitNotebook

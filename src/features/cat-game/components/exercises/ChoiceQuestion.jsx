import React from "react"
import SpeakButton from "../SpeakButton"
import { OPTION_BASE, PANEL, TEXT_STRONG } from "../ui"
import { optionTone } from "./optionTone"

/**
 * mc, fill, ls, rd: một câu hỏi và các lựa chọn đã xáo (`item.order`).
 * Từ `md` các lựa chọn xếp 2 cột; đoạn văn của `rd` nằm trong khung riêng phía trên.
 */
const ChoiceQuestion = ({ item, lang, answer, onAnswer, checked }) => {
  const { q, order } = item
  const isTargetText = q.t === "ls" || q.t === "fill" || q.o.every((o) => !/[à-ỹ]/i.test(o))
  return (
    <div className="flex flex-col gap-5">
      {q.say && (
        <div className="flex items-center gap-4">
          <SpeakButton text={q.say} lang={lang} size="lg" />
          {q.t !== "ls" && q.q && <p className={`text-lg font-semibold ${TEXT_STRONG}`}>{q.q}</p>}
        </div>
      )}
      {q.p && (
        <div className={`${PANEL} p-5 text-lg leading-relaxed ${TEXT_STRONG}`} lang={lang}>
          {q.p}
        </div>
      )}
      {!q.say && q.q && (
        <p className={`text-lg font-semibold ${TEXT_STRONG}`} lang={q.t === "fill" ? lang : undefined}>
          {q.q}
        </p>
      )}
      <div className="grid gap-3 md:grid-cols-2" role="radiogroup">
        {order.map((optIndex, pos) => (
          <button
            key={optIndex}
            type="button"
            role="radio"
            aria-checked={answer.sel === optIndex}
            disabled={checked}
            onClick={() => onAnswer({ sel: optIndex })}
            className={`${OPTION_BASE} flex items-center gap-3 ${optionTone({ index: optIndex, selected: answer.sel, correct: q.a, checked })}`}
          >
            <span className="flex size-7 shrink-0 items-center justify-center rounded-lg border border-current/30 text-xs font-bold opacity-70">
              {pos + 1}
            </span>
            <span lang={isTargetText ? lang : undefined}>{q.o[optIndex]}</span>
          </button>
        ))}
      </div>
    </div>
  )
}

export default ChoiceQuestion

import React from "react"
import useLearnText from "../../hooks/useLearnText"
import { TEXT_MUTED, TEXT_STRONG } from "../ui"

const TILE =
  "rounded-xl border-2 border-[var(--g-line)] bg-[var(--g-card)] px-3 py-2 text-base font-medium text-[var(--g-ink)] shadow-2xs hover:border-[var(--g-muted)] disabled:opacity-40 disabled:cursor-default cursor-pointer"

/** order: xếp các thẻ từ thành câu. Thẻ đã chọn nằm trên vạch, bấm để trả về. Có thể có 1 thẻ thừa. */
const OrderQuestion = ({ item, lang, answer, onAnswer, checked }) => {
  const g = useLearnText()
  const picked = answer.picked || []
  return (
    <div className="flex flex-col gap-5">
      <p className={`text-lg font-semibold ${TEXT_STRONG}`}>{item.q.q}</p>
      <div
        className="flex min-h-16 flex-wrap items-center gap-2 border-b-2 border-dashed border-[var(--g-line)] pb-3"
        aria-live="polite"
      >
        {picked.length === 0 && <span className={`text-sm ${TEXT_MUTED}`}>{g.exercise.orderEmpty}</span>}
        {picked.map((k) => (
          <button
            key={k}
            type="button"
            disabled={checked}
            onClick={() => onAnswer({ picked: picked.filter((x) => x !== k) })}
            className={TILE}
            lang={lang}
          >
            {item.tokens[k]}
          </button>
        ))}
      </div>
      <div className="flex flex-wrap gap-2">
        {item.tokens.map((token, k) => (
          <button
            key={k}
            type="button"
            disabled={checked || picked.includes(k)}
            onClick={() => onAnswer({ picked: [...picked, k] })}
            className={TILE}
            lang={lang}
          >
            {token}
          </button>
        ))}
      </div>
    </div>
  )
}

export default OrderQuestion

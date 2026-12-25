import React from "react"
import { Check, X } from "lucide-react"
import useLearnText from "../../hooks/useLearnText"
import { OPTION_BASE, TEXT_STRONG } from "../ui"
import { optionTone } from "./optionTone"

/** tf: một mệnh đề và hai nút Đúng / Sai. Phím 1 = Đúng, 2 = Sai. */
const TrueFalseQuestion = ({ item, answer, onAnswer, checked }) => {
  const { q } = item
  const g = useLearnText()
  const choices = [
    { value: true, label: g.exercise.true },
    { value: false, label: g.exercise.false },
  ]
  return (
    <div className="flex flex-col gap-5">
      <p className={`text-lg font-semibold ${TEXT_STRONG}`}>{q.q}</p>
      <div className="grid grid-cols-2 gap-3 md:max-w-md">
        {choices.map(({ value, label }) => (
          <button
            key={label}
            type="button"
            aria-pressed={answer.sel === value}
            disabled={checked}
            onClick={() => onAnswer({ sel: value })}
            className={`${OPTION_BASE} flex items-center justify-center gap-2 font-semibold ${optionTone({
              index: value,
              selected: answer.sel,
              correct: q.a,
              checked,
            })}`}
          >
            {value ? <Check size={18} aria-hidden="true" /> : <X size={18} aria-hidden="true" />}
            {label}
          </button>
        ))}
      </div>
    </div>
  )
}

export default TrueFalseQuestion

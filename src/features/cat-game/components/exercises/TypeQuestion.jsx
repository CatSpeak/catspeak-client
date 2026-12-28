import React, { useEffect, useRef } from "react"
import SpeakButton from "../SpeakButton"
import useLearnText from "../../hooks/useLearnText"
import { INPUT, TEXT_STRONG } from "../ui"

/** tr (dịch, gõ từ) và lt (nghe rồi gõ lại). Enter trong ô gõ = Kiểm tra, do ExerciseSession xử lý. */
const TypeQuestion = ({ item, lang, answer, onAnswer, checked }) => {
  const { q } = item
  const g = useLearnText()
  const inputRef = useRef(null)
  useEffect(() => {
    inputRef.current?.focus()
  }, [item])
  return (
    <div className="flex flex-col gap-5">
      {q.t === "lt" ? (
        <SpeakButton text={q.say} lang={lang} size="lg" />
      ) : (
        <p className={`text-lg font-semibold ${TEXT_STRONG}`}>{q.q}</p>
      )}
      <input
        ref={inputRef}
        type="text"
        value={answer.text || ""}
        disabled={checked}
        onChange={(e) => onAnswer({ text: e.target.value })}
        placeholder={g.exercise.typeHere}
        lang={lang}
        autoComplete="off"
        autoCapitalize="off"
        spellCheck={false}
        className={`${INPUT} md:max-w-xl text-lg`}
      />
    </div>
  )
}

export default TypeQuestion

import React, { useCallback } from "react"
import { Mic, Square } from "lucide-react"
import SpeakButton from "../SpeakButton"
import { useSpeechRecognition } from "../../hooks/useSpeech"
import useLearnText from "../../hooks/useLearnText"
import { INPUT, PANEL, TEXT_MUTED, TEXT_STRONG } from "../ui"

/**
 * sr: nghe câu mẫu rồi nói lại. Có nhận giọng nói (Chrome, Edge) thì dùng micro; không có thì
 * người học đọc to và gõ lại câu vừa đọc, giống chế độ dự phòng của prototype.
 */
const SpeakQuestion = ({ item, lang, answer, onAnswer, checked }) => {
  const { q } = item
  const g = useLearnText()
  const onFinal = useCallback((text) => onAnswer({ text }), [onAnswer])
  const mic = useSpeechRecognition(lang, onFinal)

  return (
    <div className="flex flex-col gap-5">
      <div className={`${PANEL} flex items-center gap-4 p-5`}>
        <SpeakButton text={q.say} lang={lang} size="lg" />
        <p className={`text-2xl font-semibold ${TEXT_STRONG}`} lang={lang}>
          {q.say}
        </p>
      </div>
      {mic.supported ? (
        <div className="flex flex-col items-start gap-3">
          <button
            type="button"
            disabled={checked}
            onClick={mic.listening ? mic.stop : mic.start}
            className={`inline-flex h-14 items-center gap-2 rounded-full px-6 text-base font-semibold text-white cursor-pointer disabled:opacity-50 ${
              mic.listening ? "bg-rose-600 animate-pulse" : "bg-[var(--g-red)] hover:brightness-95"
            }`}
          >
            {mic.listening ? <Square size={18} aria-hidden="true" /> : <Mic size={20} aria-hidden="true" />}
            {mic.listening ? g.exercise.stop : g.exercise.speak}
          </button>
          {(mic.interim || answer.text) && (
            <p className={`text-base ${TEXT_STRONG}`} lang={lang}>
              <span className={`mr-2 text-sm ${TEXT_MUTED}`}>{g.exercise.youSaid}:</span>
              {mic.interim || answer.text}
            </p>
          )}
        </div>
      ) : (
        <div className="flex flex-col gap-2">
          <p className={`text-sm ${TEXT_MUTED}`}>{g.exercise.micUnsupported}</p>
          <input
            type="text"
            value={answer.text || ""}
            disabled={checked}
            onChange={(e) => onAnswer({ text: e.target.value })}
            placeholder={g.exercise.typeHere}
            lang={lang}
            autoComplete="off"
            className={`${INPUT} md:max-w-xl`}
          />
        </div>
      )}
    </div>
  )
}

export default SpeakQuestion

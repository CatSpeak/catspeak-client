import React, { useCallback } from "react"
import { Mic, Square } from "lucide-react"
import SpeakButton from "../SpeakButton"
import useSpeechInput from "../../hooks/useSpeechInput"
import useLearnText from "../../hooks/useLearnText"
import { BTN_GHOST, INPUT, PANEL, TEXT_MUTED, TEXT_STRONG } from "../ui"

/**
 * sr: nghe câu mẫu rồi nói lại. Có nhận giọng nói (Chrome, Edge) thì dùng micro; không có thì
 * người học đọc to và gõ lại câu vừa đọc, giống chế độ dự phòng của prototype. Server không chép được giọng nói thì
 * cũng mở ô gõ.
 * Câu trả lời bằng lời nói (speak_answer của server) có thể không có câu mẫu: khi đó hiện đề bài để người học tự trả lời.
 * `onSkip` (chỉ câu của server): bỏ qua khi không nói được, server không trừ Tim.
 */
const SpeakQuestion = ({ item, lang, answer, onAnswer, onSkip, checked }) => {
  const { q } = item
  const g = useLearnText()
  const onFinal = useCallback((text) => onAnswer({ text }), [onAnswer])
  const mic = useSpeechInput(lang, onFinal)

  return (
    <div className="flex flex-col gap-5">
      {q.say ? (
        <div className={`${PANEL} flex items-center gap-4 p-5`}>
          <SpeakButton text={q.say} lang={lang} size="lg" />
          <p className={`text-2xl font-semibold ${TEXT_STRONG}`} lang={lang}>
            {q.say}
          </p>
        </div>
      ) : (
        <p className={`text-lg font-semibold ${TEXT_STRONG}`}>{q.q}</p>
      )}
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
          {(mic.interim || answer.text) && !mic.failed && (
            <p className={`text-base ${TEXT_STRONG}`} lang={lang}>
              <span className={`mr-2 text-sm ${TEXT_MUTED}`}>{g.exercise.youSaid}:</span>
              {mic.interim || answer.text}
            </p>
          )}
        </div>
      ) : null}
      {(!mic.supported || mic.failed) && (
        <div className="flex flex-col gap-2">
          <p role={mic.failed ? "alert" : undefined} className={`text-sm ${TEXT_MUTED}`}>
            {mic.failed ? g.exercise.speechFailed : g.exercise.micUnsupported}
          </p>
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
      {onSkip && !checked && (
        <button type="button" onClick={onSkip} className={`${BTN_GHOST} self-start`}>
          {g.exercise.skip}
        </button>
      )}
    </div>
  )
}

export default SpeakQuestion

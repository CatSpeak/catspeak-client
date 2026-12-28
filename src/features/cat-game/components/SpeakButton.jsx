import React from "react"
import { Volume2 } from "lucide-react"
import { useSpeak } from "../hooks/useSpeech"
import useLearnText from "../hooks/useLearnText"

/** Nút loa đọc to một từ hoặc câu bằng giọng của trình duyệt. */
const SpeakButton = ({ text, lang, label, size = "md", className = "" }) => {
  const speak = useSpeak(lang)
  const g = useLearnText()
  const big = size === "lg"
  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation()
        speak(text)
      }}
      aria-label={label ? `${g.listen}: ${label}` : `${g.listen}: ${text}`}
      className={`inline-flex shrink-0 items-center justify-center rounded-full bg-sky-100 text-sky-700 hover:bg-sky-200 dark:bg-sky-950/50 dark:text-sky-300 dark:hover:bg-sky-900/60 cursor-pointer ${
        big ? "size-14" : "size-9"
      } ${className}`}
    >
      <Volume2 size={big ? 26 : 18} aria-hidden="true" />
    </button>
  )
}

export default SpeakButton

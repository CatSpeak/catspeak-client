import { Headphones, Keyboard, Type, File } from "lucide-react"

// Mock data: chữ giao diện để tạm ở đây, sẽ chuyển sang interactive-script/i18n khi chốt UI.

export const REVIEW_MODES = {
  WORD: "word", // nhìn nghĩa, gõ từ
  SENTENCE: "sentence", // chép câu ví dụ
  DICTATION: "dictation", // chỉ nghe, gõ lại cả câu
  FLASHCARD: "flashcard", // chỉ nhìn nghĩa, bấm để lật ra từ
}

export const MODE_OPTIONS = [
  { value: REVIEW_MODES.WORD, icon: Type, name: "Gõ từ", desc: "Nhìn nghĩa, gõ lại từ" },
  { value: REVIEW_MODES.SENTENCE, icon: Keyboard, name: "Gõ câu", desc: "Chép câu ví dụ, luyện tay" },
  { value: REVIEW_MODES.DICTATION, icon: Headphones, name: "Nghe điền", desc: "Chỉ nghe, gõ lại cả câu" },
  { value: REVIEW_MODES.FLASHCARD, icon: File, name: "Thẻ ghi nhớ", desc: "Ôn tập từ vựng bằng thẻ ghi nhớ" },
]

export const ROUND_SIZE = 10

export const PAUSED_TYPING_MODES = new Set([REVIEW_MODES.SENTENCE, REVIEW_MODES.DICTATION])


export const targetOf = (item, mode) => (mode === REVIEW_MODES.WORD ? item.word : item.example)


export const supportsMode = (item, mode) => Boolean(mode === REVIEW_MODES.WORD ? item.word : item.example)

export const speak = (text, lang = "en-US") => {
  if (!text || typeof window === "undefined" || !("speechSynthesis" in window)) return
  window.speechSynthesis.cancel()
  const u = new SpeechSynthesisUtterance(text)
  u.lang = lang
  u.rate = 0.9
  window.speechSynthesis.speak(u)
}

export const stopSpeaking = () => {
  if (typeof window !== "undefined" && "speechSynthesis" in window) window.speechSynthesis.cancel()
}

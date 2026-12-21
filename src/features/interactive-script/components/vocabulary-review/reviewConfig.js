import { Headphones, Keyboard, Type, File } from "lucide-react"

// Mock data: chữ giao diện để tạm ở đây, sẽ chuyển sang interactive-script/i18n khi chốt UI.

// Giá trị khớp enum ReviewMode của BE (word-atlas/implementation_plan.md): gửi thẳng làm `mode` khi có API.
export const REVIEW_MODES = {
  FLASHCARD: "flashcard", // nhìn từ, lật thẻ xem nghĩa
  COPY_WORD: "copy_word", // chép lại từ, gõ xong mới hiện nghĩa
  COPY_SENTENCE: "copy_sentence", // chép câu ví dụ
  DICTATION: "dictation", // nghe phát âm của từ, viết lại từ
}

// Thứ tự theo kế hoạch: Flash card -> Chép từ -> Chép câu -> Nghe viết.
export const MODE_OPTIONS = [
  { value: REVIEW_MODES.FLASHCARD, icon: File, name: "Thẻ ghi nhớ", desc: "Ôn tập từ vựng bằng thẻ ghi nhớ" },
  { value: REVIEW_MODES.COPY_WORD, icon: Type, name: "Chép từ", desc: "Gõ lại từ, gõ xong hiện nghĩa" },
  { value: REVIEW_MODES.COPY_SENTENCE, icon: Keyboard, name: "Chép câu", desc: "Chép câu ví dụ, luyện tay" },
  { value: REVIEW_MODES.DICTATION, icon: Headphones, name: "Nghe viết", desc: "Nghe phát âm, viết lại từ" },
]

export const ROUND_SIZE = 10

export const PAUSED_TYPING_MODES = new Set([REVIEW_MODES.COPY_SENTENCE, REVIEW_MODES.DICTATION])


// Chỉ Chép câu cần câu ví dụ; các chế độ còn lại làm trên chính từ đó.
const WORD_ONLY_MODES = new Set([REVIEW_MODES.FLASHCARD, REVIEW_MODES.COPY_WORD, REVIEW_MODES.DICTATION])

export const targetOf = (item, mode) => (WORD_ONLY_MODES.has(mode) ? item.word : item.example)

export const supportsMode = (item, mode) => Boolean(targetOf(item, mode))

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

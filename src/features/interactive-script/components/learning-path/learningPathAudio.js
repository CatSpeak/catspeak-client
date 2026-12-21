import { getSafeMediaUrl } from "@/shared/utils/imageUtils"
import { speak } from "../vocabulary-review/reviewConfig"

/**
 * Phát âm cho bước ôn: ưu tiên file audio của BE, không có (hoặc trình duyệt chặn, ví dụ CSP media-src)
 * thì đọc bằng Web Speech theo `ttsText` / `ttsLang` (mục 3.1 của tài liệu bàn giao).
 */
export const playLearningPathAudio = ({ audioUrl, ttsText, ttsLang = "en-US" } = {}) => {
  const tts = () => speak(ttsText, ttsLang)
  const safeUrl = getSafeMediaUrl(audioUrl)
  if (!safeUrl) return tts()
  new Audio(safeUrl).play().catch(tts)
}

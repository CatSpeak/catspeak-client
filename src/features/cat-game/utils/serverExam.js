/**
 * Đề thi thử lưu ở server (POST /v1/exams/*, CatExamAndSpeakingService). Dạng câu theo `type` của câu trong PartsJson:
 *   multiple_choice, true_false_not_given (có `options`) → chọn   { optionId }
 *   gap_fill và câu không có lựa chọn                  → gõ     { text }
 *   essay                                                → bài viết { text }, chấm theo rubric, không tính điểm thô
 *   speaking_prompt                                      → nói    { transcript } hoặc { skipped: true }
 * Phần nghe có `audioScript` (các dòng { speaker, text, questionId, pauseSec, lang }) thì đọc bằng giọng của trình
 * duyệt, như mobile làm khi đề không có file audio.
 */

/** Câu hỏi của mọi phần, theo thứ tự đề, kèm phần chứa nó (để hiện tiêu đề, hướng dẫn, đoạn đọc, audio). */
export const questionsOf = (attempt) =>
  attempt.sections.flatMap((sec) =>
    sec.parts.flatMap((part, pi) =>
      part.questions.map((q, qi) => ({ ...q, sec, part, partKey: `${sec.sectionId}:${pi}`, first: qi === 0 })),
    ),
  )

/** Cách trả lời của một câu: choice | essay | speak | text. */
export const answerKind = (q) => {
  if (q.type === "essay") return "essay"
  if (q.type === "speaking_prompt") return "speak"
  return q.options?.length ? "choice" : "text"
}

/** Đáp án server trả về là chữ, hoặc object `{ display, text, sampleText, optionId }`. */
export const keyText = (key) => {
  if (key == null) return ""
  if (typeof key !== "object") return String(key)
  return key.display ?? key.sampleText ?? key.text ?? ""
}

/** Tiếng Anh đếm từ; tiếng Trung, tiếng Nhật đếm chữ (không tính khoảng trắng). */
export const wordCount = (text, lang) =>
  lang === "en" ? text.trim().split(/\s+/).filter(Boolean).length : text.replace(/\s/g, "").length

/** Kịch bản phần nghe theo dạng useExamAudio đọc: `pause` tính bằng ms. */
export const audioSteps = (part) =>
  (part.audioScript || []).map((line) => ({
    text: line.text,
    qid: line.questionId,
    pause: (line.pauseSec || 0) * 1000,
    lang: line.lang,
  }))

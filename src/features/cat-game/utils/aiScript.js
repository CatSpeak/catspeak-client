/**
 * Chế độ kịch bản của "Nói với AI" khi chưa nối AI thật. Port từ prototype
 * `3-noi-voi-ai/062-chat-tinh-huong.js` (aiFallback, vAiSum). Điểm chỉ dựa trên độ dài câu trả lời,
 * nên UI phải ghi rõ đây là chấm ước lượng của kịch bản.
 */

/** Độ dài câu trả lời: số từ với tiếng Anh, nửa số chữ với tiếng Trung/Nhật. */
const answerLength = (text, lang) =>
  lang === "en" ? text.split(/\s+/).filter(Boolean).length : [...text.replace(/\s/g, "")].length / 2

/**
 * Lời đáp thứ `turn` (đếm từ 1) cho câu `text` của người học.
 * Trả về { reply, replyVi, score, short } — `short` = câu quá ngắn, UI chọn lời nhận xét tương ứng.
 */
export const scriptedReply = ({ lang, turn, text, replies, repliesVi }) => {
  const i = (turn - 1) % replies.length
  const w = answerLength(text, lang)
  return {
    reply: replies[i],
    replyVi: repliesVi[i],
    score: Math.min(92, 48 + Math.round(w * 8)),
    short: w < 3,
  }
}

/** Điểm trung bình các lượt và mức nhận xét (≥80 rất tốt, ≥60 khá, còn lại cố lên). */
export const summarize = (scores) => {
  const average = scores.length ? Math.round(scores.reduce((a, b) => a + b, 0) / scores.length) : 0
  return { average, tier: average >= 80 ? "great" : average >= 60 ? "good" : "tryAgain" }
}

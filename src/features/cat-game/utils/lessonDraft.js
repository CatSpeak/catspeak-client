/**
 * Nháp của một bài Lộ trình bị mất mạng giữa chừng (mobile: catgame-learn/utils/lessonDraft.ts), lưu trong
 * localStorage theo tài khoản và bài cho tới khi server nhận đủ câu trả lời và bài đã nộp. Quá 7 ngày thì bỏ.
 *   session   phản hồi của start (attemptId, exercises, hearts) để mở lại đúng lượt làm bài
 *   log       các câu đã trả lời, như log của màn làm bài; câu chưa chấm có `queued`
 *   pending   [{ exerciseId, answer }] server chưa nhận, theo thứ tự đã trả lời
 */
const MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000
const keyOf = (accountId, lessonId) => `catGame:lessonDraft:${accountId}:${lessonId}`

export const loadLessonDraft = (accountId, lessonId) => {
  if (accountId == null || lessonId == null) return null
  try {
    const raw = globalThis.localStorage?.getItem(keyOf(accountId, lessonId))
    const draft = raw ? JSON.parse(raw) : null
    if (!draft?.session?.exercises?.length || !Array.isArray(draft.log) || !Array.isArray(draft.pending)) return null
    if (Date.now() - draft.savedAt > MAX_AGE_MS) return null
    return draft
  } catch {
    return null
  }
}

export const saveLessonDraft = (accountId, lessonId, draft) => {
  if (accountId == null || lessonId == null) return
  try {
    globalThis.localStorage?.setItem(keyOf(accountId, lessonId), JSON.stringify({ ...draft, savedAt: Date.now() }))
  } catch {
    // Trình duyệt chặn hoặc hết chỗ: vẫn làm tiếp được, chỉ không mở lại được sau khi đóng trang.
  }
}

export const clearLessonDraft = (accountId, lessonId) => {
  if (accountId == null || lessonId == null) return
  try {
    globalThis.localStorage?.removeItem(keyOf(accountId, lessonId))
  } catch {
    // Như trên.
  }
}

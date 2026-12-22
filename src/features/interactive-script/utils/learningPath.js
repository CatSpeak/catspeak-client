/**
 * Hàm thuần cho learning path: ôn 4 bước cho 1 từ (API word-drill). Không phụ thuộc React.
 */

export const LEARNING_PATH_MODES = {
  FLASHCARD: "flashcard",
  COPY_WORD: "copy_word",
  COPY_SENTENCE: "copy_sentence",
  DICTATION: "dictation",
}

export const NO_EXAMPLE_SENTENCE = "NO_EXAMPLE_SENTENCE"

/**
 * Các bước sẽ chạy, theo stepOrder. Bước không khả dụng bị bỏ, trừ Chép câu thiếu câu ví dụ:
 * bước đó vẫn giữ để FE gọi AI sinh câu (`needsGeneratedSentence`).
 */
export const runnableSteps = (steps = []) =>
  [...steps]
    .sort((a, b) => a.stepOrder - b.stepOrder)
    .filter(
      (s) =>
        s.isAvailable ||
        (s.mode === LEARNING_PATH_MODES.COPY_SENTENCE && s.unavailableReason === NO_EXAMPLE_SENTENCE),
    )
    .map((s) => ({
      ...s,
      needsGeneratedSentence: !s.isAvailable && s.mode === LEARNING_PATH_MODES.COPY_SENTENCE,
    }))

/** Flash card tự chấm: Good/Easy coi là nhớ đúng. */
export const flashcardIsCorrect = (rating) => rating >= 3

/**
 * Mảng `steps` gửi lên `complete`: chỉ các bước đã làm, không trùng stepOrder/mode.
 * Bước gõ gửi `userAnswer` để BE chấm lại; flash card gửi `rating` + `isCorrect`.
 */
export const buildCompleteSteps = (results = []) => {
  const seen = new Set()
  return results
    .filter((r) => {
      if (seen.has(r.stepOrder)) return false
      seen.add(r.stepOrder)
      return true
    })
    .sort((a, b) => a.stepOrder - b.stepOrder)
    .map((r) =>
      r.mode === LEARNING_PATH_MODES.FLASHCARD
        ? {
            stepOrder: r.stepOrder,
            mode: r.mode,
            rating: r.rating,
            isCorrect: flashcardIsCorrect(r.rating),
            hintUsed: false,
            reviewDurationMs: r.reviewDurationMs,
            audioReplayCount: 0,
          }
        : {
            stepOrder: r.stepOrder,
            mode: r.mode,
            userAnswer: r.userAnswer,
            hintUsed: Boolean(r.hintUsed),
            reviewDurationMs: r.reviewDurationMs,
            audioReplayCount: r.audioReplayCount ?? 0,
          },
    )
}

/**
 * UUID v4 (36 ký tự): dùng cho clientRequestId (tối đa 58/64 ký tự) và sessionId (BE kiểu Guid).
 * crypto.randomUUID chỉ có ở secure context (https/localhost) nên tự dựng từ getRandomValues khi thiếu.
 */
export const newUuid = () => {
  if (typeof crypto !== "undefined" && crypto.randomUUID) return crypto.randomUUID()
  const b = crypto.getRandomValues(new Uint8Array(16))
  b[6] = (b[6] & 0x0f) | 0x40
  b[8] = (b[8] & 0x3f) | 0x80
  const h = Array.from(b, (x) => x.toString(16).padStart(2, "0")).join("")
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`
}

/** Giữ nguyên giữa các lần thử lại `complete` để BE không tăng lịch 2 lần. */
export const newClientRequestId = newUuid

export const RATING_LABELS = { 1: "Quên", 2: "Khó", 3: "Nhớ", 4: "Dễ" }

/** Thông báo theo mã lỗi HTTP (mục 6 của tài liệu bàn giao). */
export const learningPathErrorMessage = (error) => {
  const status = error?.status
  if (status === 404) return "Không tìm thấy từ này."
  if (status === 401) return "Phiên đăng nhập đã hết hạn, vui lòng đăng nhập lại."
  if (status === 429) return "Bạn thao tác quá nhanh, thử lại sau ít phút."
  if (status === 503) return "Máy chủ AI đang bận, thử lại sau."
  if (status === 400) return "Dữ liệu gửi lên không hợp lệ."
  return "Không kết nối được máy chủ, thử lại sau."
}

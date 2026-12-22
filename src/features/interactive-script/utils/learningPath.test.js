import { describe, expect, it } from "vitest"
import { buildCompleteSteps, LEARNING_PATH_MODES, learningPathErrorMessage, newUuid, runnableSteps } from "./learningPath"

const step = (stepOrder, mode, extra = {}) => ({ stepOrder, mode, isAvailable: true, ...extra })

describe("learningPath", () => {
  it("sắp xếp theo stepOrder và giữ bước Chép câu thiếu câu ví dụ để AI sinh câu", () => {
    const steps = runnableSteps([
      step(4, LEARNING_PATH_MODES.DICTATION, { isAvailable: false, unavailableReason: "NO_AUDIO" }),
      step(3, LEARNING_PATH_MODES.COPY_SENTENCE, { isAvailable: false, unavailableReason: "NO_EXAMPLE_SENTENCE" }),
      step(1, LEARNING_PATH_MODES.FLASHCARD),
      step(2, LEARNING_PATH_MODES.COPY_WORD),
    ])
    expect(steps.map((s) => s.stepOrder)).toEqual([1, 2, 3])
    expect(steps[2].needsGeneratedSentence).toBe(true)
    expect(steps[0].needsGeneratedSentence).toBe(false)
  })

  it("tạo payload complete: flash card gửi rating, bước gõ gửi userAnswer, bỏ bước trùng", () => {
    const payload = buildCompleteSteps([
      { stepOrder: 2, mode: LEARNING_PATH_MODES.COPY_WORD, userAnswer: "cat", reviewDurationMs: 900 },
      { stepOrder: 1, mode: LEARNING_PATH_MODES.FLASHCARD, rating: 2, reviewDurationMs: 500 },
      { stepOrder: 2, mode: LEARNING_PATH_MODES.COPY_WORD, userAnswer: "dup", reviewDurationMs: 1 },
      { stepOrder: 4, mode: LEARNING_PATH_MODES.DICTATION, userAnswer: "cat", audioReplayCount: 2, reviewDurationMs: 700 },
    ])
    expect(payload).toEqual([
      { stepOrder: 1, mode: "flashcard", rating: 2, isCorrect: false, hintUsed: false, reviewDurationMs: 500, audioReplayCount: 0 },
      { stepOrder: 2, mode: "copy_word", userAnswer: "cat", hintUsed: false, reviewDurationMs: 900, audioReplayCount: 0 },
      { stepOrder: 4, mode: "dictation", userAnswer: "cat", hintUsed: false, reviewDurationMs: 700, audioReplayCount: 2 },
    ])
  })

  it("báo lỗi theo mã HTTP", () => {
    expect(learningPathErrorMessage({ status: 404 })).toMatch(/Không tìm thấy/)
    expect(learningPathErrorMessage({ status: 429 })).toMatch(/quá nhanh/)
    expect(learningPathErrorMessage({ status: "FETCH_ERROR" })).toMatch(/Không kết nối/)
  })

  it("sinh UUID v4 hợp lệ cả khi thiếu crypto.randomUUID", () => {
    const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/
    expect(newUuid()).toMatch(UUID)
    const original = crypto.randomUUID
    try {
      Object.defineProperty(crypto, "randomUUID", { value: undefined, configurable: true })
      expect(newUuid()).toMatch(UUID)
    } finally {
      Object.defineProperty(crypto, "randomUUID", { value: original, configurable: true })
    }
  })
})

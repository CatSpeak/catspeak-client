import { describe, expect, it } from "vitest"
import { charStates, isComplete, maskChar, typingDelta, typingMetrics, typingRating } from "./reviewTyping"

describe("reviewTyping", () => {
  it("chấp nhận khác hoa thường và dấu nháy cong", () => {
    expect(isComplete("Cat", "cat")).toBe(true)
    expect(isComplete("I’m here", "I'm here")).toBe(true)
    expect(isComplete("ca", "cat")).toBe(false)
  })

  it("chỉ đếm ký tự vừa thêm, xoá không được cộng", () => {
    expect(typingDelta("ca", "cat", "cat")).toEqual({ total: 1, correct: 1 })
    expect(typingDelta("cat", "ca", "cat")).toEqual({ total: 0, correct: 0 })
    expect(typingDelta("ca", "cax", "cat")).toEqual({ total: 1, correct: 0 })
  })

  it("tính WPM theo 5 ký tự một từ", () => {
    expect(typingMetrics({ correct: 9, typed: 10, accepted: 50, ms: 60000 })).toEqual({ accuracy: 90, wpm: 10 })
    expect(typingMetrics({ correct: 0, typed: 0, accepted: 0, ms: 0 })).toEqual({ accuracy: 100, wpm: 0 })
  })

  it("tô trạng thái từng ký tự và đặt con trỏ", () => {
    expect(charStates("cat", "cx").map((c) => c.state)).toEqual(["ok", "bad", "caret"])
  })

  it("che chữ nhưng giữ dấu câu và khoảng trắng", () => {
    expect(Array.from("Hi, you!").map(maskChar).join("")).toBe("··, ···!")
  })

  it("quy đổi kết quả gõ ra mức nhớ 1..3", () => {
    expect(typingRating({ skipped: true, typed: 0, target: "cat" })).toBe(1)
    expect(typingRating({ skipped: false, typed: 5, target: "cat" })).toBe(2)
    expect(typingRating({ skipped: false, typed: 3, target: "cat" })).toBe(3)
  })

})

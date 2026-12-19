// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

const sonnerMock = vi.hoisted(() => {
  const state = { seq: 0, custom: null, dismiss: null }
  state.custom = vi.fn(() => `toast-${++state.seq}`)
  state.dismiss = vi.fn()
  return state
})

vi.mock("sonner", () => ({
  toast: {
    custom: sonnerMock.custom,
    dismiss: sonnerMock.dismiss,
  },
}))

vi.mock("@/shared/components/ui/toast/CatSpeakToast", () => ({
  default: () => null,
}))

import toast, { customToast } from "./toastBridge"

// RC-11: identical messages emitted within 700ms must collapse into one toast,
// while an explicit `id` keeps Sonner\'s in-place update contract.
describe("toastBridge dedup (RC-11)", () => {
  beforeEach(() => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date("2026-01-01T00:00:00.000Z"))
    sonnerMock.custom.mockClear()
    sonnerMock.dismiss.mockClear()
    sonnerMock.seq = 0
    customToast.clear()
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it("shows one toast for the same message emitted twice inside 700ms", () => {
    const first = toast.success("Đã duyệt vào phòng.")
    const second = toast.success("Đã duyệt vào phòng.")

    expect(sonnerMock.custom).toHaveBeenCalledTimes(1)
    expect(second).toBe(first)
  })

  it("allows the same message again after the dedup window", () => {
    toast.success("Đã duyệt vào phòng.")
    vi.advanceTimersByTime(701)
    toast.success("Đã duyệt vào phòng.")

    expect(sonnerMock.custom).toHaveBeenCalledTimes(2)
  })

  it("never blocks an explicit id (loading -> success style updates)", () => {
    toast.error("Kicked", { id: "kicked-room-42" })
    toast.error("Kicked", { id: "kicked-room-42" })

    expect(sonnerMock.custom).toHaveBeenCalledTimes(2)
  })

  it("forwards only real Sonner options to the engine", () => {
    toast.success("Saved", {
      duration: 1200,
      position: "top-right",
      summary: "CatSpeak-only",
      children: "CatSpeak-only",
      foo: "bar",
    })

    const options = sonnerMock.custom.mock.calls[0][1]
    expect(options).toMatchObject({ duration: 1200, position: "top-right" })
    expect(options).not.toHaveProperty("summary")
    expect(options).not.toHaveProperty("children")
    expect(options).not.toHaveProperty("foo")
  })
})

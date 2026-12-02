import { describe, expect, it } from "vitest"
import { isSpeakingStatsNotFound } from "./useSpeakingStats"

describe("F15: speaking stats 404 is an empty state", () => {
  it("recognizes RTK Query 404 statuses", () => {
    expect(isSpeakingStatsNotFound({ status: 404 })).toBe(true)
    expect(isSpeakingStatsNotFound({ originalStatus: 404 })).toBe(true)
  })

  it("recognizes the structured ROOM_NOT_FOUND payload", () => {
    expect(isSpeakingStatsNotFound({ data: { errorCode: "ROOM_NOT_FOUND" } })).toBe(true)
    expect(isSpeakingStatsNotFound({ data: { detail: { errorCode: "ROOM_NOT_FOUND" } } })).toBe(true)
  })

  it("does not treat other failures as an empty state", () => {
    expect(isSpeakingStatsNotFound({ status: 500 })).toBe(false)
    expect(isSpeakingStatsNotFound(undefined)).toBe(false)
  })
})

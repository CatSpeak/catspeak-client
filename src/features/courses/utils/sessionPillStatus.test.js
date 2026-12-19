import { describe, expect, it } from "vitest"
import { resolveSessionPillStatus } from "./courseUtils"

describe("resolveSessionPillStatus (M3B Future Session Pill)", () => {
  const nowMs = Date.parse("2026-09-01T10:00:00.000Z")

  it("returns LIVE when current time is within the live window before or during the session", () => {
    expect(
      resolveSessionPillStatus({
        classStatus: "TEACHING",
        startTime: "2026-09-01T10:10:00.000Z", // 10 mins ahead (inside 15m default window)
        endTime: "2026-09-01T11:30:00.000Z",
        nowMs,
      }),
    ).toBe("LIVE")

    expect(
      resolveSessionPillStatus({
        classStatus: "OPEN",
        startTime: "2026-09-01T09:30:00.000Z", // currently ongoing
        endTime: "2026-09-01T11:00:00.000Z",
        nowMs,
      }),
    ).toBe("LIVE")
  })

  it("returns UPCOMING for future TEACHING, SCHEDULED, or empty classStatus sessions", () => {
    expect(
      resolveSessionPillStatus({
        classStatus: "TEACHING",
        startTime: "2026-09-02T10:00:00.000Z",
        endTime: "2026-09-02T11:30:00.000Z",
        nowMs,
      }),
    ).toBe("UPCOMING")

    expect(
      resolveSessionPillStatus({
        classStatus: "SCHEDULED",
        startTime: "2026-09-03T10:00:00.000Z",
        nowMs,
      }),
    ).toBe("UPCOMING")

    expect(
      resolveSessionPillStatus({
        classStatus: "",
        startTime: "2026-09-04T10:00:00.000Z",
        nowMs,
      }),
    ).toBe("UPCOMING")
  })

  it("handles TBA / missing timestamps for TEACHING/SCHEDULED vs terminal statuses", () => {
    expect(
      resolveSessionPillStatus({
        classStatus: "TEACHING",
        startTime: null,
        endTime: null,
        nowMs,
      }),
    ).toBe("UPCOMING")

    expect(
      resolveSessionPillStatus({
        classStatus: "SCHEDULED",
        startTime: null,
        nowMs,
      }),
    ).toBe("SCHEDULED")

    expect(
      resolveSessionPillStatus({
        classStatus: "OPEN",
        startTime: "2026-09-05T10:00:00.000Z",
        nowMs,
      }),
    ).toBe("OPEN")

    expect(
      resolveSessionPillStatus({
        classStatus: "ARCHIVED",
        startTime: "2026-09-05T10:00:00.000Z",
        nowMs,
      }),
    ).toBe("ARCHIVED")
  })
})

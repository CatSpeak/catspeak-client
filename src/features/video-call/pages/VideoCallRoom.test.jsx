// @vitest-environment happy-dom
import { describe, expect, it } from "vitest"

// Smoke test: proves the page (and its lazy import graph) still resolves after
// the second /hubs/videochat connection and the duplicate panel trees were
// removed.
import VideoCallRoom, { default as DefaultExport } from "./VideoCallRoom"

describe("VideoCallRoom module", () => {
  it("exports the routed component", () => {
    expect(typeof VideoCallRoom).toBe("function")
    expect(DefaultExport).toBe(VideoCallRoom)
  })
})

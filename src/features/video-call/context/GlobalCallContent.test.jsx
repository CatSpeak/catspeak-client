// @vitest-environment happy-dom
import { describe, expect, it } from "vitest"

// Smoke test: the module graph must resolve after useVideoCallSignaling.js was
// deleted and the room-lifecycle handlers were rebound to the single hub.
import GlobalCallContent from "./GlobalCallContent"

describe("GlobalCallContent module", () => {
  it("exports the component without any dependency on the deleted hook", () => {
    expect(typeof GlobalCallContent).toBe("function")
  })
})

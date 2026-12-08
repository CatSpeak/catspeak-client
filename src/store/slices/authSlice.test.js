// @vitest-environment happy-dom
import { beforeEach, describe, expect, it } from "vitest"
import reducer, { logout } from "./authSlice"

describe("authSlice logout", () => {
  beforeEach(() => {
    sessionStorage.clear()
  })

  it("clears every AI chat sessionStorage bucket and keeps unrelated keys", () => {
    sessionStorage.setItem(
      "catspeak_ai_chat:7:42:session-1",
      JSON.stringify([{ id: "a" }]),
    )
    sessionStorage.setItem(
      "catspeak_ai_chat:7:43:session-2",
      JSON.stringify([{ id: "b" }]),
    )
    sessionStorage.setItem("catspeak_other_key", "keep-me")

    reducer(undefined, logout())

    expect(sessionStorage.getItem("catspeak_ai_chat:7:42:session-1")).toBeNull()
    expect(sessionStorage.getItem("catspeak_ai_chat:7:43:session-2")).toBeNull()
    expect(sessionStorage.getItem("catspeak_other_key")).toBe("keep-me")
  })
})

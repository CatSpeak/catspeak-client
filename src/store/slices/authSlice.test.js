// @vitest-environment happy-dom
import { beforeEach, describe, expect, it } from "vitest"
import reducer, { logout, setCredentials } from "./authSlice"

describe("authSlice persistence & logout", () => {
  beforeEach(() => {
    localStorage.clear()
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

  it("stores credentials in sessionStorage when remember is false and preserves session mode across refreshes", () => {
    let state = reducer(
      undefined,
      setCredentials({
        user: { accountId: 5, username: "quang" },
        token: "tok-session-1",
        refreshToken: "rt-session-1",
        remember: false,
      }),
    )

    expect(localStorage.getItem("token")).toBeNull()
    expect(localStorage.getItem("refreshToken")).toBeNull()
    expect(sessionStorage.getItem("token")).toBe("tok-session-1")
    expect(sessionStorage.getItem("refreshToken")).toBe("rt-session-1")

    // Subsequent token refresh without explicit remember flag must stay in sessionStorage
    state = reducer(
      state,
      setCredentials({
        token: "tok-session-2",
        refreshToken: "rt-session-2",
      }),
    )

    expect(localStorage.getItem("token")).toBeNull()
    expect(sessionStorage.getItem("token")).toBe("tok-session-2")
    expect(sessionStorage.getItem("refreshToken")).toBe("rt-session-2")

    // Logout wipes sessionStorage auth keys as well
    reducer(state, logout())
    expect(sessionStorage.getItem("token")).toBeNull()
    expect(sessionStorage.getItem("refreshToken")).toBeNull()
  })
})

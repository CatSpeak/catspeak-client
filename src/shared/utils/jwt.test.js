import { describe, expect, it } from "vitest"
import { decodeJwtPayload, isTokenUsable } from "./jwt"

const makeJwt = (payload) => {
  const body = btoa(JSON.stringify(payload))
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "")
  return `header.${body}.signature`
}

describe("jwt token usability", () => {
  it("accepts a JWT whose exp is in the future", () => {
    const token = makeJwt({ sub: "1", exp: Math.floor(Date.now() / 1000) + 60 })
    expect(isTokenUsable(token)).toBe(true)
    expect(decodeJwtPayload(token)).toMatchObject({ sub: "1" })
  })

  it("rejects an expired JWT", () => {
    const token = makeJwt({ sub: "1", exp: Math.floor(Date.now() / 1000) - 60 })
    expect(isTokenUsable(token)).toBe(false)
  })

  it("rejects a JWT expiring within the five-second clock-skew buffer", () => {
    const token = makeJwt({
      sub: "1",
      exp: Math.floor(Date.now() / 1000) + 3,
    })
    expect(isTokenUsable(token)).toBe(false)
  })

  it("keeps non-JWT tokens working via Boolean fallback", () => {
    expect(isTokenUsable("opaque-token")).toBe(true)
    expect(isTokenUsable("")).toBe(false)
    expect(isTokenUsable(null)).toBe(false)
  })

  it("does not throw for malformed JWT payloads", () => {
    expect(() => isTokenUsable("a.%%%.c")).not.toThrow()
    expect(isTokenUsable("a.%%%.c")).toBe(true)
  })
})

import { describe, expect, it } from "vitest"
import { buildLivekitTokenRequest } from "./livekitApi"

describe("F2: LiveKit token request payload", () => {
  it("sends roomId only and never roomName", () => {
    expect(buildLivekitTokenRequest({ roomId: 12, roomName: "class-4" })).toEqual({
      roomId: 12,
    })
  })

  it("sends sessionId for class/breakout joins", () => {
    expect(buildLivekitTokenRequest({ sessionId: 99 })).toEqual({ sessionId: 99 })
  })

  it("returns an empty body when no server-resolved id is supplied", () => {
    expect(buildLivekitTokenRequest({})).toEqual({})
    expect(buildLivekitTokenRequest()).toEqual({})
  })

  it("keeps zero-valued ids explicit", () => {
    expect(buildLivekitTokenRequest({ roomId: 0 })).toEqual({ roomId: 0 })
  })
})

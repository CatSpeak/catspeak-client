// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from "vitest"
import { configureStore } from "@reduxjs/toolkit"
import { baseApi } from "./baseApi"
import { buildLivekitTokenRequest, livekitApi } from "./livekitApi"

const authReducer = (state = { token: null, user: null }) => state
const serverStatusReducer = (state = { isServerDown: false }) => state

const createTestStore = () =>
  configureStore({
    reducer: {
      api: baseApi.reducer,
      auth: authReducer,
      serverStatus: serverStatusReducer,
    },
    middleware: (getDefaultMiddleware) =>
      getDefaultMiddleware({ serializableCheck: false }).concat(baseApi.middleware),
  })

afterEach(() => {
  vi.unstubAllGlobals()
})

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

  it("wires buildLivekitTokenRequest into the real getLivekitToken endpoint", async () => {
    let capturedRequest
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input, init) => {
        const request = input instanceof Request ? input : new Request(input, init)
        capturedRequest = {
          url: request.url,
          method: request.method,
          body: await request.clone().text(),
        }
        return new Response(
          JSON.stringify({ server_url: "wss://livekit.test", participant_token: "token" }),
          { status: 200, headers: { "content-type": "application/json" } },
        )
      }),
    )

    const store = createTestStore()
    await store
      .dispatch(
        livekitApi.endpoints.getLivekitToken.initiate({
          roomId: 42,
          sessionId: 99,
          roomName: "hack",
        }),
      )
      .unwrap()

    expect(capturedRequest.url).toContain("/api/livekit/token")
    expect(capturedRequest.method).toBe("POST")
    expect(JSON.parse(capturedRequest.body)).toEqual({ roomId: 42, sessionId: 99 })
    expect(JSON.parse(capturedRequest.body)).not.toHaveProperty("roomName")
  })
})

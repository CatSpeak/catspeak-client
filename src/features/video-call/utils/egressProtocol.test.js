// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from "vitest"

import {
  EGRESS_ASSET_TOKEN_HEADER,
  fetchEgressPresentationState,
  fetchEgressSlideBlobUrl,
  parseEgressQueryParams,
  signalEgressEndRecording,
  signalEgressStartRecording,
} from "./egressProtocol"

afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  delete window.START_RECORDING
  delete window.END_RECORDING
})

describe("parseEgressQueryParams", () => {
  it("accepts valid wss URL, token, and optional sessionId, egressAssetToken, and layout", () => {
    const search = new URLSearchParams({
      url: "wss://livekit2.catspeak.com.vn",
      token: "lk-jwt-token",
      sessionId: "42",
      egressAssetToken: "asset-hs256-token",
      layout: "speaker-light",
    }).toString()

    expect(parseEgressQueryParams(`?${search}`)).toEqual({
      valid: true,
      url: "wss://livekit2.catspeak.com.vn/",
      token: "lk-jwt-token",
      layout: "speaker-light",
      sessionId: 42,
      egressAssetToken: "asset-hs256-token",
    })
  })

  it("defaults layout to speaker-dark and omits optional sessionId/egressAssetToken when absent", () => {
    const search = new URLSearchParams({
      url: "wss://livekit2.catspeak.com.vn",
      token: "lk-jwt-token",
    }).toString()

    expect(parseEgressQueryParams(search)).toEqual({
      valid: true,
      url: "wss://livekit2.catspeak.com.vn/",
      token: "lk-jwt-token",
      layout: "speaker-dark",
      sessionId: null,
      egressAssetToken: null,
    })
  })

  it("accepts ws://localhost:7880 and http://127.0.0.1:7880 for local egress", () => {
    const localhostResult = parseEgressQueryParams(
      "?url=ws%3A%2F%2Flocalhost%3A7880&token=dev-token",
    )
    expect(localhostResult).toMatchObject({
      valid: true,
      url: "ws://localhost:7880/",
      token: "dev-token",
    })

    const loopbackResult = parseEgressQueryParams(
      "?url=http%3A%2F%2F127.0.0.1%3A7880&token=dev-token",
    )
    expect(loopbackResult).toMatchObject({
      valid: true,
      url: "http://127.0.0.1:7880/",
      token: "dev-token",
    })
  })

  it("rejects missing url or missing token", () => {
    expect(parseEgressQueryParams("?token=abc")).toEqual({
      valid: false,
      reason: "missing-url",
    })
    expect(
      parseEgressQueryParams("?url=wss%3A%2F%2Flivekit2.catspeak.com.vn"),
    ).toEqual({
      valid: false,
      reason: "missing-token",
    })
    expect(parseEgressQueryParams("")).toEqual({
      valid: false,
      reason: "missing-url",
    })
  })

  it.each([
    ["ws://remote.example.com", "unsupported-url-protocol"],
    ["javascript:alert(1)", "unsupported-url-protocol"],
    ["file:///etc/passwd", "unsupported-url-protocol"],
    ["//evil.test/room", "invalid-url"],
    ["https://livekit2.catspeak.com.vn\\evil", "invalid-url"],
    ["wss://livekit2.catspeak.com.vn/a\rb", "invalid-url"],
    ["wss://livekit2.catspeak.com.vn/a\nb", "invalid-url"],
    ["wss://livekit2.catspeak.com.vn\n", "invalid-url"],
    ["wss://livekit2.catspeak.com.vn\r", "invalid-url"],
    ["wss://livekit2.catspeak.com.vn\t", "invalid-url"],
    ["wss://livekit2.catspeak.com.vn/\0", "invalid-url"],
    ["wss://user:pass@livekit2.catspeak.com.vn", "invalid-url-userinfo"],
  ])("rejects unsafe url %s (%s)", (unsafeUrl, expectedReason) => {
    const search = new URLSearchParams({
      url: unsafeUrl,
      token: "lk-jwt-token",
    }).toString()

    expect(parseEgressQueryParams(`?${search}`)).toEqual({
      valid: false,
      reason: expectedReason,
    })
  })

  it("rejects control characters in token, egressAssetToken, or layout and invalid sessionId", () => {
    expect(
      parseEgressQueryParams(
        `?${new URLSearchParams({
          url: "wss://livekit2.catspeak.com.vn",
          token: "bad\ntoken",
        }).toString()}`,
      ),
    ).toEqual({ valid: false, reason: "invalid-token" })

    for (const trailingToken of ["ok-token\n", "ok-token\r", "ok-token\t"]) {
      expect(
        parseEgressQueryParams(
          `?${new URLSearchParams({
            url: "wss://livekit2.catspeak.com.vn",
            token: trailingToken,
          }).toString()}`,
        ),
      ).toEqual({ valid: false, reason: "invalid-token" })
    }

    expect(
      parseEgressQueryParams(
        `?${new URLSearchParams({
          url: "wss://livekit2.catspeak.com.vn",
          token: "ok-token",
          egressAssetToken: "bad\0asset",
        }).toString()}`,
      ),
    ).toEqual({ valid: false, reason: "invalid-asset-token" })

    expect(
      parseEgressQueryParams(
        `?${new URLSearchParams({
          url: "wss://livekit2.catspeak.com.vn",
          token: "ok-token",
          layout: "speaker\r",
        }).toString()}`,
      ),
    ).toEqual({ valid: false, reason: "invalid-layout" })

    for (const badSessionId of ["0", "-1", "abc", "1.5"]) {
      expect(
        parseEgressQueryParams(
          `?${new URLSearchParams({
            url: "wss://livekit2.catspeak.com.vn",
            token: "ok-token",
            sessionId: badSessionId,
          }).toString()}`,
        ),
      ).toEqual({ valid: false, reason: "invalid-session-id" })
    }
  })
})

describe("signalEgressStartRecording & signalEgressEndRecording", () => {
  it("invokes window.START_RECORDING and logs START_RECORDING marker", () => {
    const startSpy = vi.fn()
    const logSpy = vi.spyOn(console, "log").mockImplementation(() => {})
    window.START_RECORDING = startSpy

    signalEgressStartRecording()

    expect(startSpy).toHaveBeenCalledTimes(1)
    expect(logSpy).toHaveBeenCalledWith("START_RECORDING")
  })

  it("invokes window.END_RECORDING and logs END_RECORDING marker", () => {
    const endSpy = vi.fn()
    const logSpy = vi.spyOn(console, "log").mockImplementation(() => {})
    window.END_RECORDING = endSpy

    signalEgressEndRecording()

    expect(endSpy).toHaveBeenCalledTimes(1)
    expect(logSpy).toHaveBeenCalledWith("END_RECORDING")
  })

  it("logs markers cleanly even when window hooks are not defined", () => {
    const logSpy = vi.spyOn(console, "log").mockImplementation(() => {})

    expect(() => signalEgressStartRecording()).not.toThrow()
    expect(() => signalEgressEndRecording()).not.toThrow()
    expect(logSpy).toHaveBeenNthCalledWith(1, "START_RECORDING")
    expect(logSpy).toHaveBeenNthCalledWith(2, "END_RECORDING")
  })
})

describe("fetchEgressPresentationState", () => {
  it("fails closed without calling fetch when sessionId or egressAssetToken is missing or invalid", async () => {
    const fetchMock = vi.fn()
    vi.stubGlobal("fetch", fetchMock)

    await expect(fetchEgressPresentationState()).resolves.toBeNull()
    await expect(
      fetchEgressPresentationState({ sessionId: 42 }),
    ).resolves.toBeNull()
    await expect(
      fetchEgressPresentationState({ egressAssetToken: "asset-tok" }),
    ).resolves.toBeNull()
    await expect(
      fetchEgressPresentationState({
        sessionId: 0,
        egressAssetToken: "asset-tok",
      }),
    ).resolves.toBeNull()
    await expect(
      fetchEgressPresentationState({
        sessionId: 42,
        egressAssetToken: "   ",
      }),
    ).resolves.toBeNull()
    await expect(
      fetchEgressPresentationState({
        sessionId: 42,
        egressAssetToken: "bad\ntoken",
      }),
    ).resolves.toBeNull()

    expect(fetchMock).not.toHaveBeenCalled()
  })

  it("sends X-Egress-Asset-Token header, omits token from URL query string, and unwraps data", async () => {
    const payload = { presentationId: "deck-1", currentPage: 2, pageCount: 5 }
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ data: payload }),
    })
    vi.stubGlobal("fetch", fetchMock)

    const result = await fetchEgressPresentationState({
      sessionId: 42,
      egressAssetToken: "secret-asset-token",
    })

    expect(result).toEqual(payload)
    expect(fetchMock).toHaveBeenCalledTimes(1)
    const [requestUrl, requestInit] = fetchMock.mock.calls[0]
    expect(requestUrl).toContain("/livekit/sessions/42/presentation/egress/state")
    expect(requestUrl).not.toContain("egressAssetToken")
    expect(requestUrl).not.toContain("secret-asset-token")
    expect(requestInit.method).toBe("GET")
    expect(requestInit.headers).toEqual({
      [EGRESS_ASSET_TOKEN_HEADER]: "secret-asset-token",
    })
  })

  it("returns null on non-ok HTTP responses", async () => {
    const fetchMock = vi.fn().mockResolvedValue({ ok: false, status: 403 })
    vi.stubGlobal("fetch", fetchMock)

    await expect(
      fetchEgressPresentationState({
        sessionId: 42,
        egressAssetToken: "secret-asset-token",
      }),
    ).resolves.toBeNull()
  })
})

describe("fetchEgressSlideBlobUrl", () => {
  it("fails closed without calling fetch when sessionId, egressAssetToken, or pageIndex is missing/invalid", async () => {
    const fetchMock = vi.fn()
    vi.stubGlobal("fetch", fetchMock)

    await expect(fetchEgressSlideBlobUrl()).resolves.toBeNull()
    await expect(
      fetchEgressSlideBlobUrl({ sessionId: 42, pageIndex: 1 }),
    ).resolves.toBeNull()
    await expect(
      fetchEgressSlideBlobUrl({
        egressAssetToken: "secret-asset-token",
        pageIndex: 1,
      }),
    ).resolves.toBeNull()
    await expect(
      fetchEgressSlideBlobUrl({
        sessionId: 42,
        egressAssetToken: "secret-asset-token",
        pageIndex: 0,
      }),
    ).resolves.toBeNull()

    expect(fetchMock).not.toHaveBeenCalled()
  })

  it("sends X-Egress-Asset-Token header, omits egressAssetToken from URL, and returns object URL for raster images", async () => {
    const fakeBlob = new Blob(["webp-bytes"], { type: "image/webp" })
    const createObjectUrlSpy = vi
      .spyOn(URL, "createObjectURL")
      .mockReturnValue("blob:http://localhost:3000/slide-2")
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      headers: { get: () => "image/webp" },
      blob: async () => fakeBlob,
    })
    vi.stubGlobal("fetch", fetchMock)

    const result = await fetchEgressSlideBlobUrl({
      sessionId: 42,
      pageIndex: 2,
      deckId: "deck-1",
      egressAssetToken: "secret-asset-token",
    })

    expect(result).toBe("blob:http://localhost:3000/slide-2")
    expect(createObjectUrlSpy).toHaveBeenCalledWith(fakeBlob)

    const [requestUrl, requestInit] = fetchMock.mock.calls[0]
    expect(requestUrl).toContain(
      "/livekit/sessions/42/presentation/egress/pages/2?deckId=deck-1",
    )
    expect(requestUrl).not.toContain("egressAssetToken")
    expect(requestUrl).not.toContain("secret-asset-token")
    expect(requestInit.headers).toEqual({
      [EGRESS_ASSET_TOKEN_HEADER]: "secret-asset-token",
    })
  })

  it.each([
    ["image/svg+xml", "image/svg+xml"],
    ["image/svg+xml; charset=utf-8", "image/svg+xml"],
    ["text/html", "text/html"],
    ["application/json", "application/json"],
    ["", ""],
    ["image/webp", "image/svg+xml"],
  ])(
    "rejects unsafe or non-raster content type (header=%s, blob=%s)",
    async (headerType, blobType) => {
      const createObjectUrlSpy = vi.spyOn(URL, "createObjectURL")
      const fetchMock = vi.fn().mockResolvedValue({
        ok: true,
        headers: { get: () => headerType },
        blob: async () => new Blob(["payload"], { type: blobType }),
      })
      vi.stubGlobal("fetch", fetchMock)

      const result = await fetchEgressSlideBlobUrl({
        sessionId: 42,
        pageIndex: 1,
        egressAssetToken: "secret-asset-token",
      })

      expect(result).toBeNull()
      expect(createObjectUrlSpy).not.toHaveBeenCalled()
    },
  )
})

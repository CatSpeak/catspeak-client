// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import {
  buildPitCertificateFileName,
  downloadInstructorPitCertificateXml,
} from "../api/payoutsApi"

const mocks = vi.hoisted(() => ({
  state: { auth: { token: "tok-1" } },
  dispatch: vi.fn(),
  ensureRefresh: vi.fn(),
  triggerDownload: vi.fn(),
}))

vi.mock("@/store", () => ({
  store: {
    getState: () => mocks.state,
    dispatch: mocks.dispatch,
  },
}))

vi.mock("@/store/api/baseApi", () => ({
  baseApi: {
    injectEndpoints: ({ endpoints }) =>
      endpoints({
        query: (config) => config,
        mutation: (config) => config,
      }),
  },
  ensureRefresh: (...args) => mocks.ensureRefresh(...args),
}))

vi.mock("@/shared/utils/fileDownload", () => ({
  triggerFileDownloadFromResult: (...args) => mocks.triggerDownload(...args),
}))

const originalFetch = globalThis.fetch

describe("buildPitCertificateFileName", () => {
  it("builds the series and padded sequential number file name", () => {
    expect(
      buildPitCertificateFileName({
        seriesSymbol: "CT/2026T",
        sequentialNumber: 1,
      }),
    ).toBe("03_TNCN_CT_2026T_0000001.xml")
  })

  it("keeps only safe characters from the certificate id fallback", () => {
    expect(
      buildPitCertificateFileName({ id: "abc-123_XY" }),
    ).toBe("03_TNCN_CERT_abc-123_XY.xml")
    expect(
      buildPitCertificateFileName({ id: "cert/../42" }),
    ).toBe("03_TNCN_CERT_cert42.xml")
  })

  it("falls back to certificate when the id is empty or unsafe", () => {
    expect(buildPitCertificateFileName({})).toBe(
      "03_TNCN_CERT_certificate.xml",
    )
    expect(buildPitCertificateFileName({ id: "../../!!" })).toBe(
      "03_TNCN_CERT_certificate.xml",
    )
    expect(buildPitCertificateFileName()).toBe(
      "03_TNCN_CERT_certificate.xml",
    )
  })
})

describe("downloadInstructorPitCertificateXml", () => {
  beforeEach(() => {
    mocks.state = { auth: { token: "tok-1" } }
    mocks.dispatch.mockReset()
    mocks.ensureRefresh.mockReset()
    mocks.triggerDownload.mockReset()
    globalThis.fetch = vi.fn()
  })

  afterEach(() => {
    vi.unstubAllEnvs()
    globalThis.fetch = originalFetch
  })

  it("retries once after 401 with credentials include and the refreshed token", async () => {
    vi.stubEnv("VITE_API_BASE_URL", "/api")
    const blob = new Blob(["<xml/>"])
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({ ok: false, status: 401 })
      .mockResolvedValueOnce({ ok: true, status: 200, blob: () => Promise.resolve(blob) })
    globalThis.fetch = fetchMock
    mocks.ensureRefresh.mockImplementation(async () => {
      mocks.state.auth.token = "tok-2"
      return true
    })

    const certificate = { id: 501, seriesSymbol: "CT/2026T", sequentialNumber: 3 }
    await expect(
      downloadInstructorPitCertificateXml(501, certificate),
    ).resolves.toBe(blob)

    expect(mocks.ensureRefresh).toHaveBeenCalledTimes(1)
    expect(mocks.ensureRefresh).toHaveBeenCalledWith(
      { getState: expect.any(Function), dispatch: mocks.dispatch },
      {},
      "pit-certificate-401",
      "tok-1",
    )
    expect(fetchMock).toHaveBeenCalledTimes(2)
    expect(fetchMock).toHaveBeenNthCalledWith(
      1,
      "/api/v1/billing/instructor/pit-certificates/501/download",
      expect.objectContaining({
        method: "GET",
        credentials: "include",
        headers: { Authorization: "Bearer tok-1" },
      }),
    )
    expect(fetchMock).toHaveBeenNthCalledWith(
      2,
      "/api/v1/billing/instructor/pit-certificates/501/download",
      expect.objectContaining({
        method: "GET",
        credentials: "include",
        headers: { Authorization: "Bearer tok-2" },
      }),
    )
    expect(mocks.triggerDownload).toHaveBeenCalledWith(
      blob,
      "03_TNCN_CT_2026T_0000003.xml",
    )
  })

  it("does not retry when the refresh fails", async () => {
    vi.stubEnv("VITE_API_BASE_URL", "/api")
    const fetchMock = vi.fn().mockResolvedValue({ ok: false, status: 401 })
    globalThis.fetch = fetchMock
    mocks.ensureRefresh.mockResolvedValue(false)

    await expect(
      downloadInstructorPitCertificateXml(501, { id: 501 }),
    ).rejects.toThrow("PIT certificate download failed (401)")
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  it("rejects untrusted API base origins before fetching", async () => {
    vi.stubEnv("VITE_API_BASE_URL", "https://evil.example")
    const fetchMock = vi.fn()
    globalThis.fetch = fetchMock

    await expect(
      downloadInstructorPitCertificateXml(501, { id: 501 }),
    ).rejects.toThrow("Untrusted API origin for PIT certificate download")
    expect(fetchMock).not.toHaveBeenCalled()
    expect(mocks.ensureRefresh).not.toHaveBeenCalled()
  })
})

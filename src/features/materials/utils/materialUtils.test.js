import { describe, expect, it, vi } from "vitest"

const downloadAuthenticatedFile = vi.hoisted(() => vi.fn())

vi.mock("@/shared/utils/authenticatedMedia", () => ({
  downloadAuthenticatedFile,
}))

import { downloadFile, withDownloadParam } from "./materialUtils"

describe("F8: personal material download flag", () => {
  it("adds download=true for personal media URLs", () => {
    expect(withDownloadParam("/api/media/personal/42")).toBe("/api/media/personal/42?download=true")
    expect(withDownloadParam("/api/media/personal/42?shareToken=abc")).toBe(
      "/api/media/personal/42?shareToken=abc&download=true",
    )
  })

  it("does not duplicate an existing download=true", () => {
    expect(withDownloadParam("/api/media/personal/42?download=true")).toBe(
      "/api/media/personal/42?download=true",
    )
  })

  it("leaves class/public material and preview URLs unchanged", () => {
    expect(withDownloadParam("/api/media/materials/42")).toBe("/api/media/materials/42")
    expect(withDownloadParam("https://cdn.example.com/avatars/a.png")).toBe(
      "https://cdn.example.com/avatars/a.png",
    )
  })

  it("is null-safe", () => {
    expect(withDownloadParam(null)).toBeNull()
    expect(withDownloadParam(undefined)).toBeUndefined()
  })

  it("downloadFile sends download=true for personal materials", async () => {
    downloadAuthenticatedFile.mockReset()

    await downloadFile({ fileUrl: "/api/media/personal/12", fileName: "a.pdf" })

    expect(downloadAuthenticatedFile).toHaveBeenCalledWith(
      "/api/media/personal/12?download=true",
      "a.pdf",
    )
  })

  it("downloadFile never rewrites class/public files", async () => {
    downloadAuthenticatedFile.mockReset()

    await downloadFile({ fileUrl: "/api/media/materials/12", fileName: "a.pdf" })

    expect(downloadAuthenticatedFile).toHaveBeenCalledWith("/api/media/materials/12", "a.pdf")
  })
})

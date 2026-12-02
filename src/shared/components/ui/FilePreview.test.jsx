// @vitest-environment happy-dom
import { describe, expect, it } from "vitest"
import { getSafePreviewUrl } from "./FilePreview"

describe("FilePreview URL resolution (H5/CS-21)", () => {
  it("resolves relative /uploads and /api/media paths before rendering", () => {
    const uploads = getSafePreviewUrl("/uploads/lesson-notes.pdf")
    expect(uploads).toBeTruthy()
    expect(uploads.startsWith("/")).toBe(false)
    expect(uploads.endsWith("/uploads/lesson-notes.pdf")).toBe(true)

    expect(getSafePreviewUrl("/api/media/12345")).toBe("/api/media/12345")
  })

  it("never lets javascript: or a document data URL reach an iframe", () => {
    expect(getSafePreviewUrl("javascript:alert(1)")).toBeNull()
    expect(getSafePreviewUrl("data:application/pdf;base64,JVBERi0=")).toBeNull()
    expect(getSafePreviewUrl("data:text/html;base64,PHNjcmlwdD4=")).toBeNull()
  })

  it("allows only explicitly safe raster data URLs for image thumbnails", () => {
    const png = "data:image/png;base64,iVBORw0KGgo="
    expect(getSafePreviewUrl(png)).toBe(png)
    expect(getSafePreviewUrl("data:image/svg+xml;base64,PHN2Zz4=")).toBeNull()
  })
})

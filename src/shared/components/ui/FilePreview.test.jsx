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

  it("keeps same-origin blob object URLs so newly picked files can preview (V1)", () => {
    const blob = `blob:${window.location.origin}/2b6a1b6e-4a7f-4c1d-9e6d-1234567890ab`
    expect(getSafePreviewUrl(blob)).toBe(blob)
  })

  it("rejects cross-origin, opaque and malformed blob URLs", () => {
    expect(getSafePreviewUrl("blob:https://evil.example/uuid")).toBeNull()
    expect(getSafePreviewUrl("blob:null/uuid")).toBeNull()
    expect(getSafePreviewUrl(`blob:${window.location.origin}/uu\\id`)).toBeNull()
    expect(getSafePreviewUrl(`blob:${window.location.origin}/uu\u0000id`)).toBeNull()
  })

  it("resolves /uploads and CDN URLs and still blocks dangerous data types", () => {
    const uploads = getSafePreviewUrl("/uploads/lesson-notes.pdf")
    expect(uploads.endsWith("/uploads/lesson-notes.pdf")).toBe(true)

    const cdn = "https://cdn.catspeak.com.vn/materials/deck.pptx"
    expect(getSafePreviewUrl(cdn)).toBe(cdn)

    expect(getSafePreviewUrl("javascript:alert(1)")).toBeNull()
    expect(getSafePreviewUrl("data:text/html;base64,PHNjcmlwdD4=")).toBeNull()
    expect(getSafePreviewUrl("data:application/pdf;base64,JVBERi0=")).toBeNull()
    expect(getSafePreviewUrl("data:image/svg+xml;base64,PHN2Zz4=")).toBeNull()
  })
})

// @vitest-environment happy-dom
import React, { act } from "react"
import { createRoot } from "react-dom/client"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

const recordViewMock = vi.hoisted(() => vi.fn(() => Promise.resolve()))

vi.mock("@/store/api/materialApi", () => ({
  useRecordMaterialViewMutation: () => [recordViewMock],
}))
vi.mock("@/shared/components/ui/Modal", () => ({
  default: ({ children, title }) => (
    <div>
      {title}
      {children}
    </div>
  ),
}))
vi.mock("@/shared/components/ui/FilePreview", () => ({
  default: () => <div data-testid="file-preview" />,
  getSafePreviewUrl: () => null,
}))
vi.mock("@/features/materials/utils/materialUtils", () => ({
  downloadFile: vi.fn(),
}))

import FilePreviewModal, { getSafeOpenUrl } from "./FilePreviewModal"
import { downloadFile } from "@/features/materials/utils/materialUtils"
import { IMAGE_BASE_URL } from "@/shared/utils/imageUtils"
import { translations } from "@/shared/i18n"

const DOWNLOAD_TITLE = translations.vi.download
const OPEN_TITLE = translations.vi.openInNewTab

describe("FilePreviewModal (CS-21 / F8)", () => {
  let container
  let root
  let openSpy

  beforeEach(() => {
    container = document.createElement("div")
    document.body.appendChild(container)
    root = createRoot(container)
    openSpy = vi.spyOn(window, "open").mockImplementation(() => null)
    vi.mocked(downloadFile).mockClear()
    recordViewMock.mockClear()
  })

  afterEach(() => {
    act(() => root.unmount())
    container.remove()
    openSpy.mockRestore()
  })

  const hasTitle = (title) =>
    Array.from(container.querySelectorAll("[title]")).some(
      (element) => element.getAttribute("title") === title,
    )

  const renderModal = (props) => {
    act(() => {
      root.render(<FilePreviewModal open onClose={() => {}} {...props} />)
    })
  }

  it("never opens a javascript: URL even though getImageUrl would make it look safe", () => {
    renderModal({ item: { fileUrl: "javascript:alert(1)", fileName: "x.png" } })

    expect(hasTitle(OPEN_TITLE)).toBe(false)
    expect(hasTitle(DOWNLOAD_TITLE)).toBe(false)
  })

  it("rejects protocol-relative and backslash-smuggled media paths", () => {
    renderModal({
      item: { fileUrl: "/\\evil.example/x", fileName: "x.png" },
    })
    expect(hasTitle(OPEN_TITLE)).toBe(false)

    renderModal({
      item: { fileUrl: "//evil.example/x", fileName: "x.png" },
    })
    expect(hasTitle(OPEN_TITLE)).toBe(false)
  })

  it("lets the owner download their own view-only material", () => {
    renderModal({
      isOwner: true,
      item: {
        fileUrl: "/api/media/123",
        fileName: "x.pdf",
        allowDownload: false,
      },
    })

    expect(hasTitle(DOWNLOAD_TITLE)).toBe(true)
    expect(hasTitle(OPEN_TITLE)).toBe(true)
  })

  it("hides download/open actions for a view-only material owned by someone else", () => {
    renderModal({
      item: {
        fileUrl: "/api/media/123",
        fileName: "x.pdf",
        allowDownload: false,
      },
    })

    expect(hasTitle(DOWNLOAD_TITLE)).toBe(false)
    expect(hasTitle(OPEN_TITLE)).toBe(false)
  })

  const clickTitle = (title) => {
    const element = Array.from(container.querySelectorAll("[title]")).find(
      (node) => node.getAttribute("title") === title,
    )
    act(() => element.click())
  }

  it("does not record a view for private materials", () => {
    renderModal({
      item: { id: 42, fileUrl: "/api/media/123", fileName: "x.pdf", isPublic: false },
    })

    expect(recordViewMock).not.toHaveBeenCalled()
  })

  it("records a view only for public materials", () => {
    renderModal({
      item: { id: 42, fileUrl: "/api/media/123", fileName: "x.pdf", isPublic: true },
    })

    expect(recordViewMock).toHaveBeenCalledWith(42)
  })

  it("normalises /uploads paths to the API origin and rejects dangerous schemes", () => {
    expect(getSafeOpenUrl("/uploads/notes.pdf")).toBe(
      `${IMAGE_BASE_URL}/uploads/notes.pdf`,
    )
    expect(getSafeOpenUrl("javascript:alert(1)")).toBeNull()
    expect(getSafeOpenUrl("data:text/html;base64,PHNjcmlwdD4=")).toBeNull()
    expect(getSafeOpenUrl("//evil.example/x")).toBeNull()
  })

  it("downloads non-protected public URLs without fetch/downloadFile", () => {
    renderModal({
      item: { fileUrl: "/uploads/notes.pdf", fileName: "notes.pdf" },
    })

    clickTitle(DOWNLOAD_TITLE)

    expect(downloadFile).not.toHaveBeenCalled()
    expect(openSpy).toHaveBeenCalledWith(
      `${IMAGE_BASE_URL}/uploads/notes.pdf`,
      "_blank",
      "noopener,noreferrer",
    )
  })

  it("still uses downloadFile for protected /api/media paths", () => {
    renderModal({
      item: { fileUrl: "/api/media/123", fileName: "x.pdf", allowDownload: true },
    })

    clickTitle(DOWNLOAD_TITLE)

    expect(downloadFile).toHaveBeenCalledWith({
      fileUrl: "/api/media/123",
      fileName: "x.pdf",
    })
    expect(openSpy).not.toHaveBeenCalled()
  })
})

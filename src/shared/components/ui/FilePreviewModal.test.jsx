// @vitest-environment happy-dom
import React, { act } from "react"
import { createRoot } from "react-dom/client"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

vi.mock("@/store/api/materialApi", () => ({
  useRecordMaterialViewMutation: () => [vi.fn()],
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

import FilePreviewModal from "./FilePreviewModal"

describe("FilePreviewModal (CS-21 / F8)", () => {
  let container
  let root

  beforeEach(() => {
    container = document.createElement("div")
    document.body.appendChild(container)
    root = createRoot(container)
  })

  afterEach(() => {
    act(() => root.unmount())
    container.remove()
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

    expect(hasTitle("Mở trong tab mới")).toBe(false)
    expect(hasTitle("Tải xuống")).toBe(false)
  })

  it("rejects protocol-relative and backslash-smuggled media paths", () => {
    renderModal({
      item: { fileUrl: "/\\evil.example/x", fileName: "x.png" },
    })
    expect(hasTitle("Mở trong tab mới")).toBe(false)

    renderModal({
      item: { fileUrl: "//evil.example/x", fileName: "x.png" },
    })
    expect(hasTitle("Mở trong tab mới")).toBe(false)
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

    expect(hasTitle("Tải xuống")).toBe(true)
    expect(hasTitle("Mở trong tab mới")).toBe(true)
  })

  it("hides download/open actions for a view-only material owned by someone else", () => {
    renderModal({
      item: {
        fileUrl: "/api/media/123",
        fileName: "x.pdf",
        allowDownload: false,
      },
    })

    expect(hasTitle("Tải xuống")).toBe(false)
    expect(hasTitle("Mở trong tab mới")).toBe(false)
  })
})

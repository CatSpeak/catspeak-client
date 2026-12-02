// @vitest-environment happy-dom
import React from "react"
import { createRoot } from "react-dom/client"
import { act } from "react"
import { beforeEach, describe, expect, it, vi } from "vitest"
import PublicMaterialModal from "./PublicMaterialModal"

const mocks = vi.hoisted(() => ({
  filePreviewProps: null,
}))

vi.mock("@/shared/context/LanguageContext", () => ({
  useLanguage: () => ({ t: { materials: {} } }),
}))
vi.mock("@/shared/hooks/useTimezone", () => ({
  useTimezone: () => ({ formatDate: (value) => String(value) }),
}))
vi.mock("@/shared/components/ui/Modal", () => ({
  default: ({ children }) => <div>{children}</div>,
}))
vi.mock("@/shared/components/ui/buttons", () => ({
  IconButton: ({ children }) => <button>{children}</button>,
  PillButton: ({ children }) => <button>{children}</button>,
}))
vi.mock("@/shared/components/ui/FilePreview", () => ({
  default: (props) => {
    mocks.filePreviewProps = props
    return <div data-testid="file-preview" />
  },
}))
vi.mock("./FileDetailModal", () => ({ default: () => null }))
vi.mock("./SaveSharedMaterialModal", () => ({ default: () => null }))
vi.mock("@/store/api/materialApi", () => ({
  useRecordMaterialDownloadMutation: () => [vi.fn()],
  useRecordMaterialViewMutation: () => [vi.fn()],
  useRecordFolderViewMutation: () => [vi.fn()],
  useRecordFolderDownloadMutation: () => [vi.fn()],
}))
vi.mock("../../utils/zipDownloader", () => ({ downloadFolderAsZip: vi.fn() }))
vi.mock("../../utils/materialUtils", () => ({
  downloadFile: vi.fn(),
  formatSize: () => "",
}))

const render = () => {
  const container = document.createElement("div")
  document.body.appendChild(container)
  const root = createRoot(container)
  act(() => {
    root.render(
      <PublicMaterialModal
        open
        onClose={() => {}}
        item={{
          id: 7,
          fileUrl: "/api/media/7",
          fileName: "lesson.docx",
          contentType: "application/msword",
          allowDownload: false,
        }}
      />,
    )
  })
  return { container, root }
}

describe("PublicMaterialModal download grants (F8/H5)", () => {
  beforeEach(() => {
    mocks.filePreviewProps = null
  })

  it("passes allowDownload=false so Office documents cannot be downloaded", () => {
    const { container, root } = render()

    expect(mocks.filePreviewProps).toBeTruthy()
    expect(mocks.filePreviewProps.allowDownload).toBe(false)
    expect(mocks.filePreviewProps.url).toBe("/api/media/7")

    act(() => root.unmount())
    container.remove()
  })
})

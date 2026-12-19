import { describe, expect, it } from "vitest"
import { getDisplayData } from "./curriculumUtils"

const labels = {
  unnamedMaterial: "Tài liệu chưa đặt tên",
  fileTypeFallback: "FILE",
  unknownFileSize: "Không rõ dung lượng",
  dueDateMeta: "Hạn nộp: {{date}}",
  closesAtMeta: "Đóng: {{date}}",
  openTime: "Mở",
  closeTime: "Đóng",
}

describe("getDisplayData material title precedence", () => {
  it("prefers the custom material title over the flattened fileName", () => {
    const display = getDisplayData(
      {
        type: "material",
        title: "sample-material.pdf",
        itemId: "1",
        material: {
          title: "  Bài giảng tuần 1  ",
          fileName: "sample-material.pdf",
        },
      },
      labels,
    )

    expect(display.title).toBe("Bài giảng tuần 1")
  })

  it("falls back to material.fileName when the custom title is blank", () => {
    const display = getDisplayData(
      {
        itemType: "Material",
        itemId: "2",
        material: {
          title: "   ",
          fileName: "slide.pdf",
        },
      },
      labels,
    )

    expect(display.title).toBe("slide.pdf")
  })
})

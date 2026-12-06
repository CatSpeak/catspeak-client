import { describe, expect, it } from "vitest"
import {
  ALLOWED_POST_FILE_EXTENSIONS,
  MAX_POST_FILES,
  MAX_POST_FILE_SIZE_BYTES,
  MAX_POST_FILE_SIZE_MB,
  MAX_POST_TOTAL_SIZE_BYTES,
  getFileExtension,
  validatePostFiles,
} from "./postFileValidation"

const MB = 1024 * 1024

// Lightweight stand-ins: validatePostFiles only reads `name` and `size`.
const file = (name, size = 1024) => ({ name, size })

describe("postFileValidation constants", () => {
  it("matches the backend PostRequest.cs limits", () => {
    expect(MAX_POST_FILES).toBe(5)
    expect(MAX_POST_FILE_SIZE_MB).toBe(50)
    expect(MAX_POST_FILE_SIZE_BYTES).toBe(50 * MB)
    expect(MAX_POST_TOTAL_SIZE_BYTES).toBe(50 * MB)
  })

  it("allows .webp and videos but never .rar", () => {
    expect(ALLOWED_POST_FILE_EXTENSIONS).toContain(".webp")
    expect(ALLOWED_POST_FILE_EXTENSIONS).toContain(".mov")
    expect(ALLOWED_POST_FILE_EXTENSIONS).toContain(".webm")
    expect(ALLOWED_POST_FILE_EXTENSIONS).toContain(".zip")
    expect(ALLOWED_POST_FILE_EXTENSIONS).not.toContain(".rar")
  })
})

describe("getFileExtension", () => {
  it("returns the lowercased extension", () => {
    expect(getFileExtension("Photo.JPG")).toBe(".jpg")
    expect(getFileExtension("archive.tar.zip")).toBe(".zip")
  })

  it("returns an empty string for extensions it cannot detect", () => {
    expect(getFileExtension("")).toBe("")
    expect(getFileExtension("no-extension")).toBe("")
    expect(getFileExtension(".hidden")).toBe("")
  })
})

describe("validatePostFiles", () => {
  it("accepts whitelisted files within the limits", () => {
    const result = validatePostFiles(
      [
        file("photo.jpg", 2 * MB),
        file("picture.webp", MB),
        file("movie.mp4", 10 * MB),
        file("document.pdf", MB),
      ],
      0,
      0,
    )

    expect(result).toEqual({ isValid: true })
  })

  it("rejects unsupported extensions such as .rar", () => {
    const result = validatePostFiles([file("bundle.rar")], 0, 0)

    expect(result.isValid).toBe(false)
    expect(result.error).toContain("bundle.rar")
    expect(result.error).toContain(".zip")
    expect(result.error).not.toContain(".rar,")
  })

  it("rejects files without an extension", () => {
    const result = validatePostFiles([file("README")], 0, 0)

    expect(result.isValid).toBe(false)
    expect(result.error).toContain("README")
  })

  it("rejects more than MAX_POST_FILES combined attachments", () => {
    const incoming = [
      file("1.jpg"),
      file("2.jpg"),
      file("3.jpg"),
      file("4.jpg"),
      file("5.jpg"),
      file("6.jpg"),
    ]

    const result = validatePostFiles(incoming, 0, 0)

    expect(result.isValid).toBe(false)
    expect(result.error).toContain(`Tối đa ${MAX_POST_FILES}`)
  })

  it("counts already attached files toward the maximum", () => {
    const result = validatePostFiles([file("new.png")], 4, 0)
    // 4 existing + 1 incoming = 5, still valid
    expect(result.isValid).toBe(true)

    const overflow = validatePostFiles([file("a.png"), file("b.png")], 4, 0)
    expect(overflow.isValid).toBe(false)
  })

  it("rejects zero-byte files", () => {
    const result = validatePostFiles([file("empty.png", 0)], 0, 0)

    expect(result.isValid).toBe(false)
    expect(result.error).toContain("empty.png")
    expect(result.error.toLowerCase()).toContain("rỗng")
  })

  it("rejects a single file larger than 50MB", () => {
    const result = validatePostFiles([file("huge.mp4", 51 * MB)], 0, 0)

    expect(result.isValid).toBe(false)
    expect(result.error).toContain("huge.mp4")
    expect(result.error).toContain("50")
  })

  it("rejects the combined total exceeding 50MB", () => {
    // Each file is under the per-file limit but together they exceed 50MB.
    const result = validatePostFiles(
      [file("one.mp4", 30 * MB), file("two.mp4", 30 * MB)],
      0,
      0,
    )

    expect(result.isValid).toBe(false)
    expect(result.error).toContain("50")
  })

  it("includes already attached bytes in the combined total", () => {
    const withinLimit = validatePostFiles([file("extra.pdf", 10 * MB)], 1, 30 * MB)
    expect(withinLimit.isValid).toBe(true)

    const overLimit = validatePostFiles([file("extra.pdf", 25 * MB)], 1, 30 * MB)
    expect(overLimit.isValid).toBe(false)
  })

  it("uses localized templates from t.profile.post.editor", () => {
    const t = {
      profile: {
        post: {
          editor: {
            fileCountLimit: "MAX {max} FILES",
            fileTypeNotAllowed: "BAD TYPE {fileName} :: {allowed}",
            fileSizeLimit: "TOO BIG {fileName} <= {maxSize}",
            fileTotalSizeLimit: "TOTAL <= {maxTotal}",
            fileEmpty: "EMPTY {fileName}",
          },
        },
      },
    }

    expect(validatePostFiles([file("x.rar")], 0, 0, t).error).toContain(
      "BAD TYPE x.rar",
    )
    expect(validatePostFiles([file("x.png", 0)], 0, 0, t).error).toBe(
      "EMPTY x.png",
    )
    expect(validatePostFiles([file("x.mp4", 51 * MB)], 0, 0, t).error).toBe(
      "TOO BIG x.mp4 <= 50",
    )
    expect(
      validatePostFiles([file("one.mp4", 30 * MB), file("two.mp4", 30 * MB)], 0, 0, t)
        .error,
    ).toBe("TOTAL <= 50")
    expect(
      validatePostFiles(
        [file("1.jpg"), file("2.jpg"), file("3.jpg"), file("4.jpg"), file("5.jpg")],
        1,
        0,
        t,
      ).error,
    ).toBe("MAX 5 FILES")
  })

  it("falls back to clear defaults when no translations are supplied", () => {
    expect(validatePostFiles([file("x.rar")], 0, 0).error).toBeTruthy()
    expect(validatePostFiles([file("x.png", 0)], 0, 0).error).toBeTruthy()
    expect(validatePostFiles([file("x.mp4", 51 * MB)], 0, 0).error).toBeTruthy()
  })
})

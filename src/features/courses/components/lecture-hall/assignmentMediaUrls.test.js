import { describe, expect, it } from "vitest"
import { getSafeFileUrl } from "../../utils/assignmentUtils"

// H5/M2 regression for the assignment/submission media sinks. The vitest
// include list only covers lecture-hall/**, so this test lives next to the
// views that consume these helpers.
describe("assignment media URL helpers (H5/M2)", () => {
  it("resolves relative /api/media and /uploads paths to the API origin", () => {
    expect(getSafeFileUrl("/api/media/1")).toMatch(/\/api\/media\/1$/)
    expect(getSafeFileUrl("/uploads/notes.pdf")).toMatch(/\/uploads\/notes.pdf$/)
  })

  it("rejects backslash-smuggled URLs that browsers normalise to another host", () => {
    expect(getSafeFileUrl("/\\evil.com/payload.pdf")).toBe("")
    expect(getSafeFileUrl("https:/\\evil.com/payload.pdf")).toBe("")
  })

  it("rejects protocol-relative URLs instead of inheriting the page scheme", () => {
    expect(getSafeFileUrl("//evil.com/payload.pdf")).toBe("")
  })

  it("keeps normal http(s) URLs", () => {
    expect(getSafeFileUrl("https://cdn.catspeak.com.vn/a.pdf")).toBe(
      "https://cdn.catspeak.com.vn/a.pdf",
    )
  })
})

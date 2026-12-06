// @vitest-environment happy-dom
import { describe, expect, it } from "vitest"

import {
  escapeRegex,
  processContentHtml,
  tokenizeHighlight,
} from "./contentHighlighter"

const parse = (html) => {
  const doc = new DOMParser().parseFromString(html, "text/html")
  return doc.body
}

describe("escapeRegex", () => {
  it("escapes regex metacharacters so keywords are matched literally", () => {
    expect(escapeRegex("hello.world*test?")).toBe("hello\\.world\\*test\\?")
    expect(escapeRegex("[tag](link)")).toBe("\\[tag\\]\\(link\\)")
  })
})

describe("tokenizeHighlight", () => {
  it("tokenizes hashtags separately from plain text", () => {
    const tokens = tokenizeHighlight("Check out #catspeak and #AI now!")
    expect(tokens).toEqual([
      { type: "text", value: "Check out " },
      { type: "hashtag", value: "#catspeak", keywordMatch: false },
      { type: "text", value: " and " },
      { type: "hashtag", value: "#AI", keywordMatch: false },
      { type: "text", value: " now!" },
    ])
  })

  it("marks keyword matches case-insensitively", () => {
    const tokens = tokenizeHighlight("Learning English with CatSpeak", "english")
    expect(tokens).toContainEqual({ type: "mark", value: "English" })
  })

  it("marks a hashtag that matches the active keyword", () => {
    const tokens = tokenizeHighlight("Check out #english", "english")
    expect(tokens).toContainEqual({
      type: "hashtag",
      value: "#english",
      keywordMatch: true,
    })
  })
})

describe("processContentHtml", () => {
  it("highlights a normal keyword with <mark>", () => {
    const html = processContentHtml("<p>Hello world</p>", "world")
    const body = parse(html)
    const mark = body.querySelector("mark")
    expect(mark).not.toBeNull()
    expect(mark.textContent).toBe("world")
    expect(mark.querySelector("script")).toBeNull()
  })

  it("handles regex special characters in the keyword", () => {
    const html = processContentHtml("<p>price a.b*c today</p>", "a.b*c")
    const body = parse(html)
    expect(body.querySelector("mark")?.textContent).toBe("a.b*c")
  })

  it("tokenizes hashtags into safe clickable spans", () => {
    const html = processContentHtml("<p>Check out #catspeak now</p>")
    const body = parse(html)
    const token = body.querySelector(".hashtag-token")
    expect(token).not.toBeNull()
    expect(token.getAttribute("data-hashtag")).toBe("#catspeak")
    expect(token.textContent).toBe("#catspeak")
    expect(body.querySelector("script")).toBeNull()
  })

  it("skips links, existing marks and script/style text", () => {
    const html = processContentHtml(
      '<p><a href="/x">#link</a> <mark>old</mark> <script>#script</script><style>#style</style>#real</p>',
    )
    const body = parse(html)
    expect(body.querySelector("a .hashtag-token")).toBeNull()
    expect(body.querySelector("mark .hashtag-token")).toBeNull()
    const tokens = body.querySelectorAll(".hashtag-token")
    expect(tokens).toHaveLength(1)
    expect(tokens[0].textContent).toBe("#real")
    expect(body.querySelector("script")).toBeNull()
    expect(body.querySelector("style")).toBeNull()
  })

  it("strips <script> payloads from content", () => {
    const html = processContentHtml(
      "<p>hello</p><script>window.__xss = true</script>",
    )
    expect(html).not.toContain("<script")
    expect(html).not.toContain("__xss")
  })

  it("strips <img onerror> payloads from content", () => {
    const html = processContentHtml(
      '<p>hello</p><img src="x" onerror="alert(1)">',
    )
    expect(html).not.toMatch(/onerror/i)
    expect(html).not.toContain("alert(1)")
  })

  it("never injects a malicious search keyword", () => {
    const html = processContentHtml(
      "<p>safe text</p>",
      '<img src=x onerror=alert(1)><script>alert(2)</script>',
    )
    expect(html).not.toContain("<img")
    expect(html).not.toContain("<script")
    expect(html).not.toMatch(/onerror/i)
  })

  it("escapes markup that appears literally in the content text", () => {
    const html = processContentHtml("<p>&lt;script&gt;alert(1)&lt;/script&gt;</p>")
    const body = parse(html)
    expect(body.querySelector("script")).toBeNull()
    expect(body.textContent).toContain("<script>alert(1)</script>")
  })

  it("returns an empty string for non-string input", () => {
    expect(processContentHtml(null)).toBe("")
    expect(processContentHtml(undefined, "x")).toBe("")
  })
})

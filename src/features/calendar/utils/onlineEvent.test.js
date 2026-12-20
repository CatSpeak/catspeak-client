import test from "node:test"
import assert from "node:assert/strict"
import { getSafeMeetingUrl, isValidMeetingUrl } from "./onlineEvent.js"

test("getSafeMeetingUrl and isValidMeetingUrl accept valid http(s) meeting URLs", () => {
  const cases = [
    ["https://meet.google.com/abc-defg-hij", "https://meet.google.com/abc-defg-hij"],
    [" https://zoom.us/j/123?pwd=abc ", "https://zoom.us/j/123?pwd=abc"],
    ["http://example.com/meeting", "http://example.com/meeting"],
  ]

  for (const [input, expected] of cases) {
    assert.equal(getSafeMeetingUrl(input), expected)
    assert.equal(isValidMeetingUrl(input), true)
  }
})

test("getSafeMeetingUrl and isValidMeetingUrl reject unsafe, malformed, and non-string inputs", () => {
  const rejected = [
    "//evil.com/meet",
    "https://evil.com\\path",
    "https:/\\evil.com",
    "https://meet.google.com/\u0000",
    "https://meet.google.com/a\nb",
    "https://meet.google.com/\u007f",
    "javascript:alert(1)",
    "data:text/html,test",
    "ftp://example.com",
    "meet.google.com/abc",
    "/relative/path",
    "",
    "   ",
    "123 Main Street",
    "https://",
    null,
    123,
  ]

  for (const input of rejected) {
    assert.equal(getSafeMeetingUrl(input), null, `Expected null for ${String(input)}`)
    assert.equal(isValidMeetingUrl(input), false, `Expected false for ${String(input)}`)
  }
})

import test from "node:test"
import assert from "node:assert/strict"
import { isAllowedInstructorLevel } from "./instructorLevels.js"

test("teacher qualifications exclude the beginner tier of every language", () => {
  for (const value of [
    "HSK 1",
    "hsk2",
    " HSK-3 ",
    "A1",
    "a2",
    " B1 ",
    "N5",
    "n4",
    "VNS 1",
    "vns2",
    "VNS-3",
    "",
    null,
    undefined,
  ]) {
    assert.equal(isAllowedInstructorLevel(value), false, `${value} must be rejected`)
  }
})

test("teacher qualifications keep qualified tiers and Native", () => {
  for (const value of [
    "HSK 4",
    "HSK 5",
    "HSK 6",
    "HSK 7",
    "HSK 8",
    "HSK 9",
    "B2",
    "C1",
    "C2",
    "N3",
    "N2",
    "N1",
    "VNS 4",
    "VNS 5",
    "VNS 6",
    "Native",
    "Người bản xứ",
    "JLPT N1",
    "IELTS 7.0",
  ]) {
    assert.equal(isAllowedInstructorLevel(value), true, `${value} must be accepted`)
  }
})

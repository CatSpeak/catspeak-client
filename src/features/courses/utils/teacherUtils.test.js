import test from "node:test"
// The repository's alias-only import resolver does not recognize Node's built-in protocol.
// eslint-disable-next-line import/no-unresolved
import assert from "node:assert/strict"

import {
  getExploreTeachersTotal,
  formatActiveClassesText,
  getTeacherSlugOrId,
  getTeacherHeadline,
  formatTeacherPrice,
  formatRating,
} from "./teacherUtils.js"

test("getTeacherSlugOrId falls back to accountId when slug is null and id is absent", () => {
  // Real /explore/teachers list item shape: { accountId: 148, slug: null, ... }
  assert.equal(getTeacherSlugOrId({ accountId: 148, slug: null }), 148)
})

test("getTeacherSlugOrId prefers slug, then id", () => {
  assert.equal(getTeacherSlugOrId({ slug: "nguyen-binh", id: 9, accountId: 1 }), "nguyen-binh")
  assert.equal(getTeacherSlugOrId({ slug: null, id: 9, accountId: 1 }), 9)
  assert.equal(getTeacherSlugOrId({ slug: null }), undefined)
})

test("getExploreTeachersTotal reads backend pagination.total", () => {
  assert.equal(
    getExploreTeachersTotal({ data: [], pagination: { page: 1, pageSize: 6, total: 42, totalPages: 7 } }),
    42,
  )
})

test("getExploreTeachersTotal falls back to data.total, else 0", () => {
  assert.equal(getExploreTeachersTotal({ total: 3 }), 3)
  assert.equal(getExploreTeachersTotal(undefined), 0)
  assert.equal(getExploreTeachersTotal({}), 0)
  assert.equal(getExploreTeachersTotal({ pagination: {} }), 0)
})

test("formatActiveClassesText shows zero-state text when no active classes", () => {
  assert.equal(formatActiveClassesText(0), "Không có lớp đang mở")
  assert.equal(formatActiveClassesText(undefined), "Không có lớp đang mở")
  assert.equal(formatActiveClassesText(1), "1 lớp đang mở")
  assert.equal(formatActiveClassesText("3"), "3 lớp đang mở")
})

test("getTeacherHeadline localizes backend-synthesized headlines", () => {
  const viLanguages = { English: "Tiếng Anh", Chinese: "Tiếng Trung" }
  const enLanguages = { English: "English", Chinese: "Chinese" }

  assert.equal(
    getTeacherHeadline(
      { headline: "Giảng viên Tiếng Anh" },
      "Giảng viên ngôn ngữ",
      "Giảng viên {{languages}}",
      viLanguages,
    ),
    "Giảng viên Tiếng Anh",
  )
  assert.equal(
    getTeacherHeadline(
      { headline: "Giảng viên Tiếng Anh" },
      "Language Teacher",
      "{{languages}} teacher",
      enLanguages,
    ),
    "English teacher",
  )
  assert.equal(
    getTeacherHeadline(
      { headline: "Giảng viên", languages: ["ENGLISH"] },
      "Language Teacher",
      "{{languages}} teacher",
      enLanguages,
    ),
    "English teacher",
  )
})

test("getTeacherHeadline keeps custom headlines verbatim", () => {
  assert.equal(
    getTeacherHeadline(
      { headline: "IELTS Coach" },
      "Language Teacher",
      "{{languages}} teacher",
      { English: "English" },
    ),
    "IELTS Coach",
  )
  assert.equal(
    getTeacherHeadline({ languages: ["ENGLISH"] }, "Fallback", "{{languages}} teacher", { English: "English" }),
    "English teacher",
  )
})

test("formatTeacherPrice accepts a localized free label", () => {
  assert.equal(formatTeacherPrice(0), "Miễn phí")
  assert.equal(formatTeacherPrice(0, "Free"), "Free")
  assert.equal(formatTeacherPrice(900000), "900.000đ")
})

test("W2-FE C6-03: formatRating never fabricates a 5.0 rating", () => {
  assert.equal(formatRating(null), "—")
  assert.equal(formatRating(undefined), "—")
  assert.equal(formatRating(""), "—")
  assert.equal(formatRating("not-a-number"), "—")
  assert.equal(formatRating(0), "0.0")
  assert.equal(formatRating(4.4321), "4.4")
  assert.notEqual(formatRating(null), "5.0")
})

test("formatActiveClassesText accepts localized labels", () => {
  assert.equal(
    formatActiveClassesText(0, { zeroLabel: "No open classes" }),
    "No open classes",
  )
  assert.equal(
    formatActiveClassesText(3, { template: "{{count}} open classes" }),
    "3 open classes",
  )
})

test("formatTeacherPrice formats with the requested locale", () => {
  assert.equal(
    formatTeacherPrice(900000, "Free", { locale: "en-US" }),
    "900,000đ",
  )
  assert.equal(
    formatTeacherPrice(900000, "Free", { locale: "de-DE" }),
    "900.000đ",
  )
  assert.equal(formatTeacherPrice(0, "Free", { locale: "en-US" }), "Free")
})

import { test } from "vitest"
// The repository's alias-only import resolver does not recognize Node's built-in protocol.
// eslint-disable-next-line import/no-unresolved
import assert from "node:assert/strict"

import {
  getClassEnrollmentIssue,
  getEnrolledClassCount,
  getMemberAvatar,
  getMemberDisplayName,
  getMemberEmail,
  getMemberId,
  getSafeMediaUrl,
  isClosingSoon,
  resolveStatusTone,
  resolveEnrollmentState,
  getEnrollmentStateClasses,
} from "./courseUtils.js"

const openClass = {
  id: 42,
  status: "OPEN",
  enrolledCount: 3,
  slots: 10,
  enrollmentStart: "2026-07-01T00:00:00.000Z",
  enrollmentEnd: "2026-08-01T00:00:00.000Z",
}

test("enrollment eligibility accepts an available open class", () => {
  assert.equal(
    getClassEnrollmentIssue({
      classData: openClass,
      nowMs: Date.parse("2026-07-25T00:00:00.000Z"),
    }),
    null,
  )
})

test("enrollment eligibility blocks full classes", () => {
  assert.equal(
    getClassEnrollmentIssue({
      classData: { ...openClass, enrolledCount: 10 },
      nowMs: Date.parse("2026-07-25T00:00:00.000Z"),
    }),
    "full",
  )
})

test("enrollment eligibility enforces status and enrollment boundaries", () => {
  assert.equal(
    getClassEnrollmentIssue({
      classData: { ...openClass, status: "CLOSED" },
      nowMs: Date.parse("2026-07-25T00:00:00.000Z"),
    }),
    "closed",
  )
  assert.equal(
    getClassEnrollmentIssue({
      classData: { ...openClass, status: "UPCOMING" },
      nowMs: Date.parse("2026-07-25T00:00:00.000Z"),
    }),
    "upcoming",
  )
  assert.equal(
    getClassEnrollmentIssue({
      classData: openClass,
      nowMs: Date.parse("2026-06-30T23:59:59.000Z"),
    }),
    "upcoming",
  )
  assert.equal(
    getClassEnrollmentIssue({
      classData: openClass,
      nowMs: Date.parse("2026-08-01T00:00:01.000Z"),
    }),
    "closed",
  )
})

test("enrollment eligibility does not treat malformed limits as available", () => {
  assert.equal(
    getClassEnrollmentIssue({
      classData: { ...openClass, slots: "unknown" },
      nowMs: Date.parse("2026-07-25T00:00:00.000Z"),
    }),
    "unavailable",
  )
  assert.equal(
    getClassEnrollmentIssue({
      classData: { ...openClass, enrollmentEnd: "not-a-date" },
      nowMs: Date.parse("2026-07-25T00:00:00.000Z"),
    }),
    "unavailable",
  )
})

test("enrollment eligibility trusts remainingSlots when the class is full", () => {
  const nowMs = Date.parse("2026-07-25T00:00:00.000Z")

  // /explore-courses/class/6: capacity 5, remainingSlots 0, enrolledCount 0.
  assert.equal(
    getClassEnrollmentIssue({
      classData: { ...openClass, capacity: 5, enrolledCount: 0, remainingSlots: 0 },
      nowMs,
    }),
    "full",
  )
  assert.equal(
    getClassEnrollmentIssue({
      classData: { ...openClass, capacity: 5, enrolledCount: 0, remainingSlots: "0" },
      nowMs,
    }),
    "full",
  )
  assert.equal(
    getClassEnrollmentIssue({
      classData: { ...openClass, capacity: 5, enrolledCount: 0, remainingSlots: 2 },
      nowMs,
    }),
    null,
  )
  assert.equal(
    getClassEnrollmentIssue({
      classData: { ...openClass, capacity: 5, enrolledCount: 0, remainingSlots: "abc" },
      nowMs,
    }),
    "unavailable",
  )
  assert.equal(
    getClassEnrollmentIssue({
      classData: { ...openClass, capacity: 5, enrolledCount: 0, remainingSlots: -1 },
      nowMs,
    }),
    "unavailable",
  )
})

test("enrollment eligibility keeps UPCOMING status above remainingSlots", () => {
  assert.equal(
    getClassEnrollmentIssue({
      classData: { ...openClass, status: "UPCOMING", capacity: 5, remainingSlots: 0 },
      nowMs: Date.parse("2026-07-25T00:00:00.000Z"),
    }),
    "upcoming",
  )
})

test("safe media URLs reject executable schemes, protocol-relative, backslashes, control chars, and embedded credentials", () => {
  assert.equal(getSafeMediaUrl("javascript:alert(1)"), null)
  assert.equal(getSafeMediaUrl("data:text/html,<script>alert(1)</script>"), null)
  assert.equal(getSafeMediaUrl("vbscript:msgbox(1)"), null)
  assert.equal(getSafeMediaUrl("//evil.com/video.mp4"), null)
  assert.equal(getSafeMediaUrl("/\\evil.com/video.mp4"), null)
  assert.equal(getSafeMediaUrl("https://cdn.example.com/\tbad.mp4"), null)
  assert.equal(getSafeMediaUrl("https://user:secret@example.com/file.png"), null)
  assert.equal(
    getSafeMediaUrl("/api/media/recordings/1.mp4"),
    "https://localhost/api/media/recordings/1.mp4",
  )
  assert.equal(
    getSafeMediaUrl("https://cdn.example.com/file.png"),
    "https://cdn.example.com/file.png",
  )
})

test("member display name never returns whitespace and falls back to nickname/username/email", () => {
  assert.equal(getMemberDisplayName({ id: 2, name: "An" }), "An")
  assert.equal(getMemberDisplayName({ id: 2, name: "  An  " }), "An")
  assert.equal(getMemberDisplayName({ id: 2, name: null, nickname: "AnNick" }), "AnNick")
  assert.equal(getMemberDisplayName({ id: 2, username: "an123" }), "an123")
  assert.equal(
    getMemberDisplayName({ id: 2, name: "   ", email: "an@example.com" }),
    "an@example.com",
  )
  assert.equal(getMemberDisplayName({ id: 2, name: null, avatar: "x" }), "")
  assert.equal(getMemberDisplayName({ Id: 2, FullName: "Binh" }), "Binh")
  assert.equal(getMemberId({ Id: 2 }), 2)
  assert.equal(getMemberId({ AccountId: 3 }), 3)
  assert.equal(getMemberEmail({ Email: "a@b.co" }), "a@b.co")
  assert.equal(getMemberAvatar({ AvatarImageUrl: "https://cdn.example.com/a.png" }), "https://cdn.example.com/a.png")
})

test("isClosingSoon flags deadlines within threshold and ignores past/far deadlines", () => {
  const now = Date.parse("2026-07-25T00:00:00.000Z")
  assert.equal(
    isClosingSoon("2026-07-28T00:00:00.000Z", now), // 3 days out
    true,
  )
  assert.equal(
    isClosingSoon("2026-08-25T00:00:00.000Z", now), // 31 days out
    false,
  )
  assert.equal(
    isClosingSoon("2026-07-20T00:00:00.000Z", now), // past
    false,
  )
  assert.equal(isClosingSoon(null, now), false)
  assert.equal(isClosingSoon("not-a-date", now), false)
})

test("R5-BUG-01: enrolled count derives from capacity - remainingSlots consistently", () => {
  assert.equal(
    getEnrolledClassCount({ capacity: 15, remainingSlots: 12 }),
    3,
  )
  assert.equal(
    getEnrolledClassCount({ capacity: 15, remainingSlots: 12, studentCount: 0 }),
    3,
  )
  assert.equal(
    getEnrolledClassCount({ capacity: 15, remainingSlots: 12, studentCount: 2 }),
    2,
  )
  assert.equal(
    getEnrolledClassCount({ capacity: 5, remainingSlots: 0, enrolledCount: 0 }),
    5,
  )
  assert.equal(getEnrolledClassCount({}), null)
  assert.equal(getEnrolledClassCount(null), null)
  assert.equal(
    getEnrolledClassCount({ capacity: "abc", remainingSlots: 2, studentCount: 4 }),
    4,
  )
})

test("R5-BUG-04: a started class blocks enrollment at the first-session boundary", () => {
  const firstSessionStartUtc = "2026-07-25T10:00:00.000Z"
  const classData = {
    ...openClass,
    firstSessionStartUtc,
  }

  assert.equal(
    getClassEnrollmentIssue({
      classData,
      nowMs: Date.parse("2026-07-25T09:59:59.999Z"),
    }),
    null,
  )
  assert.equal(
    getClassEnrollmentIssue({
      classData,
      nowMs: Date.parse(firstSessionStartUtc),
    }),
    "started",
  )
  assert.equal(
    getClassEnrollmentIssue({
      classData,
      nowMs: Date.parse("2026-07-25T10:00:00.001Z"),
    }),
    "started",
  )
  assert.equal(
    getClassEnrollmentIssue({
      classData: { ...openClass, hasClassStarted: true },
      nowMs: Date.parse("2026-06-01T00:00:00.000Z"),
    }),
    "started",
  )
  assert.equal(
    getClassEnrollmentIssue({
      classData: {
        ...openClass,
        firstSessionStartUtc: "not-a-date",
      },
      nowMs: Date.parse("2026-07-25T00:00:00.000Z"),
    }),
    null,
  )
  assert.equal(
    getClassEnrollmentIssue({
      classData: {
        ...openClass,
        firstSessionStartUtc: "2026-07-26T10:00:00.000Z",
        enrollmentCutoffUtc: "2026-07-24T00:00:00.000Z",
      },
      nowMs: Date.parse("2026-07-25T00:00:00.000Z"),
    }),
    "closed",
  )
})

test("W2-FE S2: status -> tone map keeps closed/finished statuses neutral", () => {
  assert.equal(resolveStatusTone("TEACHING"), "success")
  assert.equal(resolveStatusTone("LIVE"), "danger")
  assert.equal(resolveStatusTone("NOT_STARTED"), "warning")
  assert.equal(resolveStatusTone("ARCHIVED"), "neutral")
  assert.equal(resolveStatusTone("FINISHED"), "neutral")
  assert.equal(resolveStatusTone(null), "neutral")
  assert.equal(resolveStatusTone("SOMETHING_NEW"), "neutral")
})

test("W2-FE S2: enrollment states never label a full or closed class as open", () => {
  assert.equal(resolveEnrollmentState({ remainingSlots: 8 }), "open")
  assert.equal(resolveEnrollmentState({ remainingSlots: 2 }), "low")
  assert.equal(resolveEnrollmentState({ remainingSlots: 0 }), "full")
  assert.equal(
    resolveEnrollmentState({ isCourseItem: true, hasOpenClasses: false, remainingSlots: 5 }),
    "closed",
  )
  assert.equal(
    resolveEnrollmentState({ classStatus: "ARCHIVED", remainingSlots: 5 }),
    "closed",
  )
  assert.equal(
    resolveEnrollmentState({ classStatus: "FINISHED", remainingSlots: 5 }),
    "closed",
  )
  assert.match(getEnrollmentStateClasses("closed"), /text-gray-600/)
  assert.match(getEnrollmentStateClasses("full"), /text-rose-700/)
  assert.doesNotMatch(getEnrollmentStateClasses("full"), /emerald/)
  assert.doesNotMatch(getEnrollmentStateClasses("closed"), /emerald/)
})

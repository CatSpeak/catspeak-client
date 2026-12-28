import { describe, expect, it } from "vitest"
import { sanitizeSafeRelativePath } from "@/store/api/teacherTrustApi"
import { resolveNotification } from "./notificationTypeConfig"

const t = {
  notifications: {
    teacherTrustScoreChanged: {
      title: "Trust score changed",
      body: "Your score is {score} ({level}).",
    },
    teacherTrustStatusChanged: {
      title: "Trust status changed",
      body: "New status: {level}.",
    },
    teacherTrustAppealApproved: {
      title: "Appeal approved",
      body: "Your appeal was approved for {level}.",
    },
    teacherTrustAppealRejected: {
      title: "Appeal rejected",
      body: "Your appeal was rejected for {level}.",
    },
    teacherTrustAppealResolved: {
      title: "Appeal resolved",
      body: "Appeal resolved for {level}.",
    },
  },
}

describe("teacher trust notification resolution", () => {
  it("maps uppercase trust notification types to localized content and URLs", () => {
    const scoreChanged = resolveNotification(
      {
        type: "TEACHER_TRUST_SCORE_CHANGED",
        title: "",
        body: "",
        metadata: { displayedScore: 89, trustLevel: "GOOD" },
      },
      t,
    )
    expect(scoreChanged.resolvedTitle).toBe("Trust score changed")
    expect(scoreChanged.resolvedBody).toBe("Your score is 89 (GOOD).")
    expect(scoreChanged.resolvedUrl).toBe("/workspace/trust-score")
    expect(scoreChanged.icon).toBeTruthy()

    const statusChanged = resolveNotification(
      {
        type: "TEACHER_TRUST_STATUS_CHANGED",
        title: "",
        body: "",
        metadata: { trustLevel: "EXCELLENT" },
      },
      t,
    )
    expect(statusChanged.resolvedTitle).toBe("Trust status changed")
    expect(statusChanged.resolvedBody).toBe("New status: EXCELLENT.")
    expect(statusChanged.resolvedUrl).toBe("/workspace/trust-score")

    const statusTemplate = {
      notifications: {
        teacherTrustStatusChanged: {
          title: "Trust status changed",
          body: "Your trust status is now {status}.",
        },
      },
    }
    const statusWithStatusVar = resolveNotification(
      {
        type: "TEACHER_TRUST_STATUS_CHANGED",
        title: "",
        body: "",
        metadata: { status: "PUBLISHED" },
      },
      statusTemplate,
    )
    expect(statusWithStatusVar.resolvedBody).toBe(
      "Your trust status is now PUBLISHED.",
    )
    expect(statusWithStatusVar.resolvedBody).not.toContain("{status}")

    const statusFallbackFromLevel = resolveNotification(
      {
        type: "TEACHER_TRUST_STATUS_CHANGED",
        title: "",
        body: "",
        metadata: { trustLevel: "UPDATING" },
      },
      statusTemplate,
    )
    expect(statusFallbackFromLevel.resolvedBody).toBe(
      "Your trust status is now UPDATING.",
    )
    expect(statusFallbackFromLevel.resolvedBody).not.toContain("{status}")

    const appealApproved = resolveNotification(
      {
        type: "TEACHER_TRUST_APPEAL_APPROVED",
        title: "",
        body: "",
        metadata: { trustLevel: "GOOD" },
      },
      t,
    )
    expect(appealApproved.resolvedTitle).toBe("Appeal approved")
    expect(appealApproved.resolvedBody).toBe(
      "Your appeal was approved for GOOD.",
    )
    expect(appealApproved.resolvedUrl).toBe(
      "/workspace/trust-score?tab=appeals",
    )

    const appealRejected = resolveNotification(
      {
        type: "TEACHER_TRUST_APPEAL_REJECTED",
        title: "",
        body: "",
        metadata: { trustLevel: "GOOD" },
      },
      t,
    )
    expect(appealRejected.resolvedTitle).toBe("Appeal rejected")
    expect(appealRejected.resolvedBody).toBe(
      "Your appeal was rejected for GOOD.",
    )
    expect(appealRejected.resolvedUrl).toBe(
      "/workspace/trust-score?tab=appeals",
    )
  })

  it("maps lowercase aliases", () => {
    const scoreAlias = resolveNotification(
      {
        type: "teacher_trust_score_changed",
        title: "",
        body: "",
        metadata: { displayedScore: 91, trustLevel: "EXCELLENT" },
      },
      t,
    )
    expect(scoreAlias.resolvedTitle).toBe("Trust score changed")
    expect(scoreAlias.resolvedBody).toBe("Your score is 91 (EXCELLENT).")
    expect(scoreAlias.resolvedUrl).toBe("/workspace/trust-score")

    const resolvedAlias = resolveNotification(
      {
        type: "teacher_trust_appeal_resolved",
        title: "",
        body: "",
        metadata: { trustLevel: "GOOD" },
      },
      t,
    )
    expect(resolvedAlias.resolvedTitle).toBe("Appeal resolved")
    expect(resolvedAlias.resolvedBody).toBe("Appeal resolved for GOOD.")
    expect(resolvedAlias.resolvedUrl).toBe(
      "/workspace/trust-score?tab=appeals",
    )
  })

  it("populates localized fallback title/body when Firestore fields are empty", () => {
    const result = resolveNotification(
      {
        type: "TEACHER_TRUST_SCORE_CHANGED",
        title: "",
        body: "",
        metadata: { displayedScore: 96, trustLevel: "EXCELLENT" },
      },
      t,
    )

    expect(result.resolvedTitle).toBe("Trust score changed")
    expect(result.resolvedBody).toBe("Your score is 96 (EXCELLENT).")
  })

  it("resolves safe metadata.deepLink values", () => {
    const scoreDeepLink = resolveNotification(
      {
        type: "TEACHER_TRUST_SCORE_CHANGED",
        title: "",
        body: "",
        metadata: { deepLink: "/workspace/trust-score?historyId=42" },
      },
      t,
    )
    expect(scoreDeepLink.resolvedUrl).toBe(
      "/workspace/trust-score?historyId=42",
    )

    const appealDeepLink = resolveNotification(
      {
        type: "TEACHER_TRUST_APPEAL_APPROVED",
        title: "",
        body: "",
        metadata: {
          deepLink: "/workspace/trust-score?tab=appeals&appealId=7",
        },
      },
      t,
    )
    expect(appealDeepLink.resolvedUrl).toBe(
      "/workspace/trust-score?tab=appeals&appealId=7",
    )
  })

  it("builds safe fallback deep links from metadata ids", () => {
    const scoreFallback = resolveNotification(
      {
        type: "TEACHER_TRUST_SCORE_CHANGED",
        title: "",
        body: "",
        metadata: { historyId: 42 },
      },
      t,
    )
    expect(scoreFallback.resolvedUrl).toBe(
      "/workspace/trust-score?historyId=42",
    )

    const appealFallback = resolveNotification(
      {
        type: "TEACHER_TRUST_APPEAL_APPROVED",
        title: "",
        body: "",
        metadata: { appealId: 7 },
      },
      t,
    )
    expect(appealFallback.resolvedUrl).toBe(
      "/workspace/trust-score?tab=appeals&appealId=7",
    )
  })
})

describe("sanitizeSafeRelativePath security", () => {
  const maliciousPaths = [
    "javascript:alert(1)",
    "data:text/html,<script>",
    "vbscript:x",
    "https://evil.example/x",
    "//evil.example/x",
    "/\\evil.example",
    "\\\\evil",
    "\\evil",
    "/workspace/trust-score\r\nX-Injected: 1",
    "/workspace/trust\u0000score",
    "/workspace/trust\nscore",
    "/workspace/trust\rscore",
    "../admin",
    "/../admin",
  ]

  it("rejects unsafe schemes, protocol-relative URLs, backslashes, control chars and traversal", () => {
    for (const unsafe of maliciousPaths) {
      expect(
        sanitizeSafeRelativePath(unsafe, "/workspace/trust-score"),
      ).toBe("/workspace/trust-score")
      expect(sanitizeSafeRelativePath(unsafe)).toBeNull()
    }
  })

  it("returns safe relative paths unchanged", () => {
    expect(
      sanitizeSafeRelativePath(
        "/workspace/trust-score?historyId=42",
        null,
      ),
    ).toBe("/workspace/trust-score?historyId=42")
    expect(
      sanitizeSafeRelativePath(
        "/workspace/trust-score?tab=appeals&appealId=7",
        null,
      ),
    ).toBe("/workspace/trust-score?tab=appeals&appealId=7")
  })

  it("falls back to safe trust score URL when notification deepLink is malicious", () => {
    for (const unsafe of maliciousPaths) {
      const result = resolveNotification(
        {
          type: "TEACHER_TRUST_SCORE_CHANGED",
          title: "",
          body: "",
          metadata: { deepLink: unsafe },
        },
        t,
      )
      expect(result.resolvedUrl).toBe("/workspace/trust-score")
    }
  })
})

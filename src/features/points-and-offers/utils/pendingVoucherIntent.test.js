// @vitest-environment happy-dom
import { beforeEach, describe, expect, it } from "vitest"
import {
  PENDING_VOUCHER_INTENT_TTL_MS,
  clearPendingVoucherIntent,
  readPendingVoucherIntent,
  savePendingVoucherIntent,
} from "./pendingVoucherIntent"

const STORAGE_KEY = "catspeak:pending-voucher-intent"

const readRaw = () => sessionStorage.getItem(STORAGE_KEY)

const writeRaw = (value) => {
  sessionStorage.setItem(
    STORAGE_KEY,
    typeof value === "string" ? value : JSON.stringify(value),
  )
}

describe("pendingVoucherIntent", () => {
  beforeEach(() => {
    sessionStorage.clear()
  })

  it("saves and reads a valid intent", () => {
    const before = Date.now()
    savePendingVoucherIntent({
      templateId: 42,
      sourcePath: "/workspace/points-and-offers/42",
      voucherTitle: "Giảm 50K",
    })

    const intent = readPendingVoucherIntent()
    expect(intent).not.toBeNull()
    expect(intent.templateId).toBe(42)
    expect(intent.sourcePath).toBe("/workspace/points-and-offers/42")
    expect(intent.voucherTitle).toBe("Giảm 50K")
    expect(intent.savedAt).toBeGreaterThanOrEqual(before)
    expect(intent.savedAt).toBeLessThanOrEqual(Date.now())
  })

  it("uses the default source path when none is provided", () => {
    savePendingVoucherIntent({ templateId: "7" })

    const intent = readPendingVoucherIntent()
    expect(intent.templateId).toBe(7)
    expect(intent.sourcePath).toBe("/workspace/points-and-offers")
    expect(intent.voucherTitle).toBe("")
  })

  it.each([0, -1, "abc", 1.5, null, undefined])(
    "rejects invalid templateId %s",
    (templateId) => {
      savePendingVoucherIntent({
        templateId,
        sourcePath: "/workspace/points-and-offers",
      })

      expect(readRaw()).toBeNull()
      expect(readPendingVoucherIntent()).toBeNull()
    },
  )

  it.each([
    "//evil.com",
    "/\\evil",
    "https://evil.com",
    "http://evil.com/workspace/points-and-offers",
    "/workspace/points-and-offers\u0000",
    "/workspace/points-and-offers/7\n",
    "/workspace/points-and-offers/7\u007f",
    "/workspace/points-and-offers-other",
    "/workspace/other",
    "/",
    "",
  ])("rejects unsafe sourcePath %j", (sourcePath) => {
    savePendingVoucherIntent({
      templateId: 42,
      sourcePath,
      voucherTitle: "Giảm 50K",
    })

    expect(readRaw()).toBeNull()
    expect(readPendingVoucherIntent()).toBeNull()
  })

  it("accepts valid subpaths with query/hash under points-and-offers", () => {
    savePendingVoucherIntent({
      templateId: 42,
      sourcePath: "/workspace/points-and-offers/42?tab=vault",
    })

    expect(readPendingVoucherIntent()?.sourcePath).toBe(
      "/workspace/points-and-offers/42?tab=vault",
    )
  })

  it("expires and clears entries older than 30 minutes", () => {
    expect(PENDING_VOUCHER_INTENT_TTL_MS).toBe(30 * 60 * 1000)
    writeRaw({
      templateId: 42,
      sourcePath: "/workspace/points-and-offers/42",
      voucherTitle: "Giảm 50K",
      savedAt: Date.now() - PENDING_VOUCHER_INTENT_TTL_MS - 1000,
    })

    expect(readPendingVoucherIntent()).toBeNull()
    expect(readRaw()).toBeNull()
  })

  it("keeps entries that are still within the TTL", () => {
    writeRaw({
      templateId: 42,
      sourcePath: "/workspace/points-and-offers/42",
      voucherTitle: "Giảm 50K",
      savedAt: Date.now() - PENDING_VOUCHER_INTENT_TTL_MS + 60000,
    })

    expect(readPendingVoucherIntent()).not.toBeNull()
    expect(readRaw()).not.toBeNull()
  })

  it("clears malformed or invalid stored entries", () => {
    writeRaw("{not valid json")
    expect(readPendingVoucherIntent()).toBeNull()
    expect(readRaw()).toBeNull()

    writeRaw({
      templateId: 42,
      sourcePath: "//evil.com",
      voucherTitle: "Giảm 50K",
      savedAt: Date.now(),
    })
    expect(readPendingVoucherIntent()).toBeNull()
    expect(readRaw()).toBeNull()
  })

  it("clearPendingVoucherIntent removes the stored value", () => {
    savePendingVoucherIntent({
      templateId: 42,
      sourcePath: "/workspace/points-and-offers/42",
      voucherTitle: "Giảm 50K",
    })
    expect(readRaw()).not.toBeNull()

    clearPendingVoucherIntent()
    expect(readRaw()).toBeNull()
    expect(readPendingVoucherIntent()).toBeNull()
  })
})

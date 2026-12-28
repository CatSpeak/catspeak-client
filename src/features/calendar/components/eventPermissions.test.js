import { describe, expect, it } from "vitest"
import { getIsCreator } from "../utils/eventPermissions"

describe("getIsCreator", () => {
  it("returns explicit override when provided", () => {
    expect(getIsCreator(null, null, true)).toBe(true)
    expect(
      getIsCreator({ id: "1" }, { creatorId: "1" }, false),
    ).toBe(false)
  })

  it("matches user.id with event.creatorId for same type and number-vs-string", () => {
    expect(getIsCreator({ id: 42 }, { creatorId: 42 })).toBe(true)
    expect(getIsCreator({ id: "42" }, { creatorId: "42" })).toBe(true)
    expect(getIsCreator({ id: 42 }, { creatorId: "42" })).toBe(true)
    expect(getIsCreator({ id: "42" }, { creatorId: 42 })).toBe(true)
    expect(getIsCreator({ id: " 42 " }, { creatorId: "42" })).toBe(true)
  })

  it("matches user.accountId with event.creatorId for number-vs-string", () => {
    expect(getIsCreator({ accountId: 99 }, { creatorId: "99" })).toBe(true)
    expect(getIsCreator({ accountId: "99" }, { creatorId: 99 })).toBe(true)
  })

  it("rejects empty, whitespace, null, and undefined IDs", () => {
    expect(getIsCreator({ id: "" }, { creatorId: "" })).toBe(false)
    expect(getIsCreator({ id: "   " }, { creatorId: "   " })).toBe(false)
    expect(getIsCreator({ id: null }, { creatorId: null })).toBe(false)
    expect(getIsCreator({ id: undefined }, { creatorId: undefined })).toBe(false)
    expect(getIsCreator({ accountId: "" }, { creatorId: "   " })).toBe(false)
    expect(getIsCreator({ id: "1" }, { creatorId: "" })).toBe(false)
  })

  it("rejects matching username or fullName against creatorName", () => {
    expect(
      getIsCreator(
        { id: "1", username: "alice", fullName: "Alice Nguyen" },
        { creatorId: "2", creatorName: "alice" },
      ),
    ).toBe(false)
    expect(
      getIsCreator(
        { username: "alice", fullName: "Alice Nguyen" },
        { creatorName: "alice" },
      ),
    ).toBe(false)
    expect(
      getIsCreator(
        { id: "1", username: "alice", fullName: "Alice Nguyen" },
        { creatorId: "2", creatorName: "Alice Nguyen" },
      ),
    ).toBe(false)
    expect(
      getIsCreator(
        { fullName: "Alice Nguyen" },
        { creatorName: "Alice Nguyen" },
      ),
    ).toBe(false)
  })

  it("returns false when user or event is null or undefined", () => {
    expect(getIsCreator(null, { creatorId: "1" })).toBe(false)
    expect(getIsCreator(undefined, { creatorId: "1" })).toBe(false)
    expect(getIsCreator({ id: "1" }, null)).toBe(false)
    expect(getIsCreator({ id: "1" }, undefined)).toBe(false)
    expect(getIsCreator(null, null)).toBe(false)
  })
})

// @vitest-environment happy-dom
import { describe, expect, it } from "vitest"

import { applyActiveGameToRoomState } from "./useVideoChatSignalR"

describe("applyActiveGameToRoomState", () => {
  const activeGame = { gameType: "crack_it", status: "active" }

  it("patches the payload inside an ApiResponse envelope", () => {
    const draft = { status: "success", data: { settings: {}, activeGame: null } }
    const result = applyActiveGameToRoomState(draft, activeGame)
    expect(result).toBe(draft)
    expect(draft.data.activeGame).toEqual(activeGame)
    expect(draft.status).toBe("success")
  })

  it("patches a raw RoomState payload", () => {
    const draft = { settings: {}, activeGame: null }
    applyActiveGameToRoomState(draft, activeGame)
    expect(draft.activeGame).toEqual(activeGame)
  })

  it("is a no-op for missing drafts or payloads", () => {
    expect(applyActiveGameToRoomState(null, activeGame)).toBeNull()
    const draft = { settings: {} }
    expect(applyActiveGameToRoomState(draft, null)).toBe(draft)
    expect(draft.activeGame).toBeUndefined()
  })
})

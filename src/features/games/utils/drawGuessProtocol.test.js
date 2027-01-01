import { describe, expect, it } from "vitest"

import {
  DRAW_GUESS_VERSION,
  MAX_SYNC_PACKET_BYTES,
  buildDrawGuessSyncChunks,
  calculateGuessPoints,
  clampDrawDuration,
  clampTotalRounds,
  decodeDrawGuessPacket,
  encodeDrawGuessPacket,
  reassembleDrawGuessSyncChunk,
  validateCanvasItem,
} from "./drawGuessProtocol"

describe("drawGuessProtocol", () => {
  it("clamps duration and rounds safely", () => {
    expect(clampDrawDuration(5)).toBe(20)
    expect(clampDrawDuration(999)).toBe(300)
    expect(clampDrawDuration(90)).toBe(90)
    expect(clampTotalRounds(0)).toBe(1)
    expect(clampTotalRounds(99)).toBe(10)
  })

  it("scores 1 point in first-correct mode and N..1 in all-guess mode", () => {
    expect(calculateGuessPoints({ endOnFirstCorrect: true, guesserCount: 5, rank: 1 })).toBe(1)
    const opts = { endOnFirstCorrect: false, guesserCount: 4 }
    expect(calculateGuessPoints({ ...opts, rank: 1 })).toBe(4)
    expect(calculateGuessPoints({ ...opts, rank: 2 })).toBe(3)
    expect(calculateGuessPoints({ ...opts, rank: 4 })).toBe(1)
    expect(calculateGuessPoints({ ...opts, rank: 9 })).toBe(1)
  })

  it("encodes and validates packets & canvas items", () => {
    const pkt = { v: DRAW_GUESS_VERSION, t: "round-drawing-start", wordMask: "_ _ _" }
    const decoded = decodeDrawGuessPacket(encodeDrawGuessPacket(pkt))
    expect(decoded.t).toBe("round-drawing-start")
    expect(decodeDrawGuessPacket('{"v":99,"t":"round-end"}')).toBeNull()
    expect(validateCanvasItem({ id: "bad", kind: "stroke", tool: "hack" })).toBeNull()
  })

  it("chunks large snapshots <= 12 KB and reassembles cleanly", () => {
    const items = Array.from({ length: 40 }, (_, idx) => ({
      id: `s-${idx}`,
      kind: "stroke",
      tool: "pen",
      color: "#ef4444",
      width: 6,
      pts: Array.from({ length: 20 }, (__, p) => [p / 20, idx / 40]),
    }))

    const chunks = buildDrawGuessSyncChunks({
      meta: { active: true, phase: "drawing", canvasBg: "#ffffff" },
      items,
    })
    expect(chunks.length).toBeGreaterThan(1)
    let buffers = {}
    let complete = null
    for (const chunk of chunks) {
      expect(encodeDrawGuessPacket(chunk).byteLength).toBeLessThanOrEqual(MAX_SYNC_PACKET_BYTES)
      const res = reassembleDrawGuessSyncChunk(buffers, chunk)
      buffers = res.buffers
      if (res.complete) complete = res
    }
    expect(complete?.items).toHaveLength(40)
    expect(complete?.meta?.phase).toBe("drawing")
  })
})

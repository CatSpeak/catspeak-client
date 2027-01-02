import { describe, expect, test } from "vitest"

import {
  ANNOTATION_PROTOCOL_VERSION,
  ANNOTATION_TOPIC,
  MAX_ANNOTATION_ITEMS,
  MAX_SYNC_PACKET_BYTES,
  appendAnnotationItem,
  buildClearPacket,
  buildErasePacket,
  buildLaserMovePacket,
  buildRedoPacket,
  buildShapeCommitPacket,
  buildStrokeEndPacket,
  buildStrokePointPacket,
  buildStrokeStartPacket,
  buildSyncRequestPacket,
  buildSyncSnapshotChunks,
  buildTextCommitPacket,
  buildUndoPacket,
  canApplyClearScope,
  clearAnnotationItems,
  createAnnotationSyncBuffers,
  decodeAnnotationPacket,
  encodeAnnotationPacket,
  mergeSnapshotItems,
  prepareStrokePoints,
  reassembleSyncChunk,
  removeAnnotationItems,
  validateAnnotationItem,
  validateAnnotationPacket,
  buildScreenSurfaceKey,
  buildPresentationSurfaceKey,
  parseSurfaceKey,
  resolvePacketSurfaceKey,
} from "./annotationProtocol.js"
import {
  PRESENTATION_SYNC_TOPIC,
  buildPresentationSyncPacket,
  decodePresentationSyncPacket,
  encodePresentationSyncPacket,
  validatePresentationSyncPacket,
} from "./presentationSyncProtocol.js"

const TRACK = "TR_screen_1"

const makeStrokeItem = (id, pointCount = 2) => ({
  id,
  kind: "stroke",
  tool: "pen",
  color: "#ef4444",
  width: 4,
  authorId: "42",
  authorName: "Nguyễn Văn Đạt",
  pts: Array.from({ length: pointCount }, (_, i) => [
    Number((i / Math.max(1, pointCount - 1)).toFixed(4)),
    Number((0.2 + i * 0.0001).toFixed(4)),
  ]),
})

const makeShapeItem = (id, overrides = {}) => ({
  id,
  kind: "shape",
  tool: "arrow",
  color: "#3b82f6",
  width: 4,
  authorId: "42",
  authorName: "An",
  x1: 0.1,
  y1: 0.2,
  x2: 0.6,
  y2: 0.7,
  ...overrides,
})

const makeTextItem = (id, overrides = {}) => ({
  id,
  kind: "text",
  color: "#eab308",
  fontSize: 24,
  authorId: "42",
  authorName: "An",
  x: 0.3,
  y: 0.4,
  text: "Hello\nWorld",
  ...overrides,
})

const makeStrokeStart = (overrides = {}) =>
  buildStrokeStartPacket({
    trackSid: TRACK,
    id: "stroke-1",
    tool: "pen",
    color: "#ef4444",
    width: 4,
    authorId: "42",
    authorName: "Nguyễn Văn Đạt",
    pt: [0.25, 0.5],
    ...overrides,
  })

describe("topic and protocol version", () => {
  test("uses the agreed DataChannel topic", () => {
    expect(ANNOTATION_TOPIC).toBe("screen-annotation")
    expect(ANNOTATION_PROTOCOL_VERSION).toBe(1)
  })
})

describe("encode / decode", () => {
  test("round-trips a stroke-start packet as UTF-8 JSON", () => {
    const packet = makeStrokeStart()
    const encoded = encodeAnnotationPacket(packet)

    expect(encoded).toBeInstanceOf(Uint8Array)
    expect(decodeAnnotationPacket(encoded)).toEqual(packet)
  })

  test("decodes JSON strings and already-decoded objects", () => {
    const packet = makeStrokeStart()
    expect(decodeAnnotationPacket(JSON.stringify(packet))).toEqual(packet)
    expect(decodeAnnotationPacket(packet)).toEqual(packet)
  })

  test("ignores malformed JSON and invalid payloads without throwing", () => {
    expect(decodeAnnotationPacket(new Uint8Array([123, 34]))).toBeNull()
    expect(decodeAnnotationPacket("not json")).toBeNull()
    expect(decodeAnnotationPacket(null)).toBeNull()
    expect(decodeAnnotationPacket(undefined)).toBeNull()
  })

  test("rejects packets without v: 1 or trackSid", () => {
    expect(
      validateAnnotationPacket({ ...makeStrokeStart(), v: 2 }),
    ).toBeNull()
    expect(
      validateAnnotationPacket({ ...makeStrokeStart(), trackSid: "" }),
    ).toBeNull()
    expect(
      validateAnnotationPacket({ ...makeStrokeStart(), trackSid: undefined }),
    ).toBeNull()
  })

  test("rejects unknown types and invalid coordinates", () => {
    expect(
      validateAnnotationPacket({ ...makeStrokeStart(), t: "not-a-thing" }),
    ).toBeNull()
    expect(
      validateAnnotationPacket({ ...makeStrokeStart(), pt: [1.2, 0.5] }),
    ).toBeNull()
    expect(
      validateAnnotationPacket({ ...makeStrokeStart(), tool: "eraser" }),
    ).toBeNull()
    expect(
      validateAnnotationPacket({ ...makeStrokeStart(), width: 0 }),
    ).toBeNull()
  })

  test("encodeAnnotationPacket refuses to put an invalid packet on the wire", () => {
    expect(() =>
      encodeAnnotationPacket({ ...makeStrokeStart(), v: 2 }),
    ).toThrow()
  })

  test("validates stroke-point batches", () => {
    const packet = buildStrokePointPacket({
      trackSid: TRACK,
      id: "stroke-1",
      pts: [
        [0.1, 0.2],
        [0.2, 0.3],
      ],
    })
    expect(decodeAnnotationPacket(encodeAnnotationPacket(packet))).toEqual(
      packet,
    )
    expect(
      validateAnnotationPacket({ ...packet, pts: [[0.1]] }),
    ).toBeNull()
    expect(validateAnnotationPacket({ ...packet, pts: [] })).toBeNull()
  })

  test("validates a stroke-end item", () => {
    const packet = buildStrokeEndPacket({
      trackSid: TRACK,
      item: makeStrokeItem("stroke-1"),
    })
    expect(decodeAnnotationPacket(encodeAnnotationPacket(packet))).toEqual(
      packet,
    )
    expect(
      validateAnnotationPacket({
        ...packet,
        item: { ...packet.item, kind: "shape" },
      }),
    ).toBeNull()
    expect(
      validateAnnotationPacket({
        ...packet,
        item: { ...packet.item, authorId: null },
      }),
    ).toBeNull()
  })

  test("validates erase, clear, laser and sync-request packets", () => {
    expect(
      decodeAnnotationPacket(
        encodeAnnotationPacket(
          buildErasePacket({ trackSid: TRACK, ids: ["a", "b"] }),
        ),
      ).t,
    ).toBe("erase")

    const clear = buildClearPacket({
      trackSid: TRACK,
      scope: "mine",
      authorId: "42",
    })
    expect(decodeAnnotationPacket(encodeAnnotationPacket(clear))).toEqual(
      clear,
    )
    expect(
      validateAnnotationPacket({ ...clear, scope: "everyone" }),
    ).toBeNull()

    const laser = {
      v: 1,
      trackSid: TRACK,
      t: "laser-move",
      authorName: "An",
      color: "#ffffff",
      x: 0.5,
      y: 0.4,
      ts: 123,
    }
    expect(decodeAnnotationPacket(JSON.stringify(laser))).toEqual(laser)

    const request = buildSyncRequestPacket({
      trackSid: TRACK,
      requesterId: "7",
    })
    expect(request).toMatchObject({
      v: 1,
      trackSid: TRACK,
      t: "sync-req",
      requesterId: "7",
    })
  })
})

describe("store helpers", () => {
  test("keeps only the newest 400 items (FIFO)", () => {
    let items = []
    for (let i = 0; i < MAX_ANNOTATION_ITEMS + 1; i += 1) {
      items = appendAnnotationItem(items, makeStrokeItem(`s${i}`))
    }
    expect(items).toHaveLength(MAX_ANNOTATION_ITEMS)
    expect(items[0].id).toBe("s1")
    expect(items.at(-1).id).toBe(`s${MAX_ANNOTATION_ITEMS}`)
  })

  test("removes erased ids", () => {
    const items = [makeStrokeItem("a"), makeStrokeItem("b"), makeStrokeItem("c")]
    expect(removeAnnotationItems(items, ["a", "c"]).map((i) => i.id)).toEqual([
      "b",
    ])
  })

  test("clear mine only removes the sender's items", () => {
    const items = [
      { ...makeStrokeItem("a"), authorId: "42" },
      { ...makeStrokeItem("b"), authorId: "99" },
    ]
    expect(
      clearAnnotationItems(items, { scope: "mine", authorId: "42" }).map(
        (i) => i.id,
      ),
    ).toEqual(["b"])
  })

  test("clear others/all requires moderation permission", () => {
    const items = [
      { ...makeStrokeItem("a"), authorId: "42" },
      { ...makeStrokeItem("b"), authorId: "99" },
    ]
    expect(canApplyClearScope({ scope: "mine" })).toBe(true)
    expect(canApplyClearScope({ scope: "others", canModerate: false })).toBe(
      false,
    )
    expect(canApplyClearScope({ scope: "all", canModerate: false })).toBe(false)
    expect(canApplyClearScope({ scope: "all", canModerate: true })).toBe(true)

    expect(
      clearAnnotationItems(items, {
        scope: "others",
        authorId: "42",
        canModerate: false,
      }),
    ).toHaveLength(2)
    expect(
      clearAnnotationItems(items, {
        scope: "others",
        authorId: "42",
        canModerate: true,
      }).map((i) => i.id),
    ).toEqual(["a"])
    expect(
      clearAnnotationItems(items, {
        scope: "all",
        authorId: "42",
        canModerate: true,
      }),
    ).toEqual([])
  })

  test("merges a snapshot without dropping newer local items or duplicating ids", () => {
    const incoming = [
      { ...makeStrokeItem("snap-1"), createdAt: 0 },
      { ...makeStrokeItem("shared"), createdAt: 0 },
    ]
    const existing = [
      { ...makeStrokeItem("shared"), createdAt: 50 },
      { ...makeStrokeItem("local-new"), createdAt: 100 },
    ]

    const merged = mergeSnapshotItems(existing, incoming)

    expect(merged.map((i) => i.id)).toEqual([
      "snap-1",
      "shared",
      "local-new",
    ])
    expect(merged[0].createdAt).toBe(0)
    expect(merged.find((i) => i.id === "shared").createdAt).toBe(0)
    expect(merged.find((i) => i.id === "local-new").createdAt).toBe(100)
  })

  test("prepareStrokePoints rounds, simplifies and caps the point count", () => {
    const points = Array.from({ length: 100 }, (_, i) => [
      i / 99,
      i % 2 === 0 ? 0.1 : 0.9,
    ])
    const prepared = prepareStrokePoints(points, { maxPoints: 10 })

    expect(prepared.length).toBeLessThanOrEqual(10)
    expect(prepared[0]).toEqual([0, 0.1])
    expect(prepared.at(-1)).toEqual([1, 0.9])
  })
})

describe("ticket 03 packets", () => {
  test("round-trips shape-commit for every shape tool", () => {
    for (const tool of ["line", "arrow", "rect", "ellipse"]) {
      const packet = buildShapeCommitPacket({
        trackSid: TRACK,
        item: makeShapeItem(`shape-${tool}`, { tool }),
      })
      expect(decodeAnnotationPacket(encodeAnnotationPacket(packet))).toEqual(
        packet,
      )
    }
  })

  test("rejects shape commits with an invalid tool, coords or author", () => {
    const packet = buildShapeCommitPacket({
      trackSid: TRACK,
      item: makeShapeItem("s1"),
    })
    expect(
      validateAnnotationPacket({
        ...packet,
        item: { ...packet.item, tool: "pen" },
      }),
    ).toBeNull()
    expect(
      validateAnnotationPacket({
        ...packet,
        item: { ...packet.item, x2: 1.4 },
      }),
    ).toBeNull()
    expect(
      validateAnnotationPacket({
        ...packet,
        item: { ...packet.item, authorId: "" },
      }),
    ).toBeNull()
  })

  test("round-trips multi-line text-commit and rejects invalid text items", () => {
    const packet = buildTextCommitPacket({
      trackSid: TRACK,
      item: makeTextItem("t1"),
    })
    expect(decodeAnnotationPacket(encodeAnnotationPacket(packet))).toEqual(
      packet,
    )
    expect(
      validateAnnotationPacket({
        ...packet,
        item: { ...packet.item, text: "" },
      }),
    ).toBeNull()
    expect(
      validateAnnotationPacket({
        ...packet,
        item: { ...packet.item, fontSize: 0 },
      }),
    ).toBeNull()
    expect(
      validateAnnotationPacket({
        ...packet,
        item: { ...packet.item, x: -0.1 },
      }),
    ).toBeNull()
  })

  test("round-trips laser-move, undo and redo", () => {
    const laser = buildLaserMovePacket({
      trackSid: TRACK,
      authorName: "An",
      color: "#ffffff",
      x: 0.2,
      y: 0.3,
      ts: 1234,
    })
    expect(decodeAnnotationPacket(encodeAnnotationPacket(laser))).toEqual(laser)

    const undo = buildUndoPacket({ trackSid: TRACK, id: "s1" })
    expect(decodeAnnotationPacket(encodeAnnotationPacket(undo))).toEqual(undo)
    expect(
      validateAnnotationPacket({ ...undo, id: "" }),
    ).toBeNull()

    const redo = buildRedoPacket({
      trackSid: TRACK,
      item: makeShapeItem("s1"),
    })
    expect(decodeAnnotationPacket(encodeAnnotationPacket(redo))).toEqual(redo)
    expect(
      validateAnnotationPacket({
        ...redo,
        item: { ...redo.item, kind: "unknown" },
      }),
    ).toBeNull()
  })

  test("validateAnnotationItem normalizes every supported item kind", () => {
    expect(validateAnnotationItem(makeStrokeItem("s1"))).toMatchObject({
      kind: "stroke",
      id: "s1",
    })
    expect(validateAnnotationItem(makeShapeItem("s2"))).toMatchObject({
      kind: "shape",
      id: "s2",
    })
    expect(validateAnnotationItem(makeTextItem("t1"))).toMatchObject({
      kind: "text",
      id: "t1",
      text: "Hello\nWorld",
    })
    expect(validateAnnotationItem({ ...makeShapeItem("s3"), kind: "text" })).toBeNull()
  })
})

describe("sync snapshot chunking", () => {
  test("chunks a large snapshot into packets of at most 12 KB", () => {
    const items = Array.from({ length: 60 }, (_, i) =>
      makeStrokeItem(`s${i}`, 12),
    )
    const chunks = buildSyncSnapshotChunks({
      trackSid: TRACK,
      items,
      snapId: "snap-1",
      presenterLocked: false,
    })

    expect(chunks.length).toBeGreaterThan(1)
    expect(chunks[0]).toMatchObject({
      v: 1,
      trackSid: TRACK,
      t: "sync-snap",
      snapId: "snap-1",
    })
    chunks.forEach((chunk) => {
      expect(encodeAnnotationPacket(chunk).byteLength).toBeLessThanOrEqual(
        MAX_SYNC_PACKET_BYTES,
      )
    })
    expect(chunks.map((c) => c.chunkIndex)).toEqual(
      chunks.map((_, i) => i),
    )
    expect(chunks.every((c) => c.totalChunks === chunks.length)).toBe(true)
  })

  test("reassembles chunks received out of order", () => {
    const items = Array.from({ length: 40 }, (_, i) =>
      makeStrokeItem(`s${i}`, 8),
    )
    const chunks = buildSyncSnapshotChunks({
      trackSid: TRACK,
      items,
      snapId: "snap-2",
      presenterLocked: true,
    })

    let buffers = createAnnotationSyncBuffers()
    let result = null
    for (const chunk of [...chunks].reverse()) {
      result = reassembleSyncChunk(buffers, chunk)
      buffers = result.buffers
      if (result.complete) break
    }

    expect(result.complete).toBe(true)
    expect(result.presenterLocked).toBe(true)
    expect(result.items.map((i) => i.id)).toEqual(items.map((i) => i.id))
  })

  test("does not complete until every chunk arrived", () => {
    const items = Array.from({ length: 60 }, (_, i) =>
      makeStrokeItem(`s${i}`, 12),
    )
    const chunks = buildSyncSnapshotChunks({
      trackSid: TRACK,
      items,
      snapId: "snap-3",
    })
    expect(chunks.length).toBeGreaterThan(1)
    const first = reassembleSyncChunk(
      createAnnotationSyncBuffers(),
      chunks[0],
    )

    expect(first.complete).toBe(false)
    expect(first.items).toBeNull()
  })

  test("snapshots carry strokes, shapes and text to late joiners", () => {
    const items = [
      makeStrokeItem("s1"),
      makeShapeItem("shape-1", { tool: "ellipse" }),
      makeTextItem("text-1"),
    ]
    const chunks = buildSyncSnapshotChunks({
      trackSid: TRACK,
      items,
      snapId: "mixed-1",
    })
    const result = reassembleSyncChunk(
      createAnnotationSyncBuffers(),
      chunks[0],
    )

    expect(result.complete).toBe(true)
    expect(result.items.map((item) => item.kind)).toEqual([
      "stroke",
      "shape",
      "text",
    ])
  })

  test("an empty locked store still tells late joiners the lock", () => {
    const chunks = buildSyncSnapshotChunks({
      trackSid: TRACK,
      items: [],
      snapId: "lock-only",
      presenterLocked: true,
    })

    expect(chunks).toHaveLength(1)
    const result = reassembleSyncChunk(
      createAnnotationSyncBuffers(),
      chunks[0],
    )
    expect(result.complete).toBe(true)
    expect(result.items).toEqual([])
    expect(result.presenterLocked).toBe(true)
  })

  test("ignores mismatched totalChunks and empty item lists", () => {
    expect(
      buildSyncSnapshotChunks({ trackSid: TRACK, items: [], snapId: "x" }),
    ).toEqual([])

    const chunk = buildSyncSnapshotChunks({
      trackSid: TRACK,
      items: [makeStrokeItem("a")],
      snapId: "x",
    })[0]
    const buffers = {
      x: {
        totalChunks: 2,
        chunks: [null, null],
        presenterLocked: false,
      },
    }
    const result = reassembleSyncChunk(buffers, chunk)
    expect(result.complete).toBe(false)
  })
})

describe("presentation surface keys", () => {
  test("buildScreenSurfaceKey validates and prefixes screen tracks", () => {
    expect(buildScreenSurfaceKey("TR_screen_1")).toBe("screen:TR_screen_1")
    expect(buildScreenSurfaceKey("")).toBeNull()
    expect(buildScreenSurfaceKey("TR screen")).toBeNull()
    expect(buildScreenSurfaceKey("a".repeat(241))).toBeNull()
    expect(buildScreenSurfaceKey(null)).toBeNull()
  })

  test("buildPresentationSurfaceKey enforces id and page bounds", () => {
    expect(buildPresentationSurfaceKey("p1", 1)).toBe("pres:p1:p1")
    expect(buildPresentationSurfaceKey("p1", 9999)).toBe("pres:p1:p9999")
    expect(buildPresentationSurfaceKey("p1", 0)).toBeNull()
    expect(buildPresentationSurfaceKey("p1", 10000)).toBeNull()
    expect(buildPresentationSurfaceKey("p1", 1.5)).toBeNull()
    expect(buildPresentationSurfaceKey("bad id", 1)).toBeNull()
    expect(buildPresentationSurfaceKey("bad:id", 1)).toBeNull()
    expect(buildPresentationSurfaceKey("", 1)).toBeNull()
    expect(buildPresentationSurfaceKey(null, 1)).toBeNull()
  })

  test("parseSurfaceKey round-trips screen and presentation keys", () => {
    expect(parseSurfaceKey("screen:TR_screen_1")).toEqual({
      kind: "screen",
      trackSid: "TR_screen_1",
    })
    expect(parseSurfaceKey("pres:p1:p12")).toEqual({
      kind: "presentation",
      presentationId: "p1",
      pageIndex: 12,
    })
    expect(parseSurfaceKey("pres:p1:p0")).toBeNull()
    expect(parseSurfaceKey("screen:")).toBeNull()
    expect(parseSurfaceKey("")).toBeNull()
    expect(parseSurfaceKey(null)).toBeNull()
  })

  test("resolvePacketSurfaceKey keeps v1 compatibility and prefers pres keys", () => {
    expect(resolvePacketSurfaceKey({ trackSid: "TR_legacy" })).toBe(
      "screen:TR_legacy",
    )
    expect(
      resolvePacketSurfaceKey({
        trackSid: "TR_legacy",
        surfaceKey: "pres:p1:p3",
      }),
    ).toBe("pres:p1:p3")
    expect(resolvePacketSurfaceKey({ trackSid: "pres:p1:p3" })).toBe(
      "pres:p1:p3",
    )
    expect(
      resolvePacketSurfaceKey({ trackSid: "TR_legacy", surfaceKey: "bad key" }),
    ).toBe("screen:TR_legacy")
    expect(resolvePacketSurfaceKey(null)).toBeNull()
  })
})

describe("sync-req scope and legacy packet compatibility", () => {
  test("accepts optional page/presentation scope and rejects invalid scope", () => {
    const scopedPage = buildSyncRequestPacket({
      trackSid: "pres:p1:p2",
      requesterId: "42",
      scope: "page",
    })
    expect(scopedPage).toMatchObject({
      surfaceKey: "pres:p1:p2",
      scope: "page",
    })
    expect(validateAnnotationPacket(scopedPage).scope).toBe("page")

    const scopedPresentation = buildSyncRequestPacket({
      trackSid: "pres:p1:p2",
      requesterId: "42",
      scope: "presentation",
    })
    expect(validateAnnotationPacket(scopedPresentation).scope).toBe(
      "presentation",
    )

    const unscoped = buildSyncRequestPacket({
      trackSid: "TR_screen_1",
      requesterId: "42",
    })
    expect(unscoped.scope).toBeUndefined()
    expect(validateAnnotationPacket(unscoped).scope).toBeUndefined()

    expect(
      validateAnnotationPacket({
        ...unscoped,
        scope: "bogus",
      }),
    ).toBeNull()
  })

  test("v1 packets omit surfaceKey on bare tracks and include it on pres keys", () => {
    const bare = buildStrokeEndPacket({
      trackSid: "TR_screen_1",
      item: makeStrokeItem("s1"),
    })
    expect(bare.surfaceKey).toBeUndefined()
    expect(validateAnnotationPacket(bare).surfaceKey).toBeUndefined()

    const presentation = buildStrokeEndPacket({
      trackSid: "pres:p1:p2",
      item: makeStrokeItem("s2"),
    })
    expect(presentation.surfaceKey).toBe("pres:p1:p2")
    expect(validateAnnotationPacket(presentation).surfaceKey).toBe("pres:p1:p2")

    expect(
      validateAnnotationPacket({ ...bare, surfaceKey: "bad key" }),
    ).toBeNull()
  })
})

describe("presentationSyncProtocol", () => {
  test("uses the presentation-sync topic and round-trips page changes", () => {
    expect(PRESENTATION_SYNC_TOPIC).toBe("presentation-sync")
    const packet = buildPresentationSyncPacket({
      type: "page-change",
      sessionId: 7,
      presentationId: "p1",
      currentPage: 3,
      pageCount: 10,
      updatedAt: 1700000000000,
    })
    const encoded = encodePresentationSyncPacket(packet)
    expect(encoded).toBeInstanceOf(Uint8Array)
    expect(decodePresentationSyncPacket(encoded)).toEqual(packet)
    expect(decodePresentationSyncPacket(encoded.buffer)).toEqual(packet)
  })

  test("supports state-changed close packets without a presentation id", () => {
    const packet = buildPresentationSyncPacket({
      type: "state-changed",
      sessionId: 9,
      presentationId: null,
      currentPage: 0,
      pageCount: 0,
      updatedAt: 123,
    })
    expect(decodePresentationSyncPacket(packet)).toEqual(packet)
  })

  test("rejects invalid versions and session ids", () => {
    const valid = buildPresentationSyncPacket({
      type: "page-change",
      sessionId: 5,
      presentationId: "p1",
      currentPage: 1,
      pageCount: 4,
      updatedAt: 1,
    })
    expect(validatePresentationSyncPacket({ ...valid, v: 2 })).toBeNull()
    expect(validatePresentationSyncPacket({ ...valid, sessionId: 0 })).toBeNull()
    expect(
      validatePresentationSyncPacket({ ...valid, sessionId: "5" }),
    ).toBeNull()
    expect(
      validatePresentationSyncPacket({ ...valid, sessionId: 1.5 }),
    ).toBeNull()
    expect(decodePresentationSyncPacket({ ...valid, v: 99 })).toBeNull()
    expect(() =>
      encodePresentationSyncPacket({ ...valid, sessionId: -1 }),
    ).toThrow()
  })

  test("rejects oversized payloads above 4096 bytes", () => {
    const padded = " ".repeat(4096) + JSON.stringify({ v: 1 })
    expect(decodePresentationSyncPacket(padded)).toBeNull()
    expect(decodePresentationSyncPacket(new Uint8Array(5000))).toBeNull()
  })
})

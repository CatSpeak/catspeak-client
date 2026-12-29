import { describe, expect, it } from "vitest"

import {
  JAMBOARD_PROTOCOL_VERSION,
  MAX_JAMBOARD_PAGES,
  MAX_STICKIES_PER_PAGE,
  MAX_SYNC_PACKET_BYTES,
  STICKY_COLORS,
  applyJamboardPacketToState,
  applyJamboardSnapshotToState,
  applyPageBackgroundImageToState,
  buildJamboardSnapshotChunks,
  buildPageImageChunks,
  createInitialJamboardState,
  createJamboardSyncBuffers,
  createPageImageSyncBuffers,
  decodeJamboardPacket,
  encodeJamboardPacket,
  reassembleJamboardSyncChunk,
  reassemblePageImageChunk,
  validateJamboardPacket,
} from "./jamboardProtocol"

const textEncoder = new TextEncoder()

describe("jamboardProtocol", () => {
  it("validates and round-trips stroke, shape, text, sticky and lifecycle packets", () => {
    const packets = [
      { v: JAMBOARD_PROTOCOL_VERSION, t: "board-open" },
      { v: JAMBOARD_PROTOCOL_VERSION, t: "board-lock", locked: true },
      {
        v: JAMBOARD_PROTOCOL_VERSION,
        t: "page-add",
        pageId: "page-2",
        background: "dots",
      },
      {
        v: JAMBOARD_PROTOCOL_VERSION,
        t: "sticky-upsert",
        pageId: "page-1",
        item: {
          id: "st-1",
          kind: "sticky",
          stickyColor: STICKY_COLORS[0],
          text: "  Hello Jamboard  ",
          x: 0.2,
          y: 0.3,
          authorId: "10",
          authorName: "Alice",
        },
      },
      {
        v: JAMBOARD_PROTOCOL_VERSION,
        t: "stroke-end",
        pageId: "page-1",
        item: {
          id: "sr-1",
          kind: "stroke",
          tool: "pen",
          color: "#1e293b",
          width: 4,
          authorId: "10",
          authorName: "Alice",
          pts: [
            [0.1, 0.1],
            [0.5, 0.5],
          ],
        },
      },
    ]

    for (const pkt of packets) {
      const encoded = encodeJamboardPacket(pkt)
      const decoded = decodeJamboardPacket(encoded)
      expect(decoded).not.toBeNull()
      expect(decoded.t).toBe(pkt.t)
    }

    expect(validateJamboardPacket({ v: 99, t: "board-open" })).toBeNull()
    expect(
      validateJamboardPacket({
        v: 1,
        t: "sticky-upsert",
        pageId: "page-1",
        item: {
          id: "bad",
          kind: "sticky",
          stickyColor: "#000000",
          text: "nope",
          x: 0.1,
          y: 0.1,
          authorId: "10",
          authorName: "Alice",
        },
      }),
    ).toBeNull()
    expect(
      validateJamboardPacket({ v: 1, t: "page-bg", pageId: "p1", background: "neon" }),
    ).toBeNull()
  })

  it("stamps verified sender identity and blocks spoofing", () => {
    let state = createInitialJamboardState()
    state = applyJamboardPacketToState(
      state,
      { v: 1, t: "board-open" },
      { senderAuthorId: "1", senderAuthorName: "Host", senderCanModerate: true },
    )
    state = applyJamboardPacketToState(
      state,
      {
        v: 1,
        t: "sticky-upsert",
        pageId: "page-1",
        item: {
          id: "st-spoof",
          kind: "sticky",
          stickyColor: STICKY_COLORS[1],
          text: "Spoof attempt",
          x: 0.2,
          y: 0.2,
          authorId: "1",
          authorName: "Fake Host",
        },
      },
      { senderAuthorId: "99", senderAuthorName: "Bob", senderCanModerate: false },
    )
    const note = state.pages[0].items[0]
    expect(note.authorId).toBe("99")
    expect(note.authorName).toBe("Bob")
  })

  it("enforces sticky ownership, board lock, and max sticky cap", () => {
    let state = createInitialJamboardState()
    state = applyJamboardPacketToState(
      state,
      { v: 1, t: "board-open" },
      { senderAuthorId: "1", senderAuthorName: "Host", senderCanModerate: true },
    )
    state = applyJamboardPacketToState(
      state,
      {
        v: 1,
        t: "sticky-upsert",
        pageId: "page-1",
        item: {
          id: "st-alice",
          kind: "sticky",
          stickyColor: STICKY_COLORS[0],
          text: "Alice note",
          x: 0.1,
          y: 0.1,
          authorId: "2",
          authorName: "Alice",
        },
      },
      { senderAuthorId: "2", senderAuthorName: "Alice", senderCanModerate: false },
    )

    // Bob cannot move or delete Alice's sticky
    const afterBobMove = applyJamboardPacketToState(
      state,
      { v: 1, t: "sticky-move", pageId: "page-1", id: "st-alice", x: 0.5, y: 0.5 },
      { senderAuthorId: "3", senderAuthorName: "Bob", senderCanModerate: false },
    )
    expect(afterBobMove.pages[0].items[0].x).toBe(0.1)

    const afterBobDelete = applyJamboardPacketToState(
      state,
      { v: 1, t: "sticky-delete", pageId: "page-1", id: "st-alice" },
      { senderAuthorId: "3", senderAuthorName: "Bob", senderCanModerate: false },
    )
    expect(afterBobDelete.pages[0].items).toHaveLength(1)

    // Host locks the board -> regular member cannot add items, host still can
    state = applyJamboardPacketToState(
      state,
      { v: 1, t: "board-lock", locked: true },
      { senderAuthorId: "1", senderAuthorName: "Host", senderCanModerate: true },
    )
    expect(state.boardLocked).toBe(true)

    const memberAttempt = applyJamboardPacketToState(
      state,
      {
        v: 1,
        t: "text-commit",
        pageId: "page-1",
        item: {
          id: "tx-blocked",
          kind: "text",
          color: "#1e293b",
          fontSize: 24,
          x: 0.2,
          y: 0.2,
          text: "blocked",
          authorId: "2",
          authorName: "Alice",
        },
      },
      { senderAuthorId: "2", senderAuthorName: "Alice", senderCanModerate: false },
    )
    expect(memberAttempt.pages[0].items).toHaveLength(1)

    // Regular member cannot unlock board
    const unlockAttempt = applyJamboardPacketToState(
      state,
      { v: 1, t: "board-lock", locked: false },
      { senderAuthorId: "2", senderAuthorName: "Alice", senderCanModerate: false },
    )
    expect(unlockAttempt.boardLocked).toBe(true)

    // Host can unlock and enforce MAX_STICKIES_PER_PAGE
    state = applyJamboardPacketToState(
      state,
      { v: 1, t: "board-lock", locked: false },
      { senderAuthorId: "1", senderAuthorName: "Host", senderCanModerate: true },
    )
    for (let i = 0; i < MAX_STICKIES_PER_PAGE + 5; i += 1) {
      state = applyJamboardPacketToState(
        state,
        {
          v: 1,
          t: "sticky-upsert",
          pageId: "page-1",
          item: {
            id: `st-cap-${i}`,
            kind: "sticky",
            stickyColor: STICKY_COLORS[i % STICKY_COLORS.length],
            text: `Note ${i}`,
            x: 0.1,
            y: 0.1,
            authorId: "1",
            authorName: "Host",
          },
        },
        { senderAuthorId: "1", senderAuthorName: "Host", senderCanModerate: true },
      )
    }
    expect(state.pages[0].items.filter((i) => i.kind === "sticky")).toHaveLength(
      MAX_STICKIES_PER_PAGE,
    )
  })

  it("handles multi-page add, delete, background, board close persistence, and clear scopes", () => {
    let state = createInitialJamboardState()
    state = applyJamboardPacketToState(
      state,
      { v: 1, t: "board-open" },
      { senderAuthorId: "1", senderAuthorName: "Host", senderCanModerate: true },
    )

    for (let i = 2; i <= MAX_JAMBOARD_PAGES + 3; i += 1) {
      state = applyJamboardPacketToState(
        state,
        { v: 1, t: "page-add", pageId: `page-${i}`, background: "grid" },
        { senderAuthorId: "1", senderAuthorName: "Host", senderCanModerate: true },
      )
    }
    expect(state.pages).toHaveLength(MAX_JAMBOARD_PAGES)

    state = applyJamboardPacketToState(
      state,
      { v: 1, t: "page-bg", pageId: "page-1", background: "chalkboard" },
      { senderAuthorId: "1", senderAuthorName: "Host", senderCanModerate: true },
    )
    expect(state.pages[0].background).toBe("chalkboard")

    // Closing preserves pages
    state = applyJamboardPacketToState(
      state,
      { v: 1, t: "board-close" },
      { senderAuthorId: "1", senderAuthorName: "Host", senderCanModerate: true },
    )
    expect(state.isOpen).toBe(false)
    expect(state.pages).toHaveLength(MAX_JAMBOARD_PAGES)

    // Deleting active page falls back to adjacent page
    state = applyJamboardPacketToState(
      state,
      { v: 1, t: "page-delete", pageId: state.activePageId },
      { senderAuthorId: "1", senderAuthorName: "Host", senderCanModerate: true },
    )
    expect(state.pages).toHaveLength(MAX_JAMBOARD_PAGES - 1)
    expect(state.pages.some((p) => p.id === state.activePageId)).toBe(true)

    // Clear others blocked for member
    state = applyJamboardPacketToState(
      state,
      {
        v: 1,
        t: "text-commit",
        pageId: "page-1",
        item: {
          id: "t-host",
          kind: "text",
          color: "#ffffff",
          fontSize: 24,
          x: 0.1,
          y: 0.1,
          text: "Host",
          authorId: "1",
          authorName: "Host",
        },
      },
      { senderAuthorId: "1", senderAuthorName: "Host", senderCanModerate: true },
    )
    state = applyJamboardPacketToState(
      state,
      {
        v: 1,
        t: "text-commit",
        pageId: "page-1",
        item: {
          id: "t-stu",
          kind: "text",
          color: "#ffffff",
          fontSize: 24,
          x: 0.2,
          y: 0.2,
          text: "Student",
          authorId: "2",
          authorName: "Student",
        },
      },
      { senderAuthorId: "2", senderAuthorName: "Student", senderCanModerate: false },
    )
    const blockedClear = applyJamboardPacketToState(
      state,
      { v: 1, t: "clear", pageId: "page-1", scope: "all" },
      { senderAuthorId: "2", senderAuthorName: "Student", senderCanModerate: false },
    )
    expect(blockedClear.pages[0].items).toHaveLength(2)

    const clearMine = applyJamboardPacketToState(
      state,
      { v: 1, t: "clear", pageId: "page-1", scope: "mine", authorId: "2" },
      { senderAuthorId: "2", senderAuthorName: "Student", senderCanModerate: false },
    )
    expect(clearMine.pages[0].items).toHaveLength(1)
    expect(clearMine.pages[0].items[0].id).toBe("t-host")
  })

  it("chunks large snapshots <= 12 KB and reassembles identically", () => {
    let state = createInitialJamboardState()
    state = applyJamboardPacketToState(
      state,
      { v: 1, t: "board-open" },
      { senderAuthorId: "1", senderAuthorName: "Host", senderCanModerate: true },
    )
    state = applyJamboardPacketToState(
      state,
      { v: 1, t: "page-add", pageId: "page-2", background: "lines" },
      { senderAuthorId: "1", senderAuthorName: "Host", senderCanModerate: true },
    )

    for (let i = 0; i < 60; i += 1) {
      const pts = Array.from({ length: 20 }, (_, idx) => [
        Number(((idx / 20) * 0.9).toFixed(4)),
        Number(((i / 60) * 0.9).toFixed(4)),
      ])
      state = applyJamboardPacketToState(
        state,
        {
          v: 1,
          t: "stroke-end",
          pageId: i % 2 === 0 ? "page-1" : "page-2",
          item: {
            id: `s-${i}`,
            kind: "stroke",
            tool: "pen",
            color: "#ef4444",
            width: 4,
            authorId: "1",
            authorName: "Host",
            pts,
          },
        },
        { senderAuthorId: "1", senderAuthorName: "Host", senderCanModerate: true },
      )
    }

    const chunks = buildJamboardSnapshotChunks({ state, snapId: "snap-test" })
    expect(chunks.length).toBeGreaterThan(1)
    for (const chunk of chunks) {
      const encoded = encodeJamboardPacket(chunk)
      expect(encoded.byteLength).toBeLessThanOrEqual(MAX_SYNC_PACKET_BYTES)
      expect(textEncoder.encode(JSON.stringify(chunk)).byteLength).toBeLessThanOrEqual(
        MAX_SYNC_PACKET_BYTES,
      )
    }

    let buffers = createJamboardSyncBuffers()
    let complete = null
    for (const chunk of chunks) {
      const res = reassembleJamboardSyncChunk(buffers, chunk)
      buffers = res.buffers
      if (res.complete) complete = res
    }
    expect(complete).not.toBeNull()

    const hydrated = applyJamboardSnapshotToState(
      createInitialJamboardState(),
      complete,
    )
    expect(hydrated.isOpen).toBe(true)
    expect(hydrated.pages).toHaveLength(2)
    expect(hydrated.pages[0].background).toBe("blank")
    expect(hydrated.pages[1].background).toBe("lines")
    expect(hydrated.pages[0].items).toHaveLength(30)
    expect(hydrated.pages[1].items).toHaveLength(30)
    expect(hydrated.activePageId).toBe("page-2")
  })

  it("supports screen & image backgrounds, chunks image payloads, and clears image on switch", () => {
    const sampleDataUrl = `data:image/jpeg;base64,${"A".repeat(20_000)}`
    let state = createInitialJamboardState()
    state = applyJamboardPacketToState(
      state,
      { v: 1, t: "board-open" },
      { senderAuthorId: "1", senderAuthorName: "Host", senderCanModerate: true },
    )
    state = applyJamboardPacketToState(
      state,
      { v: 1, t: "page-bg", pageId: "page-1", background: "screen" },
      { senderAuthorId: "1", senderAuthorName: "Host", senderCanModerate: true },
    )
    expect(state.pages[0].background).toBe("screen")

    state = applyJamboardPacketToState(
      state,
      { v: 1, t: "page-add", pageId: "page-2", background: "image" },
      { senderAuthorId: "1", senderAuthorName: "Host", senderCanModerate: true },
    )
    const chunks = buildPageImageChunks({
      pageId: "page-2",
      imageId: "img-1",
      dataUrl: sampleDataUrl,
    })
    expect(chunks.length).toBeGreaterThan(2)

    let buffers = createPageImageSyncBuffers()
    let complete = null
    for (const chunk of chunks) {
      const encoded = encodeJamboardPacket(chunk)
      expect(encoded.byteLength).toBeLessThanOrEqual(MAX_SYNC_PACKET_BYTES)
      const res = reassemblePageImageChunk(buffers, chunk)
      buffers = res.buffers
      if (res.complete) complete = res
    }
    expect(complete?.dataUrl).toBe(sampleDataUrl)

    state = applyPageBackgroundImageToState(state, {
      pageId: complete.pageId,
      dataUrl: complete.dataUrl,
    })
    expect(state.pages[1].background).toBe("image")
    expect(state.pages[1].backgroundImage).toBe(sampleDataUrl)

    // Rejects invalid image chunk characters / non-image URL
    expect(
      validateJamboardPacket({
        v: 1,
        t: "page-bg-img-chunk",
        pageId: "page-2",
        imageId: "img-bad",
        chunkIndex: 0,
        totalChunks: 1,
        dataChunk: "<script>alert(1)</script>",
      }),
    ).toBeNull()
    expect(
      buildPageImageChunks({
        pageId: "page-2",
        imageId: "img-bad",
        dataUrl: "https://evil.example/foo.png",
      }),
    ).toEqual([])

    // Snapshot preserves existing backgroundImage when background === "image"
    const preserved = applyJamboardSnapshotToState(state, {
      meta: {
        isOpen: true,
        boardLocked: false,
        activePageId: "page-2",
        pagesMeta: [
          { id: "page-1", background: "screen" },
          { id: "page-2", background: "image" },
        ],
      },
      ops: [],
    })
    expect(preserved.pages[1].backgroundImage).toBe(sampleDataUrl)

    // Switching away from image clears backgroundImage
    const cleared = applyJamboardPacketToState(
      state,
      { v: 1, t: "page-bg", pageId: "page-2", background: "blank" },
      { senderAuthorId: "1", senderAuthorName: "Host", senderCanModerate: true },
    )
    expect(cleared.pages[1].background).toBe("blank")
    expect(cleared.pages[1].backgroundImage).toBeNull()
  })
})

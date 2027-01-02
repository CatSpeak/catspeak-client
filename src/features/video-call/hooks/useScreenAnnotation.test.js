// @vitest-environment happy-dom
import React, { act } from "react"
import { createRoot } from "react-dom/client"
import { RoomEvent } from "livekit-client"
import { afterEach, describe, expect, test, vi } from "vitest"

import {
  ANNOTATION_POINT_BATCH_MS,
  useScreenAnnotation,
  applyAnnotationPacketToState,
  applySyncSnapshotToState,
  computeAnnotationPermissions,
  createAnnotationHistory,
  createAnnotationState,
  handleAnnotationSyncSnapshot,
  isAnnotationModerator,
  isLaserTrailExpired,
  pruneAnnotationLasers,
  recordAnnotationHistoryCommit,
  resetAnnotationStateForTrack,
  resolveAnnotationSenderAuthority,
  resolveSyncRequestResponse,
  shouldFlushPointBatch,
  takeRedoEntry,
  takeUndoEntry,
} from "./useScreenAnnotation.js"
import {
  MAX_ANNOTATION_ITEMS,
  MAX_LIVE_STROKES,
  MAX_STROKE_POINTS,
  buildClearPacket,
  buildErasePacket,
  buildLaserMovePacket,
  buildPresenterLockPacket,
  buildRedoPacket,
  buildShapeCommitPacket,
  buildStrokeEndPacket,
  buildStrokePointPacket,
  buildStrokeStartPacket,
  buildSyncSnapshotChunks,
  buildTextCommitPacket,
  buildUndoPacket,
  createAnnotationSyncBuffers,
  ANNOTATION_TOPIC,
  encodeAnnotationPacket,
  buildPresentationSurfaceKey,
  buildSyncRequestPacket,
} from "../utils/annotationProtocol.js"
import { LASER_TTL_MS } from "../utils/annotationRenderer.js"

const TRACK = "TR_screen_1"

const makeItem = (id, authorId = "42") => ({
  id,
  kind: "stroke",
  tool: "pen",
  color: "#ef4444",
  width: 4,
  authorId,
  authorName: "An",
  pts: [
    [0.1, 0.1],
    [0.2, 0.2],
  ],
})

const startPacket = (id = "s1", authorId = "42") =>
  buildStrokeStartPacket({
    trackSid: TRACK,
    id,
    tool: "pen",
    color: "#ef4444",
    width: 4,
    authorId,
    authorName: "An",
    pt: [0.1, 0.1],
  })

describe("computeAnnotationPermissions", () => {
  const base = { accountId: "7", allowAnnotation: true }

  test("host and presenter can always annotate and moderate", () => {
    expect(computeAnnotationPermissions({ ...base, isHost: true })).toMatchObject(
      { canAnnotate: true, canModerateAnnotation: true },
    )
    expect(
      computeAnnotationPermissions({ ...base, isPresenter: true }),
    ).toMatchObject({ canAnnotate: true, canModerateAnnotation: true })
  })

  test("co-host with manage_student_share can annotate and moderate", () => {
    expect(
      computeAnnotationPermissions({
        ...base,
        coHost: {
          coHostAccountId: 7,
          permissions: ["manage_student_share"],
        },
      }),
    ).toMatchObject({ canAnnotate: true, canModerateAnnotation: true })
  })

  test("regular members annotate while the default policy is open", () => {
    expect(computeAnnotationPermissions(base)).toMatchObject({
      canAnnotate: true,
      canModerateAnnotation: false,
    })
  })

  test("the policy seam can close annotation for regular members", () => {
    expect(
      computeAnnotationPermissions({ ...base, allowAnnotation: false }),
    ).toMatchObject({ canAnnotate: false, canModerateAnnotation: false })
    expect(
      computeAnnotationPermissions({
        ...base,
        allowAnnotation: false,
        isHost: true,
      }),
    ).toMatchObject({ canAnnotate: true, canModerateAnnotation: true })
  })

  test("disabled annotation denies everyone", () => {
    expect(
      computeAnnotationPermissions({ ...base, isHost: true, enabled: false })
        .canAnnotate,
    ).toBe(false)
  })

  test("presenter lock blocks regular members but not moderators", () => {
    const locked = { ...base, presenterLocked: true }

    expect(computeAnnotationPermissions(locked)).toMatchObject({
      canAnnotate: false,
      canModerateAnnotation: false,
    })
    expect(
      computeAnnotationPermissions({ ...locked, isHost: true }).canAnnotate,
    ).toBe(true)
    expect(
      computeAnnotationPermissions({ ...locked, isPresenter: true }).canAnnotate,
    ).toBe(true)
    expect(
      computeAnnotationPermissions({
        ...locked,
        coHost: {
          coHostAccountId: 7,
          permissions: ["manage_student_share"],
        },
      }).canAnnotate,
    ).toBe(true)
  })
})

describe("applyAnnotationPacketToState", () => {
  test("builds a live stroke then commits it on stroke-end", () => {
    let state = createAnnotationState(TRACK)

    state = applyAnnotationPacketToState(state, startPacket(), { now: 1000 })
    expect(state.liveStrokes.s1.pts).toEqual([[0.1, 0.1]])

    state = applyAnnotationPacketToState(
      state,
      buildStrokePointPacket({
        trackSid: TRACK,
        id: "s1",
        pts: [
          [0.2, 0.2],
          [0.3, 0.3],
        ],
      }),
      { now: 1010 },
    )
    expect(state.liveStrokes.s1.pts).toHaveLength(3)

    state = applyAnnotationPacketToState(
      state,
      buildStrokeEndPacket({
        trackSid: TRACK,
        item: makeItem("s1"),
      }),
      { now: 2000 },
    )

    expect(state.liveStrokes.s1).toBeUndefined()
    expect(state.items).toHaveLength(1)
    expect(state.items[0]).toMatchObject({
      id: "s1",
      authorId: "42",
      createdAt: 2000,
    })
  })

  test("ignores packets for another screen track", () => {
    const state = createAnnotationState(TRACK)
    const other = buildStrokeStartPacket({
      trackSid: "TR_other",
      id: "s1",
      tool: "pen",
      color: "#ffffff",
      width: 2,
      authorId: "42",
      authorName: "An",
      pt: [0.1, 0.1],
    })

    expect(applyAnnotationPacketToState(state, other)).toBe(state)
  })

  test("enforces the 400 item FIFO cap on commits", () => {
    let state = createAnnotationState(TRACK)
    for (let i = 0; i < MAX_ANNOTATION_ITEMS + 1; i += 1) {
      state = applyAnnotationPacketToState(
        state,
        buildStrokeEndPacket({
          trackSid: TRACK,
          item: makeItem(`s${i}`),
        }),
        { now: i },
      )
    }

    expect(state.items).toHaveLength(MAX_ANNOTATION_ITEMS)
    expect(state.items[0].id).toBe("s1")
    expect(state.items.at(-1).id).toBe(`s${MAX_ANNOTATION_ITEMS}`)
  })

  test("clear mine removes the sender's strokes, never the receiver's", () => {
    let state = createAnnotationState(TRACK)
    state = applyAnnotationPacketToState(
      state,
      buildStrokeEndPacket({
        trackSid: TRACK,
        item: makeItem("mine", "42"),
      }),
      { now: 1 },
    )
    state = applyAnnotationPacketToState(
      state,
      buildStrokeEndPacket({
        trackSid: TRACK,
        item: makeItem("theirs", "99"),
      }),
      { now: 2 },
    )

    state = applyAnnotationPacketToState(
      state,
      buildClearPacket({
        trackSid: TRACK,
        scope: "mine",
        authorId: "42",
      }),
      { now: 3, selfAuthorId: "99" },
    )

    expect(state.items.map((i) => i.id)).toEqual(["theirs"])
  })

  test("clear others/all is ignored unless the receiver is a moderator", () => {
    let state = createAnnotationState(TRACK)
    state = applyAnnotationPacketToState(
      state,
      buildStrokeEndPacket({
        trackSid: TRACK,
        item: makeItem("mine", "42"),
      }),
      { now: 1 },
    )
    state = applyAnnotationPacketToState(
      state,
      buildStrokeEndPacket({
        trackSid: TRACK,
        item: makeItem("theirs", "99"),
      }),
      { now: 2 },
    )

    const clearAll = buildClearPacket({
      trackSid: TRACK,
      scope: "all",
      authorId: "42",
    })
    expect(
      applyAnnotationPacketToState(state, clearAll, {
        canModerate: false,
      }).items,
    ).toHaveLength(2)

    expect(
      applyAnnotationPacketToState(state, clearAll, {
        canModerate: true,
      }).items,
    ).toHaveLength(0)
  })

  test("erase removes committed and live strokes by id", () => {
    let state = createAnnotationState(TRACK)
    state = applyAnnotationPacketToState(state, startPacket("live"), {
      now: 1,
      senderAuthorId: "42",
    })
    state = applyAnnotationPacketToState(
      state,
      buildStrokeEndPacket({
        trackSid: TRACK,
        item: makeItem("done"),
      }),
      { now: 2, senderAuthorId: "42" },
    )

    state = applyAnnotationPacketToState(
      state,
      buildErasePacket({ trackSid: TRACK, ids: ["live", "done"] }),
      { now: 3, senderAuthorId: "42" },
    )

    expect(state.liveStrokes.live).toBeUndefined()
    expect(state.items).toHaveLength(0)
  })

  test("tracks presenter-lock state from a moderator", () => {
    const state = createAnnotationState(TRACK)
    const locked = buildPresenterLockPacket({ trackSid: TRACK, locked: true })
    expect(
      applyAnnotationPacketToState(state, locked, {
        senderCanModerate: true,
      }).presenterLocked,
    ).toBe(true)
    expect(
      applyAnnotationPacketToState(
        applyAnnotationPacketToState(state, locked, {
          senderCanModerate: true,
        }),
        buildPresenterLockPacket({ trackSid: TRACK, locked: false }),
        { senderCanModerate: true },
      ).presenterLocked,
    ).toBe(false)
  })

  test("ignores presenter-lock packets from non-moderators", () => {
    const state = createAnnotationState(TRACK)
    const locked = buildPresenterLockPacket({ trackSid: TRACK, locked: true })

    expect(
      applyAnnotationPacketToState(state, locked, {
        senderCanModerate: false,
      }),
    ).toBe(state)
    expect(
      applyAnnotationPacketToState(state, locked, {
        canModerate: false,
      }),
    ).toBe(state)
  })

  test("member draw packets are ignored while member drawing is locked", () => {
    let state = createAnnotationState(TRACK)
    state = applyAnnotationPacketToState(
      state,
      buildStrokeEndPacket({ trackSid: TRACK, item: makeItem("existing") }),
      { now: 1 },
    )

    const blocked = applyAnnotationPacketToState(state, startPacket("blocked"), {
      now: 2,
      memberDrawAllowed: false,
      senderCanModerate: false,
    })
    expect(blocked).toBe(state)
    expect(blocked.items.map((item) => item.id)).toEqual(["existing"])

    const blockedShape = applyAnnotationPacketToState(
      state,
      buildShapeCommitPacket({
        trackSid: TRACK,
        item: makeShape("blocked-shape"),
      }),
      { now: 3, memberDrawAllowed: false, senderCanModerate: false },
    )
    expect(blockedShape).toBe(state)

    const moderator = applyAnnotationPacketToState(state, startPacket("mod"), {
      now: 4,
      memberDrawAllowed: false,
      senderCanModerate: true,
    })
    expect(moderator.liveStrokes.mod).toBeTruthy()
  })
})

describe("track changes and late joiners", () => {
  test("changing trackSid clears every item and live stroke", () => {
    let state = createAnnotationState(TRACK)
    state = applyAnnotationPacketToState(
      state,
      buildStrokeEndPacket({
        trackSid: TRACK,
        item: makeItem("s1"),
      }),
    )
    state = applyAnnotationPacketToState(state, startPacket("s2"), { now: 2 })

    const next = resetAnnotationStateForTrack(state, "TR_screen_2")

    expect(next.trackSid).toBe("TR_screen_2")
    expect(next.items).toEqual([])
    expect(next.liveStrokes).toEqual({})
    expect(next.presenterLocked).toBe(false)
  })

  test("resetting to the same track is a no-op", () => {
    const state = createAnnotationState(TRACK)
    expect(resetAnnotationStateForTrack(state, TRACK)).toBe(state)
  })

  test("a snapshot seeds a late joiner without author-pill timestamps", () => {
    const late = createAnnotationState(TRACK)
    const next = applySyncSnapshotToState(late, {
      items: [makeItem("a"), makeItem("b")],
      presenterLocked: true,
    })

    expect(next.items.map((i) => i.id)).toEqual(["a", "b"])
    expect(next.items.every((i) => i.createdAt === 0)).toBe(true)
    expect(next.presenterLocked).toBe(true)
  })

  test("a snapshot keeps local strokes that were not in the snapshot", () => {
    let state = createAnnotationState(TRACK)
    state = applyAnnotationPacketToState(
      state,
      buildStrokeEndPacket({
        trackSid: TRACK,
        item: makeItem("local"),
      }),
      { now: 500 },
    )

    const next = applySyncSnapshotToState(state, {
      items: [makeItem("remote")],
    })

    expect(next.items.map((i) => i.id)).toEqual(["remote", "local"])
  })
})

describe("point batching", () => {
  test("batches stroke points at no more than 30fps", () => {
    expect(ANNOTATION_POINT_BATCH_MS).toBeGreaterThanOrEqual(33)
    expect(shouldFlushPointBatch(0, 20)).toBe(false)
    expect(shouldFlushPointBatch(0, ANNOTATION_POINT_BATCH_MS)).toBe(true)
  })
})

describe("trusted annotation control packets", () => {
  const participant = (accountId) => ({
    identity: "participant",
    metadata: JSON.stringify({ accountId }),
  })

  test("resolves host, presenter and co-host ids as moderators", () => {
    const moderators = [1, 2, 3]

    expect(isAnnotationModerator("1", moderators)).toBe(true)
    expect(isAnnotationModerator(2, moderators)).toBe(true)
    expect(isAnnotationModerator("99", moderators)).toBe(false)
    expect(isAnnotationModerator(null, moderators)).toBe(false)

    expect(
      resolveAnnotationSenderAuthority(participant(2), moderators),
    ).toEqual({ senderAuthorId: "2", senderCanModerate: true })
    expect(
      resolveAnnotationSenderAuthority(participant(99), moderators),
    ).toEqual({ senderAuthorId: "99", senderCanModerate: false })
  })

  test("ignores a sync snapshot from a non-moderator", () => {
    const buffers = createAnnotationSyncBuffers()
    const [packet] = buildSyncSnapshotChunks({
      trackSid: TRACK,
      items: [makeItem("a")],
    })

    expect(handleAnnotationSyncSnapshot(buffers, packet, false)).toBeNull()
    expect(handleAnnotationSyncSnapshot(buffers, packet, null)).toBeNull()
  })

  test("accepts a snapshot from the presenter/host moderator", () => {
    const [packet] = buildSyncSnapshotChunks({
      trackSid: TRACK,
      items: [makeItem("a")],
      presenterLocked: true,
    })

    const handled = handleAnnotationSyncSnapshot(
      createAnnotationSyncBuffers(),
      packet,
      true,
    )

    expect(handled.result.complete).toBe(true)
    expect(handled.result.items.map((item) => item.id)).toEqual(["a"])
    expect(handled.result.presenterLocked).toBe(true)
  })

  test("only the primary tile answers sync requests", () => {
    expect(
      resolveSyncRequestResponse({ isPrimary: false, isPresenter: true }),
    ).toBe("ignore")
    expect(
      resolveSyncRequestResponse({ isPrimary: true, isPresenter: true }),
    ).toBe("snapshot")
    expect(
      resolveSyncRequestResponse({ isPrimary: true, isHost: true }),
    ).toBe("fallback")
    expect(
      resolveSyncRequestResponse({ isPrimary: true, isHost: false }),
    ).toBe("ignore")
  })
})

const makeShape = (id, authorId = "42") => ({
  id,
  kind: "shape",
  tool: "arrow",
  color: "#3b82f6",
  width: 4,
  authorId,
  authorName: "An",
  x1: 0.1,
  y1: 0.1,
  x2: 0.5,
  y2: 0.5,
})

const makeText = (id, authorId = "42") => ({
  id,
  kind: "text",
  color: "#eab308",
  fontSize: 24,
  authorId,
  authorName: "An",
  x: 0.3,
  y: 0.4,
  text: "Hello\nWorld",
})

describe("ticket 03 reducer", () => {
  test("shape-commit appends a normalized shape item", () => {
    const state = applyAnnotationPacketToState(
      createAnnotationState(TRACK),
      buildShapeCommitPacket({ trackSid: TRACK, item: makeShape("shape-1") }),
      { now: 500 },
    )

    expect(state.items).toHaveLength(1)
    expect(state.items[0]).toMatchObject({
      id: "shape-1",
      kind: "shape",
      createdAt: 500,
    })
  })

  test("text-commit appends the note at its normalized position", () => {
    const state = applyAnnotationPacketToState(
      createAnnotationState(TRACK),
      buildTextCommitPacket({ trackSid: TRACK, item: makeText("text-1") }),
      { now: 600 },
    )

    expect(state.items[0]).toMatchObject({
      id: "text-1",
      kind: "text",
      text: "Hello\nWorld",
      x: 0.3,
      y: 0.4,
      createdAt: 600,
    })
  })

  test("repeated commits honour the 400 item FIFO cap", () => {
    let state = createAnnotationState(TRACK)
    for (let i = 0; i < MAX_ANNOTATION_ITEMS + 2; i += 1) {
      state = applyAnnotationPacketToState(
        state,
        buildShapeCommitPacket({
          trackSid: TRACK,
          item: makeShape(`shape-${i}`),
        }),
        { now: i },
      )
    }

    expect(state.items).toHaveLength(MAX_ANNOTATION_ITEMS)
    expect(state.items.at(-1).id).toBe(`shape-${MAX_ANNOTATION_ITEMS + 1}`)
  })

  test("undo removes the sender's own item only", () => {
    let state = createAnnotationState(TRACK)
    state = applyAnnotationPacketToState(
      state,
      buildShapeCommitPacket({ trackSid: TRACK, item: makeShape("mine", "42") }),
      { now: 1 },
    )
    state = applyAnnotationPacketToState(
      state,
      buildShapeCommitPacket({
        trackSid: TRACK,
        item: makeShape("theirs", "99"),
      }),
      { now: 2 },
    )

    const next = applyAnnotationPacketToState(
      state,
      buildUndoPacket({ trackSid: TRACK, id: "mine" }),
      { now: 3, senderAuthorId: "42" },
    )
    expect(next.items.map((item) => item.id)).toEqual(["theirs"])
  })

  test("undo ignores unknown ids and other authors' items", () => {
    let state = createAnnotationState(TRACK)
    state = applyAnnotationPacketToState(
      state,
      buildShapeCommitPacket({
        trackSid: TRACK,
        item: makeShape("theirs", "99"),
      }),
      { now: 1 },
    )

    expect(
      applyAnnotationPacketToState(
        state,
        buildUndoPacket({ trackSid: TRACK, id: "missing" }),
        { now: 2, senderAuthorId: "42" },
      ),
    ).toBe(state)
    expect(
      applyAnnotationPacketToState(
        state,
        buildUndoPacket({ trackSid: TRACK, id: "theirs" }),
        { now: 2, senderAuthorId: "42" },
      ),
    ).toBe(state)
  })

  test("redo re-adds a validated item once", () => {
    const state = createAnnotationState(TRACK)
    const packet = buildRedoPacket({
      trackSid: TRACK,
      item: makeText("text-1"),
    })

    const next = applyAnnotationPacketToState(state, packet, {
      now: 700,
      senderAuthorId: "42",
    })
    expect(next.items[0]).toMatchObject({ id: "text-1", createdAt: 700 })

    expect(
      applyAnnotationPacketToState(next, packet, {
        now: 800,
        senderAuthorId: "42",
      }),
    ).toBe(next)
  })

  test("forces sender identity on remote commits and redo", () => {
    let state = createAnnotationState(TRACK)
    state = applyAnnotationPacketToState(
      state,
      buildStrokeEndPacket({ trackSid: TRACK, item: makeItem("s1", "99") }),
      { now: 1, senderAuthorId: "42", senderAuthorName: "Real Sender" },
    )
    state = applyAnnotationPacketToState(
      state,
      buildShapeCommitPacket({
        trackSid: TRACK,
        item: makeShape("sh1", "99"),
      }),
      { now: 2, senderAuthorId: "42", senderAuthorName: "Real Sender" },
    )
    state = applyAnnotationPacketToState(
      state,
      buildTextCommitPacket({ trackSid: TRACK, item: makeText("t1", "99") }),
      { now: 3, senderAuthorId: "42", senderAuthorName: "Real Sender" },
    )
    state = applyAnnotationPacketToState(
      state,
      buildRedoPacket({ trackSid: TRACK, item: makeText("t2", "42") }),
      { now: 4, senderAuthorId: "42", senderAuthorName: "Real Sender" },
    )

    expect(state.items).toHaveLength(4)
    for (const item of state.items) {
      expect(item.authorId).toBe("42")
      expect(item.authorName).toBe("Real Sender")
    }
  })

  test("fail-closed erase and undo when the sender identity is unknown", () => {
    let state = createAnnotationState(TRACK)
    state = applyAnnotationPacketToState(
      state,
      buildStrokeEndPacket({ trackSid: TRACK, item: makeItem("s1", "42") }),
      { now: 1, senderAuthorId: "42" },
    )

    expect(
      applyAnnotationPacketToState(
        state,
        buildErasePacket({ trackSid: TRACK, ids: ["s1"] }),
        { now: 2, senderAuthorId: null, canModerate: false },
      ),
    ).toBe(state)
    expect(
      applyAnnotationPacketToState(
        state,
        buildUndoPacket({ trackSid: TRACK, id: "s1" }),
        { now: 2, senderAuthorId: null },
      ),
    ).toBe(state)
  })

  test("caps simultaneous live strokes and stroke points", () => {
    let state = createAnnotationState(TRACK)
    for (let i = 0; i < MAX_LIVE_STROKES; i += 1) {
      state = applyAnnotationPacketToState(
        state,
        startPacket(`live-${i}`, "42"),
        { now: i, senderAuthorId: "42" },
      )
    }
    expect(Object.keys(state.liveStrokes)).toHaveLength(MAX_LIVE_STROKES)

    const overflow = applyAnnotationPacketToState(
      state,
      startPacket("live-overflow", "42"),
      { now: 100, senderAuthorId: "42" },
    )
    expect(overflow).toBe(state)

    const manyPoints = Array.from({ length: MAX_STROKE_POINTS + 50 }, () => [
      0.5, 0.5,
    ])
    const extended = applyAnnotationPacketToState(
      state,
      buildStrokePointPacket({
        trackSid: TRACK,
        id: "live-0",
        pts: manyPoints,
      }),
      { now: 101, senderAuthorId: "42" },
    )

    expect(extended.liveStrokes["live-0"].pts).toHaveLength(MAX_STROKE_POINTS)
  })

  test("redo is treated as member drawing and blocked while locked", () => {
    const state = createAnnotationState(TRACK)
    const packet = buildRedoPacket({
      trackSid: TRACK,
      item: makeText("text-1", "42"),
    })

    expect(
      applyAnnotationPacketToState(state, packet, {
        now: 1,
        senderAuthorId: "42",
        memberDrawAllowed: false,
      }),
    ).toBe(state)

    const moderated = applyAnnotationPacketToState(state, packet, {
      now: 1,
      senderAuthorId: "42",
      senderCanModerate: true,
      memberDrawAllowed: false,
    })
    expect(moderated.items).toHaveLength(1)
  })

  test("redo refuses to restore another author's item", () => {
    const state = createAnnotationState(TRACK)
    const packet = buildRedoPacket({
      trackSid: TRACK,
      item: makeShape("theirs", "99"),
    })

    expect(
      applyAnnotationPacketToState(state, packet, {
        now: 1,
        senderAuthorId: "42",
      }),
    ).toBe(state)
  })

  test("laser moves never enter the annotation store", () => {
    const state = applyAnnotationPacketToState(
      createAnnotationState(TRACK),
      buildLaserMovePacket({
        trackSid: TRACK,
        authorName: "An",
        color: "#ef4444",
        x: 0.2,
        y: 0.3,
        ts: 1000,
      }),
      { now: 1000, senderAuthorId: "42", senderAuthorName: "Real Sender" },
    )

    expect(state.items).toEqual([])
    expect(state.lasers["42"].trail).toEqual([{ x: 0.2, y: 0.3, ts: 1000 }])
    expect(state.lasers["42"].authorName).toBe("Real Sender")

    const next = applyAnnotationPacketToState(
      state,
      buildLaserMovePacket({
        trackSid: TRACK,
        authorName: "An",
        color: "#ef4444",
        x: 0.4,
        y: 0.5,
        ts: 1030,
      }),
      { now: 1030, senderAuthorId: "42" },
    )
    expect(next.lasers["42"].trail.map((point) => point.x)).toEqual([0.2, 0.4])
  })

  test("erase ignores unknown ids and protects others without moderation", () => {
    let state = createAnnotationState(TRACK)
    state = applyAnnotationPacketToState(
      state,
      buildShapeCommitPacket({ trackSid: TRACK, item: makeShape("mine", "42") }),
      { now: 1 },
    )
    state = applyAnnotationPacketToState(
      state,
      buildShapeCommitPacket({
        trackSid: TRACK,
        item: makeShape("theirs", "99"),
      }),
      { now: 2 },
    )

    const packet = buildErasePacket({
      trackSid: TRACK,
      ids: ["mine", "theirs", "unknown"],
    })
    const denied = applyAnnotationPacketToState(state, packet, {
      now: 3,
      senderAuthorId: "42",
      canModerate: false,
    })
    expect(denied.items.map((item) => item.id)).toEqual(["theirs"])

    const allowed = applyAnnotationPacketToState(state, packet, {
      now: 3,
      senderAuthorId: "42",
      canModerate: true,
    })
    expect(allowed.items).toEqual([])
  })

  test("clear mine cannot spoof another author's id", () => {
    let state = createAnnotationState(TRACK)
    state = applyAnnotationPacketToState(
      state,
      buildShapeCommitPacket({
        trackSid: TRACK,
        item: makeShape("theirs", "99"),
      }),
      { now: 1 },
    )
    const spoofed = buildClearPacket({
      trackSid: TRACK,
      scope: "mine",
      authorId: "99",
    })

    expect(
      applyAnnotationPacketToState(state, spoofed, {
        now: 2,
        senderAuthorId: "42",
      }),
    ).toBe(state)
    expect(
      applyAnnotationPacketToState(state, spoofed, {
        now: 2,
        senderAuthorId: "99",
      }).items,
    ).toEqual([])
  })

  test("receivers accept moderator clears even without local rights", () => {
    let state = createAnnotationState(TRACK)
    state = applyAnnotationPacketToState(
      state,
      buildShapeCommitPacket({ trackSid: TRACK, item: makeShape("a", "42") }),
      { now: 1 },
    )

    const next = applyAnnotationPacketToState(
      state,
      buildClearPacket({ trackSid: TRACK, scope: "all", authorId: "42" }),
      { now: 2, senderCanModerate: true, canModerate: false },
    )
    expect(next.items).toEqual([])
  })

  test("receivers ignore clear packets from non-moderators", () => {
    let state = createAnnotationState(TRACK)
    state = applyAnnotationPacketToState(
      state,
      buildShapeCommitPacket({ trackSid: TRACK, item: makeShape("a", "42") }),
      { now: 1 },
    )

    const next = applyAnnotationPacketToState(
      state,
      buildClearPacket({ trackSid: TRACK, scope: "all", authorId: "42" }),
      { now: 2, senderCanModerate: false, canModerate: true },
    )
    expect(next.items).toHaveLength(1)
  })

  test("clear others keeps the moderator's own annotations", () => {
    let state = createAnnotationState(TRACK)
    state = applyAnnotationPacketToState(
      state,
      buildShapeCommitPacket({ trackSid: TRACK, item: makeShape("mine", "42") }),
      { now: 1 },
    )
    state = applyAnnotationPacketToState(
      state,
      buildShapeCommitPacket({
        trackSid: TRACK,
        item: makeShape("theirs", "99"),
      }),
      { now: 2 },
    )

    const next = applyAnnotationPacketToState(
      state,
      buildClearPacket({ trackSid: TRACK, scope: "others", authorId: "42" }),
      { now: 3, canModerate: true },
    )
    expect(next.items.map((item) => item.id)).toEqual(["mine"])
  })
})

describe("undo/redo history", () => {
  test("a new commit clears the redo stack", () => {
    let history = createAnnotationHistory()
    history = recordAnnotationHistoryCommit(history, makeShape("a"))
    history = takeUndoEntry(history, [makeShape("a")], "42").history
    expect(history.redoStack).toHaveLength(1)

    history = recordAnnotationHistoryCommit(history, makeShape("b"))
    expect(history.undoStack.map((entry) => entry.id)).toEqual(["b"])
    expect(history.redoStack).toEqual([])
  })

  test("undo pops the newest own item and skips missing ones", () => {
    let history = createAnnotationHistory()
    history = recordAnnotationHistoryCommit(history, makeShape("a"))
    history = recordAnnotationHistoryCommit(history, makeShape("b"))

    const missing = takeUndoEntry(history, [makeShape("a")], "42")
    expect(missing.item.id).toBe("a")
    expect(missing.history.undoStack).toEqual([])
    expect(missing.history.redoStack.map((item) => item.id)).toEqual(["a"])
  })

  test("undo refuses items owned by another author", () => {
    let history = createAnnotationHistory()
    history = recordAnnotationHistoryCommit(history, makeShape("theirs", "99"))

    const result = takeUndoEntry(history, [makeShape("theirs", "99")], "42")
    expect(result.item).toBeNull()
    expect(result.history.redoStack).toEqual([])
  })

  test("redo re-inserts the item and returns it to the undo stack", () => {
    let history = createAnnotationHistory()
    history = recordAnnotationHistoryCommit(history, makeShape("a"))
    history = takeUndoEntry(history, [makeShape("a")], "42").history

    const redo = takeRedoEntry(history, [])
    expect(redo.item.id).toBe("a")
    expect(redo.history.redoStack).toEqual([])
    expect(redo.history.undoStack.map((entry) => entry.id)).toEqual(["a"])
    expect(takeRedoEntry(redo.history, [makeShape("a")]).item).toBeNull()
  })
})

describe("laser expiry", () => {
  test("trails expire two and a half seconds after the last point", () => {
    const trail = [{ x: 0.1, y: 0.1, ts: 1000 }]
    expect(isLaserTrailExpired({ trail }, 1000)).toBe(false)
    expect(isLaserTrailExpired({ trail }, 1000 + LASER_TTL_MS)).toBe(false)
    expect(isLaserTrailExpired({ trail }, 1000 + LASER_TTL_MS + 1)).toBe(true)
    expect(isLaserTrailExpired({ trail: [] }, 1000)).toBe(true)
  })

  test("pruning drops only expired trails", () => {
    const lasers = {
      a: { trail: [{ x: 0, y: 0, ts: 1000 }] },
      b: { trail: [{ x: 1, y: 1, ts: 2000 }] },
    }

    expect(Object.keys(pruneAnnotationLasers(lasers, 1000 + LASER_TTL_MS + 1))).toEqual([
      "b",
    ])
  })
})

globalThis.IS_REACT_ACT_ENVIRONMENT = true

const makeParticipant = (accountId) => ({
  identity: `user-${accountId}`,
  metadata: JSON.stringify({ accountId, fullName: `User ${accountId}` }),
})

const createMockRoom = () => {
  const listeners = new Map()
  const published = []
  const room = {
    localParticipant: {
      publishData: vi.fn((payload, options) => {
        let packet = null
        try {
          packet = JSON.parse(new TextDecoder().decode(payload))
        } catch {
          packet = null
        }
        published.push({ packet, options })
        return Promise.resolve()
      }),
    },
    on: vi.fn((event, handler) => {
      const list = listeners.get(event) ?? []
      list.push(handler)
      listeners.set(event, list)
    }),
    off: vi.fn((event, handler) => {
      const list = listeners.get(event) ?? []
      listeners.set(
        event,
        list.filter((entry) => entry !== handler),
      )
    }),
  }

  const emitData = (packet, participant, topic = ANNOTATION_TOPIC) => {
    const payload =
      typeof packet === "string" || packet instanceof Uint8Array
        ? packet
        : encodeAnnotationPacket(packet)
    for (const handler of listeners.get(RoomEvent.DataReceived) ?? []) {
      handler(payload, participant, "reliable", topic)
    }
  }

  return { room, published, emitData }
}

const createHookHarness = () => {
  const container = document.createElement("div")
  document.body.appendChild(container)
  const root = createRoot(container)
  const latestRef = { current: null }
  const Probe = (props) => {
    const hookValue = useScreenAnnotation(props)
    React.useEffect(() => {
      latestRef.current = hookValue
    })
    return null
  }
  const render = async (props) => {
    await act(async () => {
      root.render(React.createElement(Probe, props))
    })
    return latestRef.current
  }
  const hook = () => latestRef.current
  const unmount = async () => {
    await act(async () => {
      root.unmount()
    })
    container.remove()
  }
  return { render, hook, unmount }
}

let activeHarnesses = []

afterEach(async () => {
  for (const harness of activeHarnesses) {
    await harness.unmount()
  }
  activeHarnesses = []
})

const mountHook = async (props) => {
  const harness = createHookHarness()
  activeHarnesses.push(harness)
  await harness.render(props)
  return harness
}

const presenterHookProps = (room, surfaceKey, overrides = {}) => ({
  room,
  surfaceKey,
  screenTrackSid: surfaceKey,
  presentationId: "p1",
  enabled: true,
  isPrimary: true,
  isHost: true,
  isPresenter: true,
  accountId: "1",
  authorName: "Host",
  allowAnnotation: true,
  moderatorAccountIds: [1],
  ...overrides,
})

const drawStroke = async (harness, pt = [0.1, 0.1]) => {
  await act(async () => {
    const hook = harness.hook()
    hook.beginStroke({ tool: "pen", color: "#ef4444", width: 4, pt })
    hook.extendStroke([pt[0] + 0.2, pt[1] + 0.2])
    hook.endStroke()
  })
}

describe("useScreenAnnotation per-page presentation state", () => {
  test("isolates strokes per page and restores them when switching back", async () => {
    const mock = createMockRoom()
    const p1 = buildPresentationSurfaceKey("p1", 1)
    const p2 = buildPresentationSurfaceKey("p1", 2)
    const harness = await mountHook(presenterHookProps(mock.room, p1))

    await drawStroke(harness, [0.1, 0.1])
    expect(harness.hook().items).toHaveLength(1)
    const firstId = harness.hook().items[0].id

    await harness.render(presenterHookProps(mock.room, p2))
    expect(harness.hook().items).toEqual([])
    expect(harness.hook().trackSid).toBe(p2)

    await drawStroke(harness, [0.2, 0.2])
    expect(harness.hook().items).toHaveLength(1)
    const secondId = harness.hook().items[0].id
    expect(secondId).not.toBe(firstId)

    await harness.render(presenterHookProps(mock.room, p1))
    expect(harness.hook().items.map((item) => item.id)).toEqual([firstId])
  })

  test("clears cached pages when the presentation changes or closes", async () => {
    const mock = createMockRoom()
    const p1 = buildPresentationSurfaceKey("p1", 1)
    const p1Page2 = buildPresentationSurfaceKey("p1", 2)
    const p2 = buildPresentationSurfaceKey("p2", 1)
    const harness = await mountHook(presenterHookProps(mock.room, p1))

    await drawStroke(harness, [0.1, 0.1])
    await harness.render(presenterHookProps(mock.room, p1Page2))
    expect(harness.hook().items).toEqual([])

    await harness.render(
      presenterHookProps(mock.room, p2, { presentationId: "p2" }),
    )
    expect(harness.hook().items).toEqual([])

    await harness.render(
      presenterHookProps(mock.room, p1, { presentationId: "p1" }),
    )
    expect(harness.hook().items).toEqual([])

    await drawStroke(harness, [0.3, 0.3])
    expect(harness.hook().items).toHaveLength(1)

    await harness.render(
      presenterHookProps(mock.room, null, {
        presentationId: null,
        screenTrackSid: null,
      }),
    )
    expect(harness.hook().items).toEqual([])
    expect(harness.hook().trackSid).toBeNull()

    await harness.render(
      presenterHookProps(mock.room, p1, { presentationId: "p1" }),
    )
    expect(harness.hook().items).toEqual([])
  })

  test("caches committed sibling-page packets while another page is active", async () => {
    const mock = createMockRoom()
    const p1 = buildPresentationSurfaceKey("p1", 1)
    const p2 = buildPresentationSurfaceKey("p1", 2)
    const harness = await mountHook(presenterHookProps(mock.room, p1))

    await act(async () => {
      mock.emitData(
        buildStrokeEndPacket({ trackSid: p2, item: makeItem("sibling-1", "42") }),
        makeParticipant(42),
      )
    })
    expect(harness.hook().items).toEqual([])

    await harness.render(presenterHookProps(mock.room, p2))
    expect(harness.hook().items.map((item) => item.id)).toEqual(["sibling-1"])
  })

  test("answers presentation-scoped sync requests with active and non-empty sibling pages", async () => {
    const mock = createMockRoom()
    const p1 = buildPresentationSurfaceKey("p1", 1)
    const p2 = buildPresentationSurfaceKey("p1", 2)
    const harness = await mountHook(presenterHookProps(mock.room, p1))

    await drawStroke(harness, [0.1, 0.1])
    const p1StrokeId = harness.hook().items[0].id
    await harness.render(presenterHookProps(mock.room, p2))
    await drawStroke(harness, [0.2, 0.2])
    const p2StrokeId = harness.hook().items[0].id
    await harness.render(presenterHookProps(mock.room, p1))
    expect(harness.hook().items.map((item) => item.id)).toEqual([p1StrokeId])

    mock.published.length = 0
    await act(async () => {
      mock.emitData(
        buildSyncRequestPacket({
          trackSid: p1,
          requesterId: "99",
          scope: "presentation",
        }),
        makeParticipant(99),
      )
    })
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 350))
    })

    const snapshots = mock.published
      .map((entry) => entry.packet)
      .filter((packet) => packet?.t === "sync-snap")
    const activeSnap = snapshots.find((packet) => packet.trackSid === p1)
    const siblingSnap = snapshots.find((packet) => packet.trackSid === p2)
    expect(activeSnap).toBeTruthy()
    expect(activeSnap.itemsChunk.map((item) => item.id)).toEqual([p1StrokeId])
    expect(siblingSnap).toBeTruthy()
    expect(siblingSnap.itemsChunk.map((item) => item.id)).toEqual([p2StrokeId])
  })

  test("rejects external AI agents and ignores non-moderator control packets", async () => {
    const mock = createMockRoom()
    const p1 = buildPresentationSurfaceKey("p1", 1)
    const harness = await mountHook(
      presenterHookProps(mock.room, p1, {
        isHost: false,
        isPresenter: false,
        accountId: "42",
        authorName: "Member",
        moderatorAccountIds: [1],
      }),
    )

    await drawStroke(harness, [0.1, 0.1])
    expect(harness.hook().items).toHaveLength(1)

    const agentParticipant = {
      identity: "ext-agent-assistant",
      metadata: JSON.stringify({ accountId: 77, fullName: "AI" }),
    }
    await act(async () => {
      mock.emitData(
        buildStrokeEndPacket({ trackSid: p1, item: makeItem("agent-stroke", "77") }),
        agentParticipant,
      )
    })
    expect(harness.hook().items).toHaveLength(1)

    await act(async () => {
      mock.emitData(
        buildClearPacket({ trackSid: p1, scope: "all", authorId: "99" }),
        makeParticipant(99),
      )
    })
    expect(harness.hook().items).toHaveLength(1)

    await act(async () => {
      mock.emitData(
        buildPresenterLockPacket({ trackSid: p1, locked: true }),
        makeParticipant(99),
      )
    })
    expect(harness.hook().presenterLocked).toBe(false)
  })
})

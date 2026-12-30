// @vitest-environment happy-dom
import React, { act } from "react"
import { createRoot } from "react-dom/client"
import { RoomEvent } from "livekit-client"
import { describe, expect, test, vi } from "vitest"

import {
  ANNOTATION_POINT_BATCH_MS,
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
  resolveSyncSnapshotTargets,
  shouldFlushPointBatch,
  takeRedoEntry,
  takeUndoEntry,
  useScreenAnnotation,
} from "./useScreenAnnotation.js"
import {
  ANNOTATION_TOPIC,
  MAX_ANNOTATION_ITEMS,
  MAX_LIVE_STROKES,
  MAX_STROKE_POINTS,
  SYNC_REQUEST_FALLBACK_MS,
  buildClearPacket,
  buildErasePacket,
  buildLaserMovePacket,
  buildPresenterLockPacket,
  buildRedoPacket,
  buildShapeCommitPacket,
  buildStrokeEndPacket,
  buildStrokePointPacket,
  buildStrokeStartPacket,
  buildSyncRequestPacket,
  buildSyncSnapshotChunks,
  buildTextCommitPacket,
  buildUndoPacket,
  createAnnotationSyncBuffers,
  encodeAnnotationPacket,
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

  test("resolveSyncSnapshotTargets scopes snapshot to requester + remote moderators only", () => {
    const remoteParticipants = new Map([
      [
        "user_1",
        { identity: "user_1", metadata: JSON.stringify({ accountId: 1 }) },
      ],
      [
        "user_2",
        { identity: "user_2", metadata: JSON.stringify({ accountId: 2 }) },
      ],
      [
        "user_3",
        { identity: "user_3", metadata: JSON.stringify({ accountId: 3 }) },
      ],
      [
        "user_50",
        { identity: "user_50", metadata: JSON.stringify({ accountId: 50 }) },
      ],
      [
        "ext-agent-1-1-a",
        {
          identity: "ext-agent-1-1-a",
          metadata: JSON.stringify({ accountId: 1, is_external_agent: true }),
        },
      ],
    ])

    const targets = resolveSyncSnapshotTargets(
      { remoteParticipants },
      "user_50",
      [1, 2],
    )

    expect(targets).toEqual(["user_50", "user_1", "user_2"])
    expect(targets).not.toContain("user_3")
    expect(targets).not.toContain("ext-agent-1-1-a")
  })

  test("resolveSyncSnapshotTargets deduplicates when requester is already a moderator", () => {
    const remoteParticipants = new Map([
      [
        "user_1",
        { identity: "user_1", metadata: JSON.stringify({ accountId: 1 }) },
      ],
    ])

    expect(
      resolveSyncSnapshotTargets({ remoteParticipants }, "user_1", [1]),
    ).toEqual(["user_1"])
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

describe("sync-req unicast snapshot scoping (hook integration)", () => {
  function createMockAnnotationRoom(remoteList = []) {
    const listeners = new Map()
    const publishData = vi.fn().mockResolvedValue(undefined)
    const remoteParticipants = new Map(
      remoteList.map((p) => [p.identity, p]),
    )
    return {
      localParticipant: { identity: "user_10", publishData },
      remoteParticipants,
      on(evt, cb) {
        if (!listeners.has(evt)) listeners.set(evt, new Set())
        listeners.get(evt).add(cb)
      },
      off(evt, cb) {
        listeners.get(evt)?.delete(cb)
      },
      emitAnnotation(packet, participant) {
        const encoded = encodeAnnotationPacket(packet)
        for (const cb of listeners.get(RoomEvent.DataReceived) || []) {
          cb(encoded, participant, undefined, ANNOTATION_TOPIC)
        }
      },
    }
  }

  test("presenter coalesces simultaneous sync-req packets and unicasts sync-snap only to requesters + moderators", async () => {
    globalThis.IS_REACT_ACT_ENVIRONMENT = true
    vi.useFakeTimers()
    const container = document.createElement("div")
    document.body.appendChild(container)
    const root = createRoot(container)

    const host = {
      identity: "user_1",
      metadata: JSON.stringify({ accountId: 1 }),
    }
    const learnerA = {
      identity: "user_50",
      metadata: JSON.stringify({ accountId: 50 }),
    }
    const learnerB = {
      identity: "user_51",
      metadata: JSON.stringify({ accountId: 51 }),
    }
    const idleLearner = {
      identity: "user_52",
      metadata: JSON.stringify({ accountId: 52 }),
    }

    const room = createMockAnnotationRoom([
      host,
      learnerA,
      learnerB,
      idleLearner,
    ])

    function Harness() {
      useScreenAnnotation({
        room,
        screenTrackSid: TRACK,
        enabled: true,
        isPrimary: true,
        isPresenter: true,
        accountId: 10,
        authorName: "Presenter",
        moderatorAccountIds: [1, 10],
      })
      return null
    }

    try {
      await act(async () => {
        root.render(React.createElement(Harness))
      })

      // Seed one committed stroke so buildSyncSnapshotChunks emits a snapshot
      await act(async () => {
        room.emitAnnotation(
          buildStrokeEndPacket({ trackSid: TRACK, item: makeItem("s1", "1") }),
          host,
        )
      })
      room.localParticipant.publishData.mockClear()

      await act(async () => {
        room.emitAnnotation(
          buildSyncRequestPacket({ trackSid: TRACK, requesterId: "50" }),
          learnerA,
        )
        room.emitAnnotation(
          buildSyncRequestPacket({ trackSid: TRACK, requesterId: "51" }),
          learnerB,
        )
      })

      await act(async () => {
        vi.advanceTimersByTime(350)
      })

      expect(room.localParticipant.publishData).toHaveBeenCalledTimes(1)
      const [, opts] = room.localParticipant.publishData.mock.calls[0]
      expect(opts.topic).toBe(ANNOTATION_TOPIC)
      expect(opts.reliable).toBe(true)
      expect(opts.destinationIdentities).toEqual([
        "user_50",
        "user_1",
        "user_51",
      ])
      expect(opts.destinationIdentities).not.toContain("user_52")
    } finally {
      await act(async () => root.unmount())
      container.remove()
      vi.useRealTimers()
    }
  })

  test("host fallback sends unicast sync-snap when presenter stays silent, and cancels when presenter answers first", async () => {
    globalThis.IS_REACT_ACT_ENVIRONMENT = true
    vi.useFakeTimers()
    const container = document.createElement("div")
    document.body.appendChild(container)
    const root = createRoot(container)

    const presenter = {
      identity: "user_10",
      metadata: JSON.stringify({ accountId: 10 }),
    }
    const learner = {
      identity: "user_50",
      metadata: JSON.stringify({ accountId: 50 }),
    }
    const idleLearner = {
      identity: "user_52",
      metadata: JSON.stringify({ accountId: 52 }),
    }

    const room = createMockAnnotationRoom([presenter, learner, idleLearner])
    room.localParticipant.identity = "user_1"

    function Harness() {
      useScreenAnnotation({
        room,
        screenTrackSid: TRACK,
        enabled: true,
        isPrimary: true,
        isHost: true,
        isPresenter: false,
        accountId: 1,
        authorName: "Host",
        moderatorAccountIds: [1, 10],
      })
      return null
    }

    try {
      await act(async () => {
        root.render(React.createElement(Harness))
      })
      // Seed one committed stroke so fallback snapshot is non-empty
      await act(async () => {
        room.emitAnnotation(
          buildStrokeEndPacket({ trackSid: TRACK, item: makeItem("s1", "10") }),
          presenter,
        )
      })
      // Initial mount triggers one late-joiner sync-req from the host tile
      room.localParticipant.publishData.mockClear()

      // Case 1: presenter answers before fallback window -> host stays silent
      await act(async () => {
        room.emitAnnotation(
          buildSyncRequestPacket({ trackSid: TRACK, requesterId: "50" }),
          learner,
        )
      })
      const [presenterSnap] = buildSyncSnapshotChunks({
        trackSid: TRACK,
        items: [makeItem("s1", "10")],
      })
      await act(async () => {
        room.emitAnnotation(presenterSnap, presenter)
        vi.advanceTimersByTime(SYNC_REQUEST_FALLBACK_MS + 400)
      })
      expect(room.localParticipant.publishData).not.toHaveBeenCalled()

      // Case 2: presenter does not answer -> host falls back with unicast targets
      await act(async () => {
        room.emitAnnotation(
          buildSyncRequestPacket({ trackSid: TRACK, requesterId: "50" }),
          learner,
        )
        vi.advanceTimersByTime(SYNC_REQUEST_FALLBACK_MS + 350)
      })

      expect(room.localParticipant.publishData).toHaveBeenCalledTimes(1)
      const [, opts] = room.localParticipant.publishData.mock.calls[0]
      expect(opts.destinationIdentities).toEqual(["user_50", "user_10"])
      expect(opts.destinationIdentities).not.toContain("user_52")
    } finally {
      await act(async () => root.unmount())
      container.remove()
      vi.useRealTimers()
    }
  })
})

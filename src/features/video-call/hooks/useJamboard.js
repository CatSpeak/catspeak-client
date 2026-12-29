import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { RoomEvent } from "livekit-client"
import { toast } from "react-hot-toast"

import {
  CO_HOST_PERMISSIONS,
  hasCoHostPermission,
} from "@/features/co-host/constants"
import { parseMetadata } from "@/features/video-call/hooks/useParticipantList"
import { isExternalAiAgent } from "@/features/video-call/utils/participantIdentity"
import { isOneToOneOrGroup } from "@/features/video-call/utils/roomTypeHelpers"
import {
  clamp01,
  hitTestAnnotations,
} from "@/features/video-call/utils/annotationGeometry"
import {
  ANNOTATION_TEXT_FONT_SIZE,
  normalizeAnnotationText,
  shouldCommitAnnotationText,
} from "@/features/video-call/utils/annotationText"
import { LASER_TTL_MS } from "@/features/video-call/utils/annotationRenderer"
import {
  JAMBOARD_BACKGROUND_SET,
  JAMBOARD_TOPIC,
  MAX_AUTHOR_ID_LENGTH,
  MAX_AUTHOR_NAME_LENGTH,
  MAX_JAMBOARD_PAGES,
  MAX_LASER_TRAIL_POINTS,
  MAX_STICKIES_PER_PAGE,
  SHAPE_TOOLS,
  STICKY_COLORS,
  SYNC_REQUEST_FALLBACK_MS,
  applyJamboardPacketToState,
  applyJamboardSnapshotToState,
  applyPageBackgroundImageToState,
  buildJamboardSnapshotChunks,
  buildPageImageChunks,
  canApplyJamboardClearScope,
  clampStickyPosition,
  createInitialJamboardState,
  createJamboardSnapshotId,
  createJamboardSyncBuffers,
  createPageImageSyncBuffers,
  decodeJamboardPacket,
  encodeJamboardPacket,
  normalizeStickyText,
  prepareJamboardStrokePoints,
  pruneJamboardLasers,
  reassembleJamboardSyncChunk,
  reassemblePageImageChunk,
} from "@/features/video-call/utils/jamboardProtocol"
import { exportJamboardPagePng } from "@/features/video-call/utils/jamboardRenderer"
import {
  captureScreenShareFrame,
  resolveLiveScreenVideoElement,
} from "@/features/video-call/utils/jamboardScreenCapture"

export const JAMBOARD_POINT_BATCH_MS = 33
export const JAMBOARD_ERASER_TOLERANCE = 0.02
export const JAMBOARD_MIN_SHAPE_SIZE = 0.003

const STICKY_WIDTH_RATIO = 0.17
const STICKY_HEIGHT_RATIO = 0.22

const shouldFlush = (lastAt, now, interval = JAMBOARD_POINT_BATCH_MS) =>
  now - lastAt >= interval

const roundPoint = (pt) => {
  const [x, y] = Array.isArray(pt) ? pt : [pt?.x, pt?.y]
  return [
    Number(clamp01(Number.isFinite(x) ? x : 0).toFixed(4)),
    Number(clamp01(Number.isFinite(y) ? y : 0).toFixed(4)),
  ]
}

let localItemSeq = 0
const createLocalId = (prefix) => {
  localItemSeq += 1
  return `${prefix}-${Date.now().toString(36)}-${localItemSeq.toString(36)}-${Math.random()
    .toString(36)
    .slice(2, 6)}`
}

const participantAuthorId = (participant) => {
  if (!participant) return null
  const meta = parseMetadata(participant.metadata)
  if (meta?.accountId != null) {
    return String(meta.accountId).slice(0, MAX_AUTHOR_ID_LENGTH)
  }
  const identity = participant.identity
  return typeof identity === "string" && identity
    ? identity.slice(0, MAX_AUTHOR_ID_LENGTH)
    : null
}

const participantAuthorName = (participant) => {
  if (!participant) return null
  const meta = parseMetadata(participant.metadata)
  const name = meta?.fullName || participant.name
  if (typeof name !== "string") return null
  const trimmed = name.trim()
  return trimmed ? trimmed.slice(0, MAX_AUTHOR_NAME_LENGTH) : null
}

export const computeJamboardPermissions = ({
  isAISession = false,
  isHost = false,
  coHost = null,
  accountId = null,
  roomData = null,
  isBreakoutSession = false,
  allowStudentShare = true,
  allowAnnotation = true,
  boardLocked = false,
  openedById = null,
} = {}) => {
  const isSupported = !isAISession
  const isCoHostModerator = hasCoHostPermission(
    coHost,
    accountId,
    CO_HOST_PERMISSIONS.MANAGE_STUDENT_SHARE,
  )
  const canModerateJamboard = Boolean(
    isSupported && (isHost || isCoHostModerator),
  )
  const isPeerCollaborativeRoom = Boolean(
    isSupported && (isOneToOneOrGroup(roomData?.roomType) || isBreakoutSession),
  )
  const memberEditAllowed = Boolean(
    isSupported && allowAnnotation !== false && !boardLocked,
  )
  const canEditJamboard = Boolean(canModerateJamboard || memberEditAllowed)
  const canStartJamboard = Boolean(
    canModerateJamboard ||
      isPeerCollaborativeRoom ||
      (isSupported && allowStudentShare !== false && allowAnnotation !== false),
  )
  const isOpener =
    openedById != null &&
    accountId != null &&
    String(openedById) === String(accountId)
  const canCloseJamboard = Boolean(
    canModerateJamboard || isPeerCollaborativeRoom || isOpener,
  )
  const canManagePages = Boolean(
    canModerateJamboard || isPeerCollaborativeRoom || (isOpener && memberEditAllowed),
  )
  const canToggleLock = canModerateJamboard

  return {
    isSupported,
    isCoHostModerator,
    canModerateJamboard,
    isPeerCollaborativeRoom,
    memberEditAllowed,
    canEditJamboard,
    canStartJamboard,
    isOpener,
    canCloseJamboard,
    canManagePages,
    canToggleLock,
  }
}

const isLowestIdentityParticipant = (lkRoom) => {
  const localId = lkRoom?.localParticipant?.identity
  if (!localId) return false
  const remoteParticipants = lkRoom?.remoteParticipants
  if (!remoteParticipants) return true
  const remotes =
    typeof remoteParticipants.values === "function"
      ? [...remoteParticipants.values()]
      : Object.values(remoteParticipants)
  const allIds = [
    String(localId),
    ...remotes
      .filter((p) => p?.identity && !isExternalAiAgent(p))
      .map((p) => String(p.identity)),
  ].sort()
  return allIds[0] === String(localId)
}

const isPointInsideSticky = (item, point, tolerance = 0) => {
  if (item?.kind !== "sticky") return false
  return (
    point.x >= item.x - tolerance &&
    point.x <= item.x + STICKY_WIDTH_RATIO + tolerance &&
    point.y >= item.y - tolerance &&
    point.y <= item.y + STICKY_HEIGHT_RATIO + tolerance
  )
}

const getPageHistory = (map, pageId) => {
  if (!map[pageId]) map[pageId] = { undoStack: [], redoStack: [] }
  return map[pageId]
}

const recordHistoryCommit = (map, pageId, item) => {
  if (!pageId || !item?.id) return
  const history = getPageHistory(map, pageId)
  history.undoStack.push({ id: item.id, item })
  history.redoStack = []
}

const omitKey = (record, key) => {
  if (!Object.prototype.hasOwnProperty.call(record, key)) return record
  const next = { ...record }
  delete next[key]
  return next
}

export const useJamboard = ({
  lkRoom = null,
  sessionId = null,
  isConnected = false,
  roomData = null,
  user = null,
  isHost = false,
  coHost = null,
  isAISession = false,
  isBreakoutSession = false,
  allowStudentShare = true,
  allowAnnotation = true,
  moderatorAccountIds = [],
  watchActive = false,
  screenShareTrackRef = null,
  t = {},
} = {}) => {
  const accountId = user?.accountId ?? null
  const authorId = accountId != null ? String(accountId) : "anonymous"
  const authorName = (user?.fullName || user?.username || "Guest")
    .trim()
    .slice(0, MAX_AUTHOR_NAME_LENGTH)

  const scopeKey = `${sessionId ?? ""}::${lkRoom?.name ?? ""}`
  const [prevScopeKey, setPrevScopeKey] = useState(scopeKey)
  const [state, setState] = useState(() => createInitialJamboardState())
  const [viewingPageId, setViewingPageId] = useState("page-1")
  const [isLocallyMinimized, setIsLocallyMinimized] = useState(false)
  const [isSnappingScreen, setIsSnappingScreen] = useState(false)

  // Reset board cleanly when switching sessions or entering/leaving a breakout room.
  if (prevScopeKey !== scopeKey) {
    setPrevScopeKey(scopeKey)
    const initial = createInitialJamboardState()
    setState(initial)
    setViewingPageId(initial.activePageId)
    setIsLocallyMinimized(false)
  }

  // Track active page and open/close transitions so the room stays synced.
  const [trackedActivePageId, setTrackedActivePageId] = useState(
    state.activePageId,
  )
  if (trackedActivePageId !== state.activePageId) {
    setTrackedActivePageId(state.activePageId)
    setViewingPageId(state.activePageId)
  }

  const [trackedIsOpen, setTrackedIsOpen] = useState(state.isOpen)
  if (trackedIsOpen !== state.isOpen) {
    setTrackedIsOpen(state.isOpen)
    if (state.isOpen) {
      setIsLocallyMinimized(false)
    }
  }

  const permissions = useMemo(
    () =>
      computeJamboardPermissions({
        isAISession,
        isHost,
        coHost,
        accountId,
        roomData,
        isBreakoutSession,
        allowStudentShare,
        allowAnnotation,
        boardLocked: state.boardLocked,
        openedById: state.openedById,
      }),
    [
      isAISession,
      isHost,
      coHost,
      accountId,
      roomData,
      isBreakoutSession,
      allowStudentShare,
      allowAnnotation,
      state.boardLocked,
      state.openedById,
    ],
  )

  const stateRef = useRef(state)
  const latestRef = useRef({})
  const historyByPageRef = useRef({})
  const syncBuffersRef = useRef(createJamboardSyncBuffers())
  const imageSyncBuffersRef = useRef(createPageImageSyncBuffers())
  const snappingRef = useRef(false)
  const lastSnapshotAtRef = useRef(0)
  const snapshotTimerRef = useRef(null)
  const fallbackTimerRef = useRef(null)
  const strokeRef = useRef(null)
  const shapeRef = useRef(null)
  const laserRef = useRef({ lastSentAt: 0, pending: null, timer: null, pageId: null })
  const sendSnapshotRef = useRef(() => {})

  useEffect(() => {
    stateRef.current = state
    latestRef.current = {
      lkRoom,
      authorId,
      authorName,
      accountId,
      isHost,
      isAISession,
      allowStudentShare,
      allowAnnotation,
      moderatorAccountIds,
      watchActive,
      screenShareTrackRef,
      t,
      permissions,
      viewingPageId,
    }
  })

  // Cleanup refs when room/session scope changes.
  useEffect(() => {
    historyByPageRef.current = {}
    syncBuffersRef.current = createJamboardSyncBuffers()
    imageSyncBuffersRef.current = createPageImageSyncBuffers()
    snappingRef.current = false
    lastSnapshotAtRef.current = 0
    if (snapshotTimerRef.current) {
      clearTimeout(snapshotTimerRef.current)
      snapshotTimerRef.current = null
    }
    if (fallbackTimerRef.current) {
      clearTimeout(fallbackTimerRef.current)
      fallbackTimerRef.current = null
    }
    if (strokeRef.current?.timer) clearTimeout(strokeRef.current.timer)
    strokeRef.current = null
    shapeRef.current = null
    if (laserRef.current.timer) clearTimeout(laserRef.current.timer)
    laserRef.current = { lastSentAt: 0, pending: null, timer: null, pageId: null }
  }, [scopeKey])

  const publishPacket = useCallback((packet, reliable = true) => {
    const local = latestRef.current.lkRoom?.localParticipant
    if (!local) return false
    try {
      const encoded = encodeJamboardPacket({ ...packet, v: 1 })
      const result = local.publishData(encoded, {
        topic: JAMBOARD_TOPIC,
        reliable,
      })
      if (result && typeof result.catch === "function") result.catch(() => {})
      return true
    } catch {
      return false
    }
  }, [])

  const sendSnapshot = useCallback(() => {
    if (snapshotTimerRef.current) return
    snapshotTimerRef.current = setTimeout(() => {
      snapshotTimerRef.current = null
      const chunks = buildJamboardSnapshotChunks({
        state: stateRef.current,
        snapId: createJamboardSnapshotId(),
      })
      chunks.forEach((chunk) => publishPacket(chunk, true))
      for (const page of stateRef.current.pages ?? []) {
        if (page?.background === "image" && page?.backgroundImage) {
          const imgChunks = buildPageImageChunks({
            pageId: page.id,
            imageId: createLocalId("jb-img"),
            dataUrl: page.backgroundImage,
          })
          imgChunks.forEach((chunk) => publishPacket(chunk, true))
        }
      }
    }, 300)
  }, [publishPacket])

  useEffect(() => {
    sendSnapshotRef.current = sendSnapshot
  }, [sendSnapshot])

  const isSenderModerator = useCallback((senderAuthorId) => {
    if (!senderAuthorId) return false
    const mods = latestRef.current.moderatorAccountIds ?? []
    return mods.some((id) => id != null && String(id) === String(senderAuthorId))
  }, [])

  // LiveKit DataChannel listener for Jamboard packets.
  useEffect(() => {
    if (isAISession || !lkRoom) return undefined

    const handleData = (payload, participant, _kind, topic) => {
      if (topic !== JAMBOARD_TOPIC) return
      if (participant && isExternalAiAgent(participant)) return

      const packet = decodeJamboardPacket(payload)
      if (!packet) return

      const senderAuthorId = participantAuthorId(participant)
      // Fail closed: ignore remote packets without a resolvable participant identity.
      if (senderAuthorId == null) return
      const senderAuthorName = participantAuthorName(participant)
      const senderCanModerate = isSenderModerator(senderAuthorId)
      const current = latestRef.current

      if (packet.t === "sync-req") {
        const hasHistory =
          stateRef.current.isOpen ||
          stateRef.current.pages.length > 1 ||
          stateRef.current.pages.some((p) => (p.items?.length ?? 0) > 0)
        if (!hasHistory) return

        const requestedAt = Date.now()
        const isPrimaryResponder =
          current.permissions.isOpener || current.isHost
        if (isPrimaryResponder) {
          sendSnapshotRef.current()
          return
        }

        const isFallbackResponder =
          current.permissions.canModerateJamboard ||
          (current.permissions.isPeerCollaborativeRoom &&
            stateRef.current.isOpen &&
            isLowestIdentityParticipant(current.lkRoom))
        if (!isFallbackResponder) return

        if (fallbackTimerRef.current) clearTimeout(fallbackTimerRef.current)
        fallbackTimerRef.current = setTimeout(() => {
          fallbackTimerRef.current = null
          if (lastSnapshotAtRef.current >= requestedAt) return
          sendSnapshotRef.current()
        }, SYNC_REQUEST_FALLBACK_MS)
        return
      }

      if (packet.t === "sync-snap") {
        const res = reassembleJamboardSyncChunk(syncBuffersRef.current, packet)
        syncBuffersRef.current = res.buffers
        lastSnapshotAtRef.current = Date.now()
        if (fallbackTimerRef.current) {
          clearTimeout(fallbackTimerRef.current)
          fallbackTimerRef.current = null
        }
        if (res.complete) {
          setState((prev) => applyJamboardSnapshotToState(prev, res))
        }
        return
      }

      if (packet.t === "page-bg-img-chunk") {
        const isOpener =
          stateRef.current.openedById != null &&
          String(stateRef.current.openedById) === String(senderAuthorId)
        const memberEditAllowed =
          current.allowAnnotation !== false && !stateRef.current.boardLocked
        const canSenderManagePages = Boolean(
          senderCanModerate ||
            current.permissions.isPeerCollaborativeRoom ||
            (isOpener && memberEditAllowed),
        )
        if (!canSenderManagePages) return

        const res = reassemblePageImageChunk(imageSyncBuffersRef.current, packet)
        imageSyncBuffersRef.current = res.buffers
        if (res.complete && res.dataUrl) {
          setState((prev) =>
            applyPageBackgroundImageToState(prev, {
              pageId: res.pageId,
              dataUrl: res.dataUrl,
            }),
          )
        }
        return
      }

      setState((prev) =>
        applyJamboardPacketToState(prev, packet, {
          now: Date.now(),
          senderAuthorId,
          senderAuthorName,
          senderCanModerate,
          isPeerCollaborativeRoom: current.permissions.isPeerCollaborativeRoom,
          allowStudentShare: current.allowStudentShare,
          allowAnnotation: current.allowAnnotation,
        }),
      )
    }

    lkRoom.on(RoomEvent.DataReceived, handleData)
    return () => {
      lkRoom.off(RoomEvent.DataReceived, handleData)
      if (fallbackTimerRef.current) {
        clearTimeout(fallbackTimerRef.current)
        fallbackTimerRef.current = null
      }
    }
  }, [lkRoom, isAISession, isSenderModerator])

  // Late joiner: request current board state once connected.
  useEffect(() => {
    if (isAISession || !lkRoom || !isConnected) return
    publishPacket(
      {
        t: "sync-req",
        requesterId: authorId.slice(0, MAX_AUTHOR_ID_LENGTH),
      },
      true,
    )
  }, [isAISession, lkRoom, isConnected, authorId, publishPacket])

  // Expire ephemeral laser trails after TTL.
  useEffect(() => {
    if (Object.keys(state.lasers ?? {}).length === 0) return undefined
    const timer = setTimeout(() => {
      setState((prev) => ({
        ...prev,
        lasers: pruneJamboardLasers(prev.lasers, Date.now(), LASER_TTL_MS),
      }))
    }, LASER_TTL_MS + 50)
    return () => clearTimeout(timer)
  }, [state.lasers])

  const applyLocal = useCallback(
    (packet, { reliable = true } = {}) => {
      const current = latestRef.current
      setState((prev) =>
        applyJamboardPacketToState(prev, { ...packet, v: 1 }, {
          now: Date.now(),
          senderAuthorId: current.authorId,
          senderAuthorName: current.authorName,
          senderCanModerate: current.permissions.canModerateJamboard,
          isPeerCollaborativeRoom: current.permissions.isPeerCollaborativeRoom,
          allowStudentShare: current.allowStudentShare,
          allowAnnotation: current.allowAnnotation,
        }),
      )
      publishPacket(packet, reliable)
    },
    [publishPacket],
  )

  const openJamboard = useCallback(() => {
    const current = latestRef.current
    if (!current.permissions.isSupported) return false
    if (current.watchActive) {
      toast.error(
        current.t?.rooms?.videoCall?.jamboard?.stopWatchTogetherFirst ||
          "Please stop Watch Together before opening the Jamboard.",
      )
      return false
    }
    if (stateRef.current.isOpen) {
      setIsLocallyMinimized(false)
      return true
    }
    if (!current.permissions.canStartJamboard) {
      toast.error(
        current.t?.rooms?.videoCall?.jamboard?.cannotOpen ||
          "You do not have permission to open the Jamboard.",
      )
      return false
    }
    setIsLocallyMinimized(false)
    applyLocal({ t: "board-open" }, { reliable: true })
    return true
  }, [applyLocal])

  const closeJamboard = useCallback(() => {
    const current = latestRef.current
    if (!current.permissions.canCloseJamboard) {
      setIsLocallyMinimized(true)
      return false
    }
    setIsLocallyMinimized(false)
    applyLocal({ t: "board-close" }, { reliable: true })
    return true
  }, [applyLocal])

  const toggleJamboard = useCallback(() => {
    if (stateRef.current.isOpen && !isLocallyMinimized) {
      if (latestRef.current.permissions.canCloseJamboard) {
        return closeJamboard()
      }
      setIsLocallyMinimized(true)
      return true
    }
    return openJamboard()
  }, [isLocallyMinimized, openJamboard, closeJamboard])

  const minimizeJamboard = useCallback(() => {
    setIsLocallyMinimized(true)
  }, [])

  const expandJamboard = useCallback(() => {
    setIsLocallyMinimized(false)
  }, [])

  const setBoardLocked = useCallback(
    (locked) => {
      if (!latestRef.current.permissions.canToggleLock) return false
      applyLocal({ t: "board-lock", locked: Boolean(locked) }, { reliable: true })
      return true
    },
    [applyLocal],
  )

  const resolveCurrentPage = useCallback(() => {
    const pages = stateRef.current.pages
    const viewing = latestRef.current.viewingPageId
    return (
      pages.find((p) => p.id === viewing) ||
      pages.find((p) => p.id === stateRef.current.activePageId) ||
      pages[0]
    )
  }, [])

  const addPage = useCallback((explicitBackground) => {
    if (!latestRef.current.permissions.canManagePages) return false
    if (stateRef.current.pages.length >= MAX_JAMBOARD_PAGES) return false
    const activePage = resolveCurrentPage()
    const background =
      typeof explicitBackground === "string" &&
      JAMBOARD_BACKGROUND_SET.has(explicitBackground)
        ? explicitBackground
        : activePage?.background &&
            activePage.background !== "image" &&
            JAMBOARD_BACKGROUND_SET.has(activePage.background)
          ? activePage.background
          : "blank"
    const pageId = createLocalId("page")
    setViewingPageId(pageId)
    applyLocal({ t: "page-add", pageId, background }, { reliable: true })
    return pageId
  }, [applyLocal, resolveCurrentPage])

  const deletePage = useCallback(
    (pageId) => {
      if (!latestRef.current.permissions.canManagePages) return false
      const targetId = pageId || latestRef.current.viewingPageId
      if (stateRef.current.pages.length <= 1) return false
      applyLocal({ t: "page-delete", pageId: targetId }, { reliable: true })
      return true
    },
    [applyLocal],
  )

  const selectPage = useCallback(
    (pageId) => {
      if (!stateRef.current.pages.some((p) => p.id === pageId)) return false
      setViewingPageId(pageId)
      if (latestRef.current.permissions.canManagePages) {
        applyLocal({ t: "page-select", pageId }, { reliable: true })
      }
      return true
    },
    [applyLocal],
  )

  const syncToLivePage = useCallback(() => {
    setViewingPageId(stateRef.current.activePageId)
  }, [])

  const setPageBackground = useCallback(
    (background, pageId) => {
      if (!latestRef.current.permissions.canManagePages) return false
      if (!JAMBOARD_BACKGROUND_SET.has(background)) return false
      const targetId = pageId || latestRef.current.viewingPageId
      applyLocal(
        { t: "page-bg", pageId: targetId, background },
        { reliable: true },
      )
      return true
    },
    [applyLocal],
  )

  const openJamboardOnLiveScreen = useCallback(() => {
    const wasOpen = stateRef.current.isOpen
    const opened = openJamboard()
    if (!opened) return false

    const current = latestRef.current
    const canSwitchPage = Boolean(
      !wasOpen ||
        current.permissions.canModerateJamboard ||
        current.permissions.isPeerCollaborativeRoom ||
        current.permissions.canManagePages,
    )
    if (!canSwitchPage) return true

    const page = resolveCurrentPage()
    if (
      page &&
      page.background === "blank" &&
      !page.backgroundImage &&
      (page.items?.length ?? 0) === 0
    ) {
      applyLocal(
        { t: "page-bg", pageId: page.id, background: "screen" },
        { reliable: true },
      )
      return true
    }

    const existingScreenPage = stateRef.current.pages.find(
      (p) => p.background === "screen",
    )
    if (existingScreenPage) {
      setViewingPageId(existingScreenPage.id)
      applyLocal(
        { t: "page-select", pageId: existingScreenPage.id },
        { reliable: true },
      )
      return true
    }

    if (stateRef.current.pages.length < MAX_JAMBOARD_PAGES) {
      const pageId = createLocalId("page")
      setViewingPageId(pageId)
      applyLocal(
        { t: "page-add", pageId, background: "screen" },
        { reliable: true },
      )
      return true
    }

    if (page) {
      applyLocal(
        { t: "page-bg", pageId: page.id, background: "screen" },
        { reliable: true },
      )
    }
    return true
  }, [applyLocal, openJamboard, resolveCurrentPage])

  const snapScreenShareToJamboard = useCallback(
    async (videoElement = null) => {
      if (snappingRef.current) return null
      const current = latestRef.current
      const copy = current.t?.rooms?.videoCall?.jamboard ?? {}

      if (!current.permissions.isSupported) return null
      if (current.watchActive) {
        toast.error(
          copy.stopWatchTogetherFirst ||
            "Please stop Watch Together before opening the Jamboard.",
        )
        return null
      }
      if (!stateRef.current.isOpen && !current.permissions.canStartJamboard) {
        toast.error(
          copy.cannotOpen || "You do not have permission to open the Jamboard.",
        )
        return null
      }
      if (
        stateRef.current.isOpen &&
        !current.permissions.canManagePages
      ) {
        toast.error(
          copy.cannotOpen || "You do not have permission to edit pages.",
        )
        return null
      }

      snappingRef.current = true
      setIsSnappingScreen(true)
      try {
        const dataUrl = await captureScreenShareFrame({
          videoElement,
          trackRef: current.screenShareTrackRef,
        })
        if (!dataUrl) {
          toast.error(
            copy.snapUnavailable ||
              "Could not capture the shared screen right now.",
          )
          return null
        }

        if (!stateRef.current.isOpen) {
          setIsLocallyMinimized(false)
          applyLocal({ t: "board-open" }, { reliable: true })
        } else {
          setIsLocallyMinimized(false)
        }

        const pages = stateRef.current.pages
        let pageId = null
        if (
          pages.length === 1 &&
          pages[0].background === "blank" &&
          !pages[0].backgroundImage &&
          (pages[0].items?.length ?? 0) === 0
        ) {
          pageId = pages[0].id
          setViewingPageId(pageId)
          applyLocal(
            { t: "page-bg", pageId, background: "image" },
            { reliable: true },
          )
        } else if (pages.length >= MAX_JAMBOARD_PAGES) {
          toast.error(
            copy.pageLimitReached ||
              "Maximum number of Jamboard pages reached.",
          )
          return null
        } else {
          pageId = createLocalId("page")
          setViewingPageId(pageId)
          applyLocal(
            { t: "page-add", pageId, background: "image" },
            { reliable: true },
          )
        }

        setState((prev) =>
          applyPageBackgroundImageToState(prev, { pageId, dataUrl }),
        )
        const imageChunks = buildPageImageChunks({
          pageId,
          imageId: createLocalId("jb-img"),
          dataUrl,
        })
        imageChunks.forEach((chunk) => publishPacket(chunk, true))
        toast.success(
          copy.snapSuccess || "Captured screen share to Jamboard!",
        )
        return pageId
      } finally {
        snappingRef.current = false
        setIsSnappingScreen(false)
      }
    },
    [applyLocal, publishPacket],
  )

  const flushStrokePoints = useCallback(
    (stroke) => {
      if (!stroke || stroke.pending.length === 0) return
      if (!latestRef.current.permissions.canEditJamboard) {
        stroke.pending = []
        return
      }
      const pts = stroke.pending
      stroke.pending = []
      stroke.lastFlushAt = Date.now()
      publishPacket(
        { t: "stroke-point", pageId: stroke.pageId, id: stroke.id, pts },
        false,
      )
    },
    [publishPacket],
  )

  const beginStroke = useCallback(
    ({ tool = "pen", color = "#1e293b", width = 4, pt } = {}) => {
      const current = latestRef.current
      if (!current.permissions.canEditJamboard || !pt) return null
      if (tool !== "pen" && tool !== "highlighter") return null

      if (strokeRef.current?.timer) clearTimeout(strokeRef.current.timer)
      const page = resolveCurrentPage()
      if (!page) return null
      const point = roundPoint(pt)
      const id = createLocalId("jb-stroke")

      strokeRef.current = {
        id,
        pageId: page.id,
        tool,
        color,
        width,
        authorId: current.authorId,
        authorName: current.authorName,
        pts: [point],
        pending: [],
        lastFlushAt: 0,
        timer: null,
      }

      applyLocal(
        {
          t: "stroke-start",
          pageId: page.id,
          id,
          tool,
          color,
          width,
          authorId: current.authorId,
          authorName: current.authorName,
          pt: point,
        },
        { reliable: false },
      )
      return id
    },
    [applyLocal, resolveCurrentPage],
  )

  const extendStroke = useCallback(
    (pt) => {
      const stroke = strokeRef.current
      if (!stroke || !pt) return
      if (!latestRef.current.permissions.canEditJamboard) {
        if (stroke.timer) clearTimeout(stroke.timer)
        strokeRef.current = null
        setState((prev) => ({
          ...prev,
          liveStrokes: omitKey(prev.liveStrokes, stroke.id),
        }))
        return
      }
      const point = roundPoint(pt)
      stroke.pts.push(point)

      setState((prev) => {
        const live = prev.liveStrokes[stroke.id]
        if (!live) return prev
        return {
          ...prev,
          liveStrokes: {
            ...prev.liveStrokes,
            [stroke.id]: { ...live, pts: [...live.pts, point] },
          },
        }
      })

      stroke.pending.push(point)
      const now = Date.now()
      if (shouldFlush(stroke.lastFlushAt, now)) {
        flushStrokePoints(stroke)
      } else if (!stroke.timer) {
        const delay = Math.max(0, JAMBOARD_POINT_BATCH_MS - (now - stroke.lastFlushAt))
        stroke.timer = setTimeout(() => {
          stroke.timer = null
          flushStrokePoints(stroke)
        }, delay)
      }
    },
    [flushStrokePoints],
  )

  const endStroke = useCallback(() => {
    const stroke = strokeRef.current
    if (!stroke) return null
    if (stroke.timer) clearTimeout(stroke.timer)
    stroke.timer = null
    strokeRef.current = null

    if (!latestRef.current.permissions.canEditJamboard) {
      setState((prev) => ({
        ...prev,
        liveStrokes: omitKey(prev.liveStrokes, stroke.id),
      }))
      return null
    }

    if (stroke.pending.length > 0) flushStrokePoints(stroke)
    const pts = prepareJamboardStrokePoints(stroke.pts)
    if (pts.length === 0) {
      setState((prev) => ({
        ...prev,
        liveStrokes: omitKey(prev.liveStrokes, stroke.id),
      }))
      return null
    }

    const item = {
      id: stroke.id,
      kind: "stroke",
      tool: stroke.tool,
      color: stroke.color,
      width: stroke.width,
      authorId: stroke.authorId,
      authorName: stroke.authorName,
      pts,
    }
    recordHistoryCommit(historyByPageRef.current, stroke.pageId, item)
    applyLocal({ t: "stroke-end", pageId: stroke.pageId, item }, { reliable: true })
    return item
  }, [applyLocal, flushStrokePoints])

  const beginShape = useCallback(
    ({ tool = "line", color = "#1e293b", width = 4, pt } = {}) => {
      const current = latestRef.current
      if (!current.permissions.canEditJamboard || !pt || !SHAPE_TOOLS.has(tool)) {
        return null
      }
      const page = resolveCurrentPage()
      if (!page) return null
      const point = roundPoint(pt)
      const draft = {
        id: createLocalId("jb-shape"),
        pageId: page.id,
        kind: "shape",
        tool,
        color,
        width,
        authorId: current.authorId,
        authorName: current.authorName,
        x1: point[0],
        y1: point[1],
        x2: point[0],
        y2: point[1],
      }
      shapeRef.current = draft
      setState((prev) => ({ ...prev, draftShape: draft }))
      return draft.id
    },
    [resolveCurrentPage],
  )

  const extendShape = useCallback((pt) => {
    const shape = shapeRef.current
    if (!shape || !pt) return
    if (!latestRef.current.permissions.canEditJamboard) {
      shapeRef.current = null
      setState((prev) => ({ ...prev, draftShape: null }))
      return
    }
    const point = roundPoint(pt)
    shape.x2 = point[0]
    shape.y2 = point[1]
    setState((prev) => ({ ...prev, draftShape: { ...shape } }))
  }, [])

  const endShape = useCallback(() => {
    const shape = shapeRef.current
    if (!shape) return null
    shapeRef.current = null
    setState((prev) => ({ ...prev, draftShape: null }))

    if (!latestRef.current.permissions.canEditJamboard) return null
    const size = Math.max(
      Math.abs(shape.x2 - shape.x1),
      Math.abs(shape.y2 - shape.y1),
    )
    if (size < JAMBOARD_MIN_SHAPE_SIZE) return null

    const { pageId, ...item } = shape
    recordHistoryCommit(historyByPageRef.current, pageId, item)
    applyLocal({ t: "shape-commit", pageId, item }, { reliable: true })
    return item
  }, [applyLocal])

  const commitText = useCallback(
    ({
      x,
      y,
      text,
      color = "#1e293b",
      fontSize = ANNOTATION_TEXT_FONT_SIZE,
    } = {}) => {
      const current = latestRef.current
      if (!current.permissions.canEditJamboard) return null
      const normalized = normalizeAnnotationText(text)
      if (!shouldCommitAnnotationText(normalized)) return null
      const page = resolveCurrentPage()
      if (!page) return null

      const point = roundPoint([x, y])
      const item = {
        id: createLocalId("jb-text"),
        kind: "text",
        color,
        fontSize,
        authorId: current.authorId,
        authorName: current.authorName,
        x: point[0],
        y: point[1],
        text: normalized,
      }
      recordHistoryCommit(historyByPageRef.current, page.id, item)
      applyLocal({ t: "text-commit", pageId: page.id, item }, { reliable: true })
      return item
    },
    [applyLocal, resolveCurrentPage],
  )

  const upsertSticky = useCallback(
    ({ id, text, stickyColor = STICKY_COLORS[0], x, y } = {}) => {
      const current = latestRef.current
      if (!current.permissions.canEditJamboard) return null
      const normalized = normalizeStickyText(text)
      if (!normalized) return null
      const page = resolveCurrentPage()
      if (!page) return null

      const existing = id
        ? page.items.find((i) => i?.id === id && i?.kind === "sticky")
        : null

      if (!existing) {
        const count = page.items.filter((i) => i?.kind === "sticky").length
        if (count >= MAX_STICKIES_PER_PAGE) {
          toast.error(
            current.t?.rooms?.videoCall?.jamboard?.stickyLimitReached ||
              "Maximum sticky notes reached on this page.",
          )
          return null
        }
      } else if (
        !current.permissions.canModerateJamboard &&
        String(existing.authorId) !== String(current.authorId)
      ) {
        return null
      }

      const defaultPos = existing
        ? { x: existing.x, y: existing.y }
        : clampStickyPosition(
            0.12 + ((page.items.length * 0.04) % 0.45),
            0.14 + ((page.items.length * 0.05) % 0.42),
          )
      const pos =
        x != null && y != null ? clampStickyPosition(x, y) : defaultPos

      const item = {
        id: existing?.id || createLocalId("jb-sticky"),
        kind: "sticky",
        stickyColor: String(stickyColor || STICKY_COLORS[0]).toLowerCase(),
        text: normalized,
        x: pos.x,
        y: pos.y,
        authorId: existing?.authorId || current.authorId,
        authorName: existing?.authorName || current.authorName,
      }
      if (!existing) {
        recordHistoryCommit(historyByPageRef.current, page.id, item)
      }
      applyLocal({ t: "sticky-upsert", pageId: page.id, item }, { reliable: true })
      return item
    },
    [applyLocal, resolveCurrentPage],
  )

  const moveSticky = useCallback(
    (id, x, y) => {
      const current = latestRef.current
      if (!current.permissions.canEditJamboard || !id) return false
      const page = resolveCurrentPage()
      if (!page) return false
      const existing = page.items.find((i) => i?.id === id && i?.kind === "sticky")
      if (!existing) return false
      if (
        !current.permissions.canModerateJamboard &&
        String(existing.authorId) !== String(current.authorId)
      ) {
        return false
      }
      const pos = clampStickyPosition(x, y)
      applyLocal(
        { t: "sticky-move", pageId: page.id, id, x: pos.x, y: pos.y },
        { reliable: true },
      )
      return true
    },
    [applyLocal, resolveCurrentPage],
  )

  const deleteSticky = useCallback(
    (id) => {
      const current = latestRef.current
      if (!current.permissions.canEditJamboard || !id) return false
      const page = resolveCurrentPage()
      if (!page) return false
      const existing = page.items.find((i) => i?.id === id && i?.kind === "sticky")
      if (!existing) return false
      if (
        !current.permissions.canModerateJamboard &&
        String(existing.authorId) !== String(current.authorId)
      ) {
        return false
      }
      applyLocal({ t: "sticky-delete", pageId: page.id, id }, { reliable: true })
      return true
    },
    [applyLocal, resolveCurrentPage],
  )

  const flushLaser = useCallback(
    (laser) => {
      if (!laser?.pending) return
      if (!latestRef.current.permissions.canEditJamboard) {
        laser.pending = null
        return
      }
      const point = laser.pending
      laser.pending = null
      laser.lastSentAt = Date.now()
      publishPacket(
        {
          t: "laser-move",
          pageId: laser.pageId,
          authorName: laser.authorName,
          color: laser.color,
          x: point[0],
          y: point[1],
          ts: laser.lastSentAt,
        },
        false,
      )
    },
    [publishPacket],
  )

  const sendLaserMove = useCallback(
    (pt, color = "#ef4444") => {
      const current = latestRef.current
      if (!current.permissions.canEditJamboard || !pt) return
      const page = resolveCurrentPage()
      if (!page) return
      const now = Date.now()
      const point = roundPoint(pt)
      const key = current.authorId

      setState((prev) => {
        const prevLaser = prev.lasers?.[key]
        const baseTrail =
          prevLaser?.pageId === page.id ? prevLaser.trail ?? [] : []
        return {
          ...prev,
          lasers: {
            ...pruneJamboardLasers(prev.lasers, now, LASER_TTL_MS),
            [key]: {
              pageId: page.id,
              authorName: current.authorName,
              color,
              trail: [...baseTrail, { x: point[0], y: point[1], ts: now }].slice(
                -MAX_LASER_TRAIL_POINTS,
              ),
            },
          },
        }
      })

      const laser = laserRef.current
      laser.pageId = page.id
      laser.authorName = current.authorName
      laser.color = color
      if (shouldFlush(laser.lastSentAt, now)) {
        laser.lastSentAt = now
        publishPacket(
          {
            t: "laser-move",
            pageId: page.id,
            authorName: current.authorName,
            color,
            x: point[0],
            y: point[1],
            ts: now,
          },
          false,
        )
      } else {
        laser.pending = point
        if (!laser.timer) {
          const delay = Math.max(0, JAMBOARD_POINT_BATCH_MS - (now - laser.lastSentAt))
          laser.timer = setTimeout(() => {
            laser.timer = null
            flushLaser(laser)
          }, delay)
        }
      }
    },
    [flushLaser, publishPacket, resolveCurrentPage],
  )

  const eraseAt = useCallback(
    (pt) => {
      const current = latestRef.current
      if (!current.permissions.canEditJamboard || !pt) return []
      const page = resolveCurrentPage()
      if (!page) return []
      const [x, y] = Array.isArray(pt) ? pt : [pt.x, pt.y]
      if (!Number.isFinite(x) || !Number.isFinite(y)) return []
      const target = { x: clamp01(x), y: clamp01(y) }

      const strokeCandidates = [
        ...page.items.filter((i) => i?.kind !== "sticky"),
        ...Object.values(stateRef.current.liveStrokes).filter(
          (s) => s?.pageId === page.id,
        ),
      ]
      const touched = hitTestAnnotations(strokeCandidates, target, {
        tolerance: JAMBOARD_ERASER_TOLERANCE,
      })
      const stickyTouched = page.items.filter((i) =>
        isPointInsideSticky(i, target, JAMBOARD_ERASER_TOLERANCE * 0.5),
      )
      const ids = [
        ...new Set(
          [...touched, ...stickyTouched]
            .filter(
              (item) =>
                current.permissions.canModerateJamboard ||
                String(item.authorId) === String(current.authorId),
            )
            .map((item) => item.id),
        ),
      ]
      if (ids.length === 0) return []
      applyLocal({ t: "erase", pageId: page.id, ids }, { reliable: true })
      return ids
    },
    [applyLocal, resolveCurrentPage],
  )

  const undo = useCallback(() => {
    const current = latestRef.current
    if (!current.permissions.canEditJamboard) return false
    const page = resolveCurrentPage()
    if (!page) return false
    const history = getPageHistory(historyByPageRef.current, page.id)

    while (history.undoStack.length > 0) {
      const entry = history.undoStack.pop()
      const existing = page.items.find((i) => i?.id === entry.id)
      if (existing && String(existing.authorId) === String(current.authorId)) {
        history.redoStack.push(existing)
        applyLocal({ t: "undo", pageId: page.id, id: existing.id }, { reliable: true })
        return true
      }
    }
    return false
  }, [applyLocal, resolveCurrentPage])

  const redo = useCallback(() => {
    const current = latestRef.current
    if (!current.permissions.canEditJamboard) return false
    const page = resolveCurrentPage()
    if (!page) return false
    const history = getPageHistory(historyByPageRef.current, page.id)
    const item = history.redoStack.pop()
    if (!item || page.items.some((i) => i?.id === item.id)) return false
    history.undoStack.push({ id: item.id, item })
    applyLocal({ t: "redo", pageId: page.id, item }, { reliable: true })
    return true
  }, [applyLocal, resolveCurrentPage])

  const clearScope = useCallback(
    (scope) => {
      const current = latestRef.current
      if (!current.permissions.canEditJamboard) return false
      if (
        !canApplyJamboardClearScope({
          scope,
          canModerate: current.permissions.canModerateJamboard,
          isPeerCollaborativeRoom: current.permissions.isPeerCollaborativeRoom,
        })
      ) {
        return false
      }
      const page = resolveCurrentPage()
      if (!page) return false
      applyLocal(
        { t: "clear", pageId: page.id, scope, authorId: current.authorId },
        { reliable: true },
      )
      return true
    },
    [applyLocal, resolveCurrentPage],
  )

  const exportCurrentPage = useCallback(() => {
    const page = resolveCurrentPage()
    if (!page) return false
    const index = stateRef.current.pages.findIndex((p) => p.id === page.id)
    const sourceVideo =
      page.background === "screen"
        ? resolveLiveScreenVideoElement({
            trackRef: latestRef.current.screenShareTrackRef,
          })
        : null
    return exportJamboardPagePng({ page, pageNumber: index + 1, sourceVideo })
  }, [resolveCurrentPage])

  const currentPageIndex = Math.max(
    0,
    state.pages.findIndex((p) => p.id === viewingPageId),
  )
  const currentPage = state.pages[currentPageIndex] || state.pages[0]
  const currentPageLiveStrokes = useMemo(
    () =>
      Object.values(state.liveStrokes ?? {}).filter(
        (stroke) => stroke?.pageId === currentPage?.id,
      ),
    [state.liveStrokes, currentPage?.id],
  )
  const currentPageLasers = useMemo(
    () =>
      Object.values(state.lasers ?? {}).filter(
        (laser) => laser?.pageId === currentPage?.id,
      ),
    [state.lasers, currentPage?.id],
  )
  const currentDraftShape =
    state.draftShape?.pageId === currentPage?.id ? state.draftShape : null

  return {
    isOpen: state.isOpen,
    isLocallyMinimized,
    isSnappingScreen,
    boardLocked: state.boardLocked,
    openedById: state.openedById,
    openedByName: state.openedByName,
    activePageId: state.activePageId,
    viewingPageId: currentPage?.id ?? state.activePageId,
    currentPageIndex,
    currentPage,
    pages: state.pages,
    isFollowingLivePage: (currentPage?.id ?? state.activePageId) === state.activePageId,
    liveStrokes: currentPageLiveStrokes,
    draftShape: currentDraftShape,
    lasers: currentPageLasers,
    authorId,
    authorName,
    ...permissions,
    openJamboard,
    openJamboardOnLiveScreen,
    snapScreenShareToJamboard,
    closeJamboard,
    toggleJamboard,
    minimizeJamboard,
    expandJamboard,
    setBoardLocked,
    addPage,
    deletePage,
    selectPage,
    syncToLivePage,
    setPageBackground,
    beginStroke,
    extendStroke,
    endStroke,
    beginShape,
    extendShape,
    endShape,
    commitText,
    upsertSticky,
    moveSticky,
    deleteSticky,
    sendLaserMove,
    eraseAt,
    undo,
    redo,
    clearScope,
    exportCurrentPage,
  }
}

export default useJamboard

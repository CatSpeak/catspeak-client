import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { RoomEvent } from "livekit-client"
import { toast } from "react-hot-toast"
import {
  PRESENTATION_ALLOWED_EXTENSIONS,
  PRESENTATION_DECK_STATUS,
  PRESENTATION_MAX_FILE_BYTES,
  PRESENTATION_SOURCE_TYPE,
  extractPresentationErrorCode,
  fetchPresentationPageBlobUrl,
  useChangePresentationPageMutation,
  useClosePresentationMutation,
  useEnsureClassMaterialDeckMutation,
  useEnsurePersonalMaterialDeckMutation,
  useLazyGetPresentationStateQuery,
  useStartPresentationMutation,
  useTakeoverPresentationMutation,
  useUploadRoomPresentationMutation,
} from "@/store/api/presentationApi"
import {
  PRESENTATION_SYNC_TOPIC,
  buildPresentationSyncPacket,
  decodePresentationSyncPacket,
  encodePresentationSyncPacket,
} from "@/features/video-call/utils/presentationSyncProtocol"
import { CO_HOST_PERMISSIONS, hasCoHostPermission, isCoHostUser } from "@/features/co-host/constants"
import { isSpeakingTimeBalanceSupported } from "@/features/video-call/utils/roomTypeHelpers"

export const MAX_CACHED_PAGE_BLOBS = 12
export const PREFETCH_DEFAULT = 2
export const PREFETCH_CONSTRAINED = 1
const AI_PARTICIPANT_PREFIX = "ai-"
const AI_PARTICIPANT_KIND = 4

const isAiParticipant = (p) =>
  Boolean(p && (String(p.identity || "").startsWith(AI_PARTICIPANT_PREFIX) || p.kind === AI_PARTICIPANT_KIND))

const hasTeacherRole = (user) => {
  if (!user) return false
  if (user.isTeacher === true || user.isTeacherAccount === true) return true
  if (String(user.accountType ?? "").toLowerCase() === "teacher") return true
  const single = String(user.role ?? user.roleName ?? user.userType ?? "").toLowerCase()
  if (single === "teacher" || single === "instructor") return true
  return Array.isArray(user.roles) && user.roles.some((r) => ["teacher", "instructor"].includes(String(r || "").toLowerCase()))
}

const hasExplicitRole = (user) =>
  Boolean(
    user?.isTeacher != null ||
      user?.isTeacherAccount != null ||
      user?.accountType != null ||
      user?.role != null ||
      user?.roleName != null ||
      user?.userType != null ||
      Array.isArray(user?.roles),
  )

const hasAllowedExtension = (name) =>
  PRESENTATION_ALLOWED_EXTENSIONS.some((ext) => String(name || "").toLowerCase().endsWith(ext))

const safeRevokeUrl = (url) => {
  if (!url) return
  try { URL.revokeObjectURL(url) } catch { /* ignore already-revoked URL */ }
}

const normalizePresentationState = (raw) => {
  const payload = raw?.data ?? raw
  if (
    !payload ||
    typeof payload !== "object" ||
    payload.active === false ||
    payload.isActive === false ||
    !payload.presentationId
  ) return null
  const pageCount = Number.isInteger(payload.pageCount) && payload.pageCount > 0 ? payload.pageCount : 1
  const currentPage = Number.isInteger(payload.currentPage) && payload.currentPage > 0 ? Math.min(payload.currentPage, pageCount) : 1
  return {
    ...payload,
    isActive: true,
    presentationId: String(payload.presentationId),
    deckId: payload.deckId ?? payload.presentationDeckId ?? null,
    sourceType: payload.sourceType ?? null,
    sourceId: payload.sourceId ?? null,
    title: payload.title ?? payload.fileName ?? "",
    currentPage,
    pageCount,
    presenterAccountId: payload.presenterAccountId ?? payload.presenterId ?? null,
    presenterDisplayName: payload.presenterDisplayName ?? payload.presenterName ?? "",
    updatedAt: payload.updatedAt ?? 0,
    pages: Array.isArray(payload.pages) ? payload.pages : null,
  }
}

const isConflictError = (err) => {
  if (!err || typeof err !== "object") return false
  if (err.status === 409 || err.originalStatus === 409) return true
  const code = String(extractPresentationErrorCode(err) || "").toLowerCase()
  return code.includes("conflict") || code.includes("already_active")
}

export const usePresentation = ({
  sessionId, roomData, lkRoom, user, token, isHost = false, coHost = null, allowStudentShare = true,
  isLowPower = false, isDataSaver = false, hasActiveScreenShare = false, onStopScreenShare = null,
  hasActiveWatchTogether = false, onStopWatchTogether = null, t,
} = {}) => {
  const [activeState, setActiveState] = useState(null)
  const [showPicker, setShowPicker] = useState(false)
  const [takeoverRequest, setTakeoverRequest] = useState(null)
  const [uploadError, setUploadError] = useState(null)
  const [isPreparing, setIsPreparing] = useState(false)
  const [isTakeoverBusy, setIsTakeoverBusy] = useState(false)
  const [activePageUrl, setActivePageUrl] = useState(null)
  const [activePageLoading, setActivePageLoading] = useState(false)
  const [activePageError, setActivePageError] = useState(null)
  const [retryNonce, setRetryNonce] = useState(0)

  const activeStateRef = useRef(activeState)
  const blobCacheRef = useRef(new Map())
  const activeCacheKeyRef = useRef(null)
  const activeFetchAbortRef = useRef(null)
  const inFlightPrefetchRef = useRef(new Set())
  useEffect(() => { activeStateRef.current = activeState }, [activeState])

  const [triggerGetState] = useLazyGetPresentationStateQuery()
  const [uploadRoomPresentation, { isLoading: isUploading }] = useUploadRoomPresentationMutation()
  const [startPresentation, { isLoading: isStarting }] = useStartPresentationMutation()
  const [takeoverPresentation, { isLoading: isTakingOver }] = useTakeoverPresentationMutation()
  const [changePresentationPage, { isLoading: isChangingPage }] = useChangePresentationPageMutation()
  const [closePresentationMutation, { isLoading: isClosing }] = useClosePresentationMutation()
  const [ensureClassMaterialDeck] = useEnsureClassMaterialDeckMutation()
  const [ensurePersonalMaterialDeck] = useEnsurePersonalMaterialDeckMutation()

  const isClassRoom =
    isSpeakingTimeBalanceSupported(roomData) ||
    roomData?.roomType === 3 ||
    String(roomData?.roomType ?? "").toLowerCase() === "class"
  const rawClassId =
    roomData?.classId ??
    roomData?.class?.id ??
    (typeof roomData?.id === "string" && roomData.id.startsWith("class-")
      ? roomData.id.slice("class-".length)
      : null)
  const classId = rawClassId != null && String(rawClassId).trim() !== "" ? rawClassId : null
  const accountId = user?.accountId ?? user?.id ?? null
  const isTeacher = hasTeacherRole(user) || (!hasExplicitRole(user) && Boolean(isClassRoom && isHost))
  const isCoHost = Boolean(
    coHost?.coHostAccountId != null
      ? isCoHostUser(coHost, accountId) && coHost?.isActive !== false
      : coHost?.isActive,
  )
  const coHostPermissions = Array.isArray(coHost?.permissions) ? coHost.permissions : []
  const coHostCanShare = Boolean(
    isCoHost &&
      (coHostPermissions.includes(CO_HOST_PERMISSIONS.SHARE_SCREEN) ||
        coHostPermissions.includes(CO_HOST_PERMISSIONS.MANAGE_STUDENT_SHARE)),
  )
  const coHostCanManageShare = hasCoHostPermission(coHost, accountId, CO_HOST_PERMISSIONS.MANAGE_STUDENT_SHARE)
  const canStartPresentation = Boolean(isHost || isTeacher || coHostCanShare || (!isCoHost && allowStudentShare))
  const isPresentationActive = Boolean(activeState?.isActive && activeState?.presentationId)
  const isPresentationPresenter = Boolean(
    isPresentationActive && accountId != null && activeState?.presenterAccountId != null &&
      String(activeState.presenterAccountId) === String(accountId),
  )
  const canControlPresentation = Boolean(isPresentationActive && (isHost || isPresentationPresenter || coHostCanManageShare))
  const isActionBusy = Boolean(isUploading || isPreparing || isStarting || isTakingOver || isTakeoverBusy || isChangingPage || isClosing)
  const copy = t?.rooms?.videoCall?.presentation ?? {}

  const revokeAllCachedBlobs = useCallback(() => {
    for (const url of blobCacheRef.current.values()) safeRevokeUrl(url)
    blobCacheRef.current.clear()
    inFlightPrefetchRef.current.clear()
    activeCacheKeyRef.current = null
  }, [])

  const putCachedBlob = useCallback((cacheKey, url) => {
    const cache = blobCacheRef.current
    if (cache.has(cacheKey)) {
      const existing = cache.get(cacheKey)
      if (existing && existing !== url) safeRevokeUrl(existing)
      cache.delete(cacheKey)
    }
    cache.set(cacheKey, url)
    while (cache.size > MAX_CACHED_PAGE_BLOBS) {
      const oldestKey = cache.keys().next().value
      if (!oldestKey || oldestKey === activeCacheKeyRef.current) break
      const evictedUrl = cache.get(oldestKey)
      cache.delete(oldestKey)
      safeRevokeUrl(evictedUrl)
    }
  }, [])

  const publishSyncPacket = useCallback((type, stateSnapshot) => {
    const numericSessionId = Number(sessionId)
    if (!Number.isInteger(numericSessionId) || numericSessionId <= 0 || !lkRoom?.localParticipant?.publishData) return
    try {
      const packet = buildPresentationSyncPacket({
        type,
        sessionId: numericSessionId,
        presentationId: stateSnapshot?.presentationId ?? null,
        currentPage: stateSnapshot?.currentPage ?? 0,
        pageCount: stateSnapshot?.pageCount ?? 0,
        updatedAt: Date.now(),
      })
      const encoded = encodePresentationSyncPacket(packet)
      Promise.resolve(lkRoom.localParticipant.publishData(encoded, { reliable: true, topic: PRESENTATION_SYNC_TOPIC })).catch(() => {})
    } catch { /* best-effort DataChannel hint */ }
  }, [lkRoom, sessionId])

  const hydratePresentationState = useCallback(async () => {
    if (!sessionId) { setActiveState(null); return null }
    try {
      const normalized = normalizePresentationState(await triggerGetState({ sessionId }).unwrap())
      setActiveState(normalized)
      return normalized
    } catch { return null }
  }, [sessionId, triggerGetState])

  useEffect(() => {
    activeFetchAbortRef.current?.abort()
    revokeAllCachedBlobs()
    if (!sessionId) return undefined
    let cancelled = false
    triggerGetState({ sessionId }).unwrap().then((res) => {
      if (!cancelled) setActiveState(normalizePresentationState(res))
    }).catch(() => {})
    return () => { cancelled = true }
  }, [revokeAllCachedBlobs, sessionId, triggerGetState])

  useEffect(() => () => { activeFetchAbortRef.current?.abort(); revokeAllCachedBlobs() }, [revokeAllCachedBlobs])

  const handleSignalRPresentationState = useCallback((eventSessionId, rawState) => {
    if (eventSessionId != null && sessionId != null && String(eventSessionId) !== String(sessionId)) return
    setActiveState(normalizePresentationState(rawState))
  }, [sessionId])

  useEffect(() => {
    if (!lkRoom?.on || !lkRoom?.off) return undefined
    const handleDataReceived = (payload, participant, _kind, topic) => {
      if ((topic && topic !== PRESENTATION_SYNC_TOPIC) || participant?.isLocal || isAiParticipant(participant)) return
      const packet = decodePresentationSyncPacket(payload)
      if (!packet || sessionId == null || String(packet.sessionId) !== String(sessionId)) return
      if (packet.t === "page-change") {
        const current = activeStateRef.current
        if (current && current.presentationId === packet.presentationId) {
          setActiveState((prev) => {
            if (!prev || prev.presentationId !== packet.presentationId) return prev
            const nextCount = packet.pageCount || prev.pageCount
            return {
              ...prev,
              currentPage: Math.max(1, Math.min(packet.currentPage, nextCount || packet.currentPage)),
              pageCount: nextCount,
              updatedAt: packet.updatedAt ?? prev.updatedAt,
            }
          })
        } else hydratePresentationState()
      } else if (packet.t === "state-changed") {
        if (packet.presentationId === null) setActiveState(null)
        else hydratePresentationState()
      }
    }
    lkRoom.on(RoomEvent.DataReceived, handleDataReceived)
    return () => lkRoom.off(RoomEvent.DataReceived, handleDataReceived)
  }, [hydratePresentationState, lkRoom, sessionId])

  const activeDeckId = activeState?.deckId ?? null
  const activePresentationId = activeState?.presentationId ?? null
  const activeCurrentPage = activeState?.currentPage ?? 0
  const activePageCount = activeState?.pageCount ?? 0
  const canFetchActivePage = Boolean(isPresentationActive && sessionId && token && activeCurrentPage >= 1)

  useEffect(() => {
    if (!canFetchActivePage) {
      activeFetchAbortRef.current?.abort()
      activeCacheKeyRef.current = null
      return undefined
    }
    const deckKey = activeDeckId ?? activePresentationId
    const cacheKey = `${deckKey}:${activeCurrentPage}`
    activeCacheKeyRef.current = cacheKey
    let cancelled = false
    const prefetchController = new AbortController()
    const inFlightPrefetch = inFlightPrefetchRef.current
    const startedPrefetchKeys = []

    const cachedUrl = blobCacheRef.current.get(cacheKey)
    if (cachedUrl) {
      blobCacheRef.current.delete(cacheKey)
      blobCacheRef.current.set(cacheKey, cachedUrl)
      Promise.resolve().then(() => {
        if (cancelled) return
        setActivePageUrl(cachedUrl); setActivePageLoading(false); setActivePageError(null)
      })
    } else {
      activeFetchAbortRef.current?.abort()
      const controller = new AbortController()
      activeFetchAbortRef.current = controller
      Promise.resolve().then(() => {
        if (cancelled || controller.signal.aborted) return
        setActivePageLoading(true); setActivePageError(null)
      })
      fetchPresentationPageBlobUrl({ sessionId, pageIndex: activeCurrentPage, deckId: activeDeckId, token, signal: controller.signal })
        .then((blobUrl) => {
          if (cancelled || controller.signal.aborted) return safeRevokeUrl(blobUrl)
          putCachedBlob(cacheKey, blobUrl); setActivePageUrl(blobUrl); setActivePageLoading(false)
        })
        .catch((err) => {
          if (cancelled || controller.signal.aborted || err?.name === "AbortError") return
          setActivePageError(err?.message || "PRESENTATION_PAGE_LOAD_FAILED"); setActivePageLoading(false)
        })
    }

    const prefetchDepth = isLowPower || isDataSaver ? PREFETCH_CONSTRAINED : PREFETCH_DEFAULT
    for (let offset = 1; offset <= prefetchDepth; offset += 1) {
      const nextPage = activeCurrentPage + offset
      if (nextPage > activePageCount) break
      const prefetchKey = `${deckKey}:${nextPage}`
      if (blobCacheRef.current.has(prefetchKey) || inFlightPrefetch.has(prefetchKey)) continue
      inFlightPrefetch.add(prefetchKey)
      startedPrefetchKeys.push(prefetchKey)
      fetchPresentationPageBlobUrl({
        sessionId,
        pageIndex: nextPage,
        deckId: activeDeckId,
        token,
        signal: prefetchController.signal,
      })
        .then((blobUrl) => {
          if (cancelled || prefetchController.signal.aborted) {
            safeRevokeUrl(blobUrl)
            return
          }
          putCachedBlob(prefetchKey, blobUrl)
        })
        .catch(() => {})
        .finally(() => {
          if (!prefetchController.signal.aborted) {
            inFlightPrefetch.delete(prefetchKey)
          }
        })
    }
    return () => {
      cancelled = true
      prefetchController.abort()
      for (const key of startedPrefetchKeys) {
        inFlightPrefetch.delete(key)
      }
    }
  }, [activeCurrentPage, activeDeckId, activePageCount, activePresentationId, canFetchActivePage, isDataSaver, isLowPower, putCachedBlob, retryNonce, sessionId, token])

  const activePageDimensions = useMemo(() => {
    const pages = activeState?.pages
    if (!Array.isArray(pages) || activeCurrentPage < 1) return null
    const entry = pages.find((p) => (p?.pageIndex ?? p?.page) === activeCurrentPage) ?? pages[activeCurrentPage - 1]
    const width = Number(entry?.width), height = Number(entry?.height)
    return Number.isFinite(width) && width > 0 && Number.isFinite(height) && height > 0 ? { width, height } : null
  }, [activeCurrentPage, activeState?.pages])

  const retryActivePage = useCallback(() => { setActivePageError(null); setRetryNonce((prev) => prev + 1) }, [])
  const clearUploadError = useCallback(() => setUploadError(null), [])

  const executeStartOrTakeover = useCallback(async ({ sourceType, deckId, sourceId, useTakeover = false }) => {
    const mutation = useTakeover ? takeoverPresentation : startPresentation
    const normalized = normalizePresentationState(await mutation({ sessionId, sourceType, deckId, sourceId }).unwrap())
    if (normalized) {
      setActiveState(normalized); publishSyncPacket("state-changed", normalized)
    } else {
      const refreshed = await hydratePresentationState()
      if (refreshed) publishSyncPacket("state-changed", refreshed)
    }
    setShowPicker(false)
    return true
  }, [hydratePresentationState, publishSyncPacket, sessionId, startPresentation, takeoverPresentation])

  const beginOrPromptStart = useCallback(async (pendingStart) => {
    const promptTakeover = (reason, presenterName = "") => {
      setShowPicker(false); setTakeoverRequest({ reason, presenterName, pendingStart }); return false
    }
    if (hasActiveScreenShare) return promptTakeover("screenShare")
    if (hasActiveWatchTogether) return promptTakeover("watchTogether")
    if (isPresentationActive && !isPresentationPresenter) return promptTakeover("activePresentation", activeStateRef.current?.presenterDisplayName || "")
    try {
      return await executeStartOrTakeover({ ...pendingStart, useTakeover: isPresentationActive && isPresentationPresenter })
    } catch (err) {
      if (isConflictError(err)) return promptTakeover("activePresentation", activeStateRef.current?.presenterDisplayName || "")
      throw err
    }
  }, [executeStartOrTakeover, hasActiveScreenShare, hasActiveWatchTogether, isPresentationActive, isPresentationPresenter])

  const uploadAndStartDeck = useCallback(async (file) => {
    if (!file || !sessionId || !canStartPresentation) return false
    setUploadError(null)
    if (!hasAllowedExtension(file.name)) { setUploadError({ code: "INVALID_FILE_TYPE" }); return false }
    if (file.size > PRESENTATION_MAX_FILE_BYTES) { setUploadError({ code: "FILE_TOO_LARGE" }); return false }
    try {
      const uploaded = await uploadRoomPresentation({ sessionId, file }).unwrap()
      const deckId = uploaded?.deckId ?? uploaded?.id ?? uploaded?.presentationDeckId
      if (!deckId) { setUploadError({ code: "CONVERSION_FAILED" }); return false }
      return await beginOrPromptStart({
        sourceType: PRESENTATION_SOURCE_TYPE.AD_HOC, deckId, sourceId: 0,
        title: uploaded?.title ?? file.name, pageCount: uploaded?.pageCount ?? null,
      })
    } catch (err) { setUploadError(err); return false }
  }, [beginOrPromptStart, canStartPresentation, sessionId, uploadRoomPresentation])

  const startFromMaterial = useCallback(async ({
    sourceType,
    materialId,
    deckId = null,
    deckReady = false,
    deckStatus = null,
    title = "",
    pageCount = null,
  }) => {
    if (!sessionId || !canStartPresentation || !materialId) return false
    setUploadError(null)
    const isDeckReady = Boolean(
      deckId &&
        (deckReady === true ||
          deckStatus === PRESENTATION_DECK_STATUS.READY ||
          deckStatus === "Ready"),
    )
    let resolvedDeckId = isDeckReady ? deckId : null
    try {
      if (!resolvedDeckId) {
        setIsPreparing(true)
        const prepared = sourceType === PRESENTATION_SOURCE_TYPE.CLASS_MATERIAL
          ? await ensureClassMaterialDeck({ classId, materialId }).unwrap()
          : await ensurePersonalMaterialDeck({ materialId }).unwrap()
        resolvedDeckId = prepared?.deckId ?? prepared?.id ?? prepared?.presentationDeckId
      }
      if (!resolvedDeckId) { setUploadError({ code: "CONVERSION_FAILED" }); return false }
      return await beginOrPromptStart({ sourceType, deckId: resolvedDeckId, sourceId: materialId, title, pageCount })
    } catch (err) {
      setUploadError(err); toast.error(copy.errors?.generic || "Unable to start presentation."); return false
    } finally { setIsPreparing(false) }
  }, [beginOrPromptStart, canStartPresentation, classId, copy.errors?.generic, ensureClassMaterialDeck, ensurePersonalMaterialDeck, sessionId])

  const cancelTakeover = useCallback(() => { if (!isTakeoverBusy) setTakeoverRequest(null) }, [isTakeoverBusy])

  const confirmTakeover = useCallback(async () => {
    if (!takeoverRequest?.pendingStart || !sessionId || isTakeoverBusy) return false
    const { reason, pendingStart } = takeoverRequest
    setIsTakeoverBusy(true)
    try {
      if (reason === "screenShare") await onStopScreenShare?.()
      else if (reason === "watchTogether") await onStopWatchTogether?.()
      const started = await executeStartOrTakeover({
        ...pendingStart, useTakeover: reason === "activePresentation" || isPresentationActive,
      }).catch(async (err) => {
        if (isConflictError(err)) return executeStartOrTakeover({ ...pendingStart, useTakeover: true })
        throw err
      })
      setTakeoverRequest(null)
      return started
    } catch (err) {
      setUploadError(err); toast.error(copy.errors?.conflict || copy.errors?.generic || "Takeover failed."); return false
    } finally { setIsTakeoverBusy(false) }
  }, [copy.errors?.conflict, copy.errors?.generic, executeStartOrTakeover, isPresentationActive, isTakeoverBusy, onStopScreenShare, onStopWatchTogether, sessionId, takeoverRequest])

  const goToPage = useCallback(async (targetPage) => {
    const current = activeStateRef.current
    if (!current || !sessionId || !canControlPresentation) return false
    const numericTarget = Math.trunc(Number(targetPage))
    if (!Number.isFinite(numericTarget)) return false
    const clampedPage = Math.max(1, Math.min(numericTarget, current.pageCount || 1))
    if (clampedPage === current.currentPage) return true
    const previousPage = current.currentPage
    const optimistic = { ...current, currentPage: clampedPage }
    setActiveState(optimistic)
    try {
      const nextState = normalizePresentationState(await changePresentationPage({ sessionId, page: clampedPage }).unwrap()) ?? optimistic
      setActiveState(nextState); publishSyncPacket("page-change", nextState)
      return true
    } catch {
      setActiveState((prev) => (prev && prev.presentationId === current.presentationId ? { ...prev, currentPage: previousPage } : prev))
      toast.error(copy.errors?.generic || "Unable to change page.")
      return false
    }
  }, [canControlPresentation, changePresentationPage, copy.errors?.generic, publishSyncPacket, sessionId])

  const closePresentation = useCallback(async () => {
    if (!sessionId || !canControlPresentation) return false
    try {
      await closePresentationMutation({ sessionId }).unwrap()
      setActiveState(null); publishSyncPacket("state-changed", null)
      return true
    } catch { toast.error(copy.errors?.generic || "Unable to close presentation."); return false }
  }, [canControlPresentation, closePresentationMutation, copy.errors?.generic, publishSyncPacket, sessionId])

  const stopLocalPresentationState = useCallback(() => {
    activeFetchAbortRef.current?.abort()
    setActiveState(null); setTakeoverRequest(null); setActivePageUrl(null); setActivePageError(null); setActivePageLoading(false)
    revokeAllCachedBlobs()
  }, [revokeAllCachedBlobs])

  return {
    activeState, isPresentationActive, showPicker, setShowPicker, takeoverRequest, confirmTakeover, cancelTakeover,
    isUploading, isPreparing, uploadError, clearUploadError, uploadAndStartDeck, startFromMaterial, goToPage,
    closePresentation, stopLocalPresentationState, handleSignalRPresentationState,
    activePageUrl: canFetchActivePage ? activePageUrl : null,
    activePageLoading: canFetchActivePage ? activePageLoading : false,
    activePageError: canFetchActivePage ? activePageError : null,
    activePageDimensions, retryActivePage, isClassRoom, classId, isTeacher,
    canStartPresentation, canControlPresentation, isPresentationPresenter, isActionBusy,
  }
}

export default usePresentation

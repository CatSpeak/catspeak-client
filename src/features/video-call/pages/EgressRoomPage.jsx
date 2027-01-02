import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { Room, RoomEvent, Track } from "livekit-client"

import EgressSpotlightStage from "@/features/video-call/components/egress/EgressSpotlightStage"
import { parseMetadata } from "@/features/video-call/hooks/useParticipantList"
import { useScreenAnnotation } from "@/features/video-call/hooks/useScreenAnnotation"
import { buildPresentationSurfaceKey } from "@/features/video-call/utils/annotationProtocol"
import {
  EGRESS_MAX_CACHED_BLOBS,
  EGRESS_POLL_ACTIVE_MS,
  EGRESS_POLL_IDLE_MS,
  EGRESS_START_FALLBACK_MS,
  fetchEgressPresentationState,
  fetchEgressSlideBlobUrl,
  parseEgressQueryParams,
  signalEgressEndRecording,
  signalEgressStartRecording,
} from "@/features/video-call/utils/egressProtocol"
import { isNonHumanParticipant } from "@/features/video-call/utils/participantIdentity"
import {
  PRESENTATION_SYNC_TOPIC,
  decodePresentationSyncPacket,
} from "@/features/video-call/utils/presentationSyncProtocol"

function RemoteAudioTrack({ track }) {
  const audioRef = useRef(null)

  useEffect(() => {
    const element = audioRef.current
    if (!element || !track) return undefined

    track.attach(element)
    return () => {
      track.detach(element)
    }
  }, [track])

  return <audio ref={audioRef} autoPlay playsInline />
}

const readParticipantMetadata = (metadata) =>
  metadata && typeof metadata === "object" ? metadata : parseMetadata(metadata)

const MODERATOR_ROLES = new Set(["host", "co-host", "cohost"])

const collectRoomSnapshot = (room) => {
  if (!room) {
    return {
      participants: [],
      screenShareTrackRef: null,
      audioTracks: [],
      activeSpeakerIds: [],
      moderatorAccountIds: [],
    }
  }

  const participants = []
  const audioTracks = []
  const moderatorAccountIds = []
  let screenShareTrackRef = null

  for (const participant of room.remoteParticipants.values()) {
    if (isNonHumanParticipant(participant)) continue

    const meta = readParticipantMetadata(participant.metadata)
    let cameraTrack = null
    let isCameraEnabled = false
    let isMicrophoneEnabled = false
    let isScreenSharer = false

    for (const publication of participant.trackPublications.values()) {
      const subscribedTrack = publication.track
      if (publication.source === Track.Source.Camera) {
        isCameraEnabled = !publication.isMuted && Boolean(subscribedTrack)
        if (subscribedTrack && !publication.isMuted) {
          cameraTrack = subscribedTrack
        }
      } else if (publication.source === Track.Source.Microphone) {
        isMicrophoneEnabled = !publication.isMuted
      } else if (
        publication.source === Track.Source.ScreenShare &&
        subscribedTrack &&
        !publication.isMuted &&
        !screenShareTrackRef
      ) {
        isScreenSharer = true
        screenShareTrackRef = {
          track: subscribedTrack,
          trackSid: publication.trackSid ?? subscribedTrack.sid ?? null,
          participantIdentity: participant.identity,
          participantAccountId: meta?.accountId ?? participant.identity ?? null,
        }
      }

      if (
        subscribedTrack &&
        subscribedTrack.kind === Track.Kind.Audio &&
        publication.isSubscribed
      ) {
        audioTracks.push({
          sid: publication.trackSid ?? subscribedTrack.sid ?? `${participant.identity}-${publication.source}`,
          track: subscribedTrack,
        })
      }
    }

    const role = typeof meta?.role === "string" ? meta.role.trim().toLowerCase() : ""
    const isModeratorParticipant =
      isScreenSharer ||
      meta?.isHost === true ||
      meta?.isCoHost === true ||
      MODERATOR_ROLES.has(role)

    if (isModeratorParticipant) {
      const modId = meta?.accountId ?? participant.identity
      if (modId !== null && modId !== undefined && String(modId).trim() !== "") {
        moderatorAccountIds.push(modId)
      }
    }

    participants.push({
      identity: participant.identity,
      accountId: meta?.accountId ?? null,
      sid: participant.sid,
      name: participant.name || participant.identity,
      videoTrack: cameraTrack,
      isCameraEnabled,
      isMicrophoneEnabled,
    })
  }

  const activeSpeakerIds = (room.activeSpeakers ?? [])
    .filter((p) => !isNonHumanParticipant(p))
    .map((p) => p.identity)

  return {
    participants,
    screenShareTrackRef,
    audioTracks,
    activeSpeakerIds,
    moderatorAccountIds,
  }
}

const normalizeDeckId = (value) => {
  if (typeof value === "number") {
    return Number.isInteger(value) && value > 0 ? value : null
  }
  if (typeof value === "string") {
    const trimmed = value.trim()
    if (!trimmed) return null
    if (/^\d+$/.test(trimmed)) {
      const parsed = Number(trimmed)
      return Number.isSafeInteger(parsed) && parsed > 0 ? parsed : null
    }
    return trimmed
  }
  return null
}

const normalizePresentationState = (raw) => {
  if (!raw || typeof raw !== "object") return null
  if (raw.active === false || raw.isActive === false) return null

  const presentationId =
    typeof raw.presentationId === "string" && raw.presentationId.trim()
      ? raw.presentationId.trim()
      : null
  if (!presentationId) return null

  const currentPage =
    Number.isInteger(raw.currentPage) && raw.currentPage >= 1
      ? raw.currentPage
      : 1
  const pageCount =
    Number.isInteger(raw.pageCount) && raw.pageCount >= 0
      ? raw.pageCount
      : 0

  return {
    active: Boolean(raw.active ?? raw.isActive ?? true),
    presentationId,
    deckId: normalizeDeckId(raw.deckId ?? raw.presentationDeckId ?? null),
    presenterAccountId: raw.presenterAccountId ?? raw.presenterId ?? null,
    currentPage,
    pageCount,
    title: typeof raw.title === "string" ? raw.title : "",
    pages: Array.isArray(raw.pages) ? raw.pages : null,
  }
}

function EgressRoomSession({ params }) {
  const [status, setStatus] = useState("connecting")
  const [room, setRoom] = useState(null)
  const [snapshot, setSnapshot] = useState(() => ({
    participants: [],
    screenShareTrackRef: null,
    audioTracks: [],
    activeSpeakerIds: [],
    moderatorAccountIds: [],
  }))
  const [presentationState, setPresentationState] = useState(null)
  const [hydrated, setHydrated] = useState(
    () => !(params.sessionId && params.egressAssetToken),
  )
  const [slideAsset, setSlideAsset] = useState({
    url: null,
    dimensions: null,
  })

  const startSignaledRef = useRef(false)
  const endSignaledRef = useRef(false)
  const hasHadRemoteRef = useRef(false)
  const blobCacheRef = useRef(new Map())
  const lastSyncKeyRef = useRef(null)
  const presentationStateRef = useRef(null)
  const refreshPresentationStateRef = useRef(null)

  useEffect(() => {
    presentationStateRef.current = presentationState
  }, [presentationState])

  const signalStartOnce = useCallback(() => {
    if (startSignaledRef.current) return
    startSignaledRef.current = true
    signalEgressStartRecording()
  }, [])

  const signalEndOnce = useCallback(() => {
    if (endSignaledRef.current) return
    endSignaledRef.current = true
    signalEgressEndRecording()
  }, [])

  // Connect LiveKit room (adaptiveStream & dynacast disabled for deterministic egress capture).
  useEffect(() => {
    let disposed = false
    const roomInstance = new Room({
      adaptiveStream: false,
      dynacast: false,
    })

    const syncSnapshot = () => {
      if (disposed) return
      const next = collectRoomSnapshot(roomInstance)
      if (next.participants.length > 0) {
        hasHadRemoteRef.current = true
      } else if (hasHadRemoteRef.current) {
        signalEndOnce()
      }
      setSnapshot(next)
    }

    const handleConnected = () => {
      if (disposed) return
      setStatus("connected")
      syncSnapshot()
    }

    const handleDisconnected = () => {
      if (disposed) return
      setStatus("disconnected")
      signalEndOnce()
    }

    const handleDataReceived = (payload, _participant, _kind, topic) => {
      if (disposed || topic !== PRESENTATION_SYNC_TOPIC) return
      const packet = decodePresentationSyncPacket(payload)
      if (!packet) return
      if (params.sessionId && packet.sessionId !== params.sessionId) return

      if (!packet.presentationId) {
        presentationStateRef.current = null
        setPresentationState(null)
        return
      }

      const current = presentationStateRef.current
      if (
        packet.t === "page-change" &&
        current?.presentationId === packet.presentationId &&
        current?.deckId != null
      ) {
        const nextPage = Math.max(1, packet.currentPage || 1)
        const nextCount = packet.pageCount ?? current.pageCount ?? 0
        setPresentationState((prev) => {
          if (!prev || prev.presentationId !== packet.presentationId) return prev
          const updated = {
            ...prev,
            currentPage: nextPage,
            pageCount: nextCount,
          }
          presentationStateRef.current = updated
          return updated
        })
        return
      }

      refreshPresentationStateRef.current?.()
    }

    roomInstance.on(RoomEvent.Connected, handleConnected)
    roomInstance.on(RoomEvent.Disconnected, handleDisconnected)
    roomInstance.on(RoomEvent.ParticipantConnected, syncSnapshot)
    roomInstance.on(RoomEvent.ParticipantDisconnected, syncSnapshot)
    if (RoomEvent.ParticipantMetadataChanged) {
      roomInstance.on(RoomEvent.ParticipantMetadataChanged, syncSnapshot)
    }
    roomInstance.on(RoomEvent.TrackSubscribed, syncSnapshot)
    roomInstance.on(RoomEvent.TrackUnsubscribed, syncSnapshot)
    roomInstance.on(RoomEvent.TrackMuted, syncSnapshot)
    roomInstance.on(RoomEvent.TrackUnmuted, syncSnapshot)
    roomInstance.on(RoomEvent.TrackPublished, syncSnapshot)
    roomInstance.on(RoomEvent.TrackUnpublished, syncSnapshot)
    roomInstance.on(RoomEvent.ActiveSpeakersChanged, syncSnapshot)
    roomInstance.on(RoomEvent.DataReceived, handleDataReceived)

    Promise.resolve().then(() => {
      if (!disposed) setRoom(roomInstance)
    })

    roomInstance
      .connect(params.url, params.token, { autoSubscribe: true })
      .then(() => {
        if (!disposed) {
          setStatus("connected")
          syncSnapshot()
        }
      })
      .catch(() => {
        if (!disposed) {
          setStatus("error")
        }
      })

    return () => {
      disposed = true
      roomInstance.off(RoomEvent.Connected, handleConnected)
      roomInstance.off(RoomEvent.Disconnected, handleDisconnected)
      roomInstance.off(RoomEvent.ParticipantConnected, syncSnapshot)
      roomInstance.off(RoomEvent.ParticipantDisconnected, syncSnapshot)
      if (RoomEvent.ParticipantMetadataChanged) {
        roomInstance.off(RoomEvent.ParticipantMetadataChanged, syncSnapshot)
      }
      roomInstance.off(RoomEvent.TrackSubscribed, syncSnapshot)
      roomInstance.off(RoomEvent.TrackUnsubscribed, syncSnapshot)
      roomInstance.off(RoomEvent.TrackMuted, syncSnapshot)
      roomInstance.off(RoomEvent.TrackUnmuted, syncSnapshot)
      roomInstance.off(RoomEvent.TrackPublished, syncSnapshot)
      roomInstance.off(RoomEvent.TrackUnpublished, syncSnapshot)
      roomInstance.off(RoomEvent.ActiveSpeakersChanged, syncSnapshot)
      roomInstance.off(RoomEvent.DataReceived, handleDataReceived)
      roomInstance.disconnect()
      signalEndOnce()
    }
  }, [params.url, params.token, params.sessionId, signalEndOnce])

  // Poll egress presentation state (5s active / 10s idle) + initial hydration.
  useEffect(() => {
    if (!params.sessionId || !params.egressAssetToken) return undefined

    let disposed = false
    let activeController = null
    let timerId = null

    const scheduleNext = () => {
      if (disposed) return
      if (timerId) clearTimeout(timerId)
      const intervalMs = presentationStateRef.current?.presentationId
        ? EGRESS_POLL_ACTIVE_MS
        : EGRESS_POLL_IDLE_MS
      timerId = setTimeout(pollOnce, intervalMs)
    }

    const pollOnce = async () => {
      if (disposed) return
      if (timerId) {
        clearTimeout(timerId)
        timerId = null
      }
      activeController?.abort()
      const controller = new AbortController()
      activeController = controller
      try {
        const nextRaw = await fetchEgressPresentationState({
          sessionId: params.sessionId,
          egressAssetToken: params.egressAssetToken,
          signal: controller.signal,
        })
        if (!disposed && nextRaw != null) {
          const normalized = normalizePresentationState(nextRaw)
          presentationStateRef.current = normalized
          setPresentationState(normalized)
        }
      } catch {
        // Fail closed; next poll or DataChannel update will reconcile state.
      } finally {
        if (!disposed && !controller.signal.aborted) {
          setHydrated(true)
          scheduleNext()
        }
      }
    }

    refreshPresentationStateRef.current = pollOnce
    pollOnce()

    return () => {
      disposed = true
      if (refreshPresentationStateRef.current === pollOnce) {
        refreshPresentationStateRef.current = null
      }
      if (timerId) clearTimeout(timerId)
      activeController?.abort()
    }
  }, [params.sessionId, params.egressAssetToken])

  // Bounded slide image blob cache (max 12 entries, revokes evicted/unmounted blobs).
  useEffect(() => {
    const cache = blobCacheRef.current
    return () => {
      for (const entry of cache.values()) {
        if (entry?.url) URL.revokeObjectURL(entry.url)
      }
      cache.clear()
    }
  }, [])

  const activePresentationId = presentationState?.presentationId ?? null
  const activeDeckId = presentationState?.deckId ?? null
  const activePageIndex = presentationState?.currentPage ?? null

  useEffect(() => {
    if (
      activeDeckId == null ||
      !activePageIndex ||
      !params.sessionId ||
      !params.egressAssetToken
    ) {
      Promise.resolve().then(() => {
        setSlideAsset({ url: null, dimensions: null })
      })
      return undefined
    }

    const cacheKey = `${activePresentationId ?? ""}:${activeDeckId}:${activePageIndex}`
    const cached = blobCacheRef.current.get(cacheKey)
    if (cached) {
      Promise.resolve().then(() => {
        setSlideAsset(cached)
      })
      return undefined
    }

    let disposed = false
    const controller = new AbortController()

    const loadSlide = async () => {
      try {
        const blobUrl = await fetchEgressSlideBlobUrl({
          sessionId: params.sessionId,
          pageIndex: activePageIndex,
          deckId: activeDeckId,
          egressAssetToken: params.egressAssetToken,
          signal: controller.signal,
        })
        if (!blobUrl) return
        if (disposed) {
          URL.revokeObjectURL(blobUrl)
          return
        }

        const dimensions = await new Promise((resolve) => {
          const img = new Image()
          img.onload = () =>
            resolve(
              img.naturalWidth > 0 && img.naturalHeight > 0
                ? { width: img.naturalWidth, height: img.naturalHeight }
                : null,
            )
          img.onerror = () => resolve(null)
          img.src = blobUrl
        })

        if (disposed) {
          URL.revokeObjectURL(blobUrl)
          return
        }

        const cache = blobCacheRef.current
        if (cache.size >= EGRESS_MAX_CACHED_BLOBS) {
          const oldestKey = cache.keys().next().value
          if (oldestKey !== undefined) {
            const oldestEntry = cache.get(oldestKey)
            cache.delete(oldestKey)
            if (oldestEntry?.url) URL.revokeObjectURL(oldestEntry.url)
          }
        }

        const nextEntry = { url: blobUrl, dimensions }
        cache.set(cacheKey, nextEntry)
        setSlideAsset(nextEntry)
      } catch {
        // Ignore aborted or failed slide fetches; stage displays fallback indicator.
      }
    }

    loadSlide()

    return () => {
      disposed = true
      controller.abort()
    }
  }, [activePresentationId, activeDeckId, activePageIndex, params.sessionId, params.egressAssetToken])

  // Signal START_RECORDING once connected + hydrated, or after fallback timeout.
  useEffect(() => {
    if (status === "connected" && hydrated) {
      signalStartOnce()
      return undefined
    }

    const fallbackTimer = setTimeout(() => {
      signalStartOnce()
    }, EGRESS_START_FALLBACK_MS)

    return () => clearTimeout(fallbackTimer)
  }, [status, hydrated, signalStartOnce])

  const surfaceKey = useMemo(() => {
    if (activePresentationId && activePageIndex) {
      return buildPresentationSurfaceKey(activePresentationId, activePageIndex)
    }
    return snapshot.screenShareTrackRef?.trackSid ?? null
  }, [activePresentationId, activePageIndex, snapshot.screenShareTrackRef])

  const moderatorAccountIds = useMemo(() => {
    const seen = new Set()
    const ids = []
    const addId = (value) => {
      if (value === null || value === undefined) return
      const key = String(value).trim()
      if (!key || seen.has(key)) return
      seen.add(key)
      ids.push(value)
    }

    addId(presentationState?.presenterAccountId)
    addId(snapshot.screenShareTrackRef?.participantAccountId)
    for (const id of snapshot.moderatorAccountIds ?? []) {
      addId(id)
    }
    return ids
  }, [
    presentationState?.presenterAccountId,
    snapshot.screenShareTrackRef?.participantAccountId,
    snapshot.moderatorAccountIds,
  ])

  const annotation = useScreenAnnotation({
    room,
    screenTrackSid: snapshot.screenShareTrackRef?.trackSid ?? null,
    surfaceKey,
    presentationId: activePresentationId,
    enabled: Boolean(surfaceKey),
    isPrimary: false,
    isHost: false,
    isPresenter: false,
    allowAnnotation: true,
    moderatorAccountIds,
  })

  const requestSync = annotation.requestSync
  useEffect(() => {
    if (status !== "connected" || !room || !surfaceKey) return
    const syncKey = `${surfaceKey}:${activePresentationId ?? ""}`
    if (lastSyncKeyRef.current === syncKey) return
    lastSyncKeyRef.current = syncKey
    requestSync(activePresentationId ? "presentation" : "page")
  }, [status, room, surfaceKey, activePresentationId, requestSync])

  return (
    <div
      data-egress-status={status}
      data-egress-layout={params.layout}
      className="h-screen w-screen overflow-hidden bg-slate-950 text-white"
    >
      <div className="hidden" aria-hidden="true">
        {snapshot.audioTracks.map((item) => (
          <RemoteAudioTrack key={item.sid} track={item.track} />
        ))}
      </div>

      <EgressSpotlightStage
        presentationState={presentationState}
        pageUrl={slideAsset.url}
        pageDimensions={slideAsset.dimensions}
        screenShareTrackRef={snapshot.screenShareTrackRef}
        participants={snapshot.participants}
        activeSpeakerIds={snapshot.activeSpeakerIds}
        annotationState={annotation}
      />
    </div>
  )
}

export default function EgressRoomPage() {
  const params = useMemo(
    () =>
      parseEgressQueryParams(
        typeof window !== "undefined" ? window.location.search : "",
      ),
    [],
  )

  if (!params.valid) {
    return (
      <div
        data-egress-status="invalid-params"
        className="h-screen w-screen bg-slate-950"
      />
    )
  }

  return <EgressRoomSession params={params} />
}

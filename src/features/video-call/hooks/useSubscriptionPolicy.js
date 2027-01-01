import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react"
import { RoomEvent, Track, TrackPublication, VideoQuality } from "livekit-client"

import {
  CONNECTION_QUALITY_LOST,
  CONNECTION_QUALITY_POOR,
  EGRESS_PROFILE_STANDARD,
  TRACK_SOURCE_CAMERA,
  TRACK_SOURCE_SCREEN_SHARE,
  VIDEO_QUALITY_HIGH,
  VIDEO_QUALITY_LOW,
  VIDEO_QUALITY_MEDIUM,
  normalizeConnectionQuality,
  resolveCallPolicy,
  resolveEffectiveSubscriptionPlan,
  resolveSubscriptionPlan,
} from "@/features/video-call/utils/callPolicy"
import { AUTO_SPEAKER_DWELL_MS } from "@/features/video-call/utils/layoutConfig"

const RESUME_WAVE_INTERVAL_MS = 200
const RESUME_WAVE_SIZE = 2

const normalizeIdList = (ids) => {
  if (ids == null) return null
  const iterable = ids instanceof Set || Array.isArray(ids) ? ids : []
  const result = []
  for (const id of iterable) {
    if (typeof id === "string" && id && !result.includes(id)) {
      result.push(id)
    }
  }
  return result
}

const VIDEO_QUALITY_VALUES = {
  [VIDEO_QUALITY_LOW]: VideoQuality.LOW,
  [VIDEO_QUALITY_MEDIUM]: VideoQuality.MEDIUM,
  [VIDEO_QUALITY_HIGH]: VideoQuality.HIGH,
  [VideoQuality.LOW]: VideoQuality.LOW,
  [VideoQuality.MEDIUM]: VideoQuality.MEDIUM,
  [VideoQuality.HIGH]: VideoQuality.HIGH,
}

const isDownlinkQualityConstrained = (room) => {
  const normalizedQuality = normalizeConnectionQuality(
    room?.localParticipant?.connectionQuality,
  )
  return (
    normalizedQuality === CONNECTION_QUALITY_POOR ||
    normalizedQuality === CONNECTION_QUALITY_LOST
  )
}

/**
 * Applies the egress subscription policy to remote video publications.
 *
 * Only participants whose resolved egress profile is "standard" are capped
 * (primary tile unrestricted via AdaptiveStream when no screen share is active,
 * secondary essential tiles at LOW, screen share sharp). Audio publications and
 * the local self-view are never touched.
 *
 * Independently of the egress profile, the local participant's connection
 * quality degrades remote video subscriptions (POOR/LOST), and hiding the tab
 * for `hiddenTabPauseMs` (default 7s) pauses remote video while keeping audio
 * live until the tab returns to visible.
 */
export const useSubscriptionPolicy = ({
  room,
  egressProfile,
  highQuality,
  pinnedParticipantId,
  primaryParticipantId = null,
  hiddenTabPauseMs = 7000,
  visibleParticipantIds = null,
  spotlightParticipantId = null,
  isStripCollapsed = false,
  hostParticipantId = null,
  presenterParticipantId = null,
  raisedHandIds = null,
  isDataSaver = false,
  isLowPower = false,
  isInAppPiP = false,
  isNativePiP = false,
  autoSpeakerDwellMs = AUTO_SPEAKER_DWELL_MS,
  enforceRoomSizeGuard = false,
}) => {
  const [tabHiddenPaused, setTabHiddenPaused] = useState(false)
  if (isNativePiP && tabHiddenPaused) {
    setTabHiddenPaused(false)
  }
  const [pausedState, setPausedState] = useState({
    ids: [],
    pauseReason: null,
  })
  const hiddenTimerRef = useRef(null)
  // Count of remote video publications currently paused (hidden-tab or policy).
  // Stored in a ref so telemetry reads it without re-rendering.
  const subscriberPausedCountRef = useRef(0)
  const lastSignatureRef = useRef({ room: null, signature: null })
  const appliedQualityBySidRef = useRef(new Map())
  const speakerDwellRef = useRef(new Map())
  const dwellTimerRef = useRef(null)
  const dwellBypassSignatureRef = useRef(false)
  const reconcileSubscriptionsRef = useRef(null)
  const prevTabHiddenPausedRef = useRef(false)
  const resumeTimersRef = useRef([])
  const resumeDeferredSidsRef = useRef(null)

  const clearResumeWaves = useCallback(() => {
    resumeTimersRef.current.forEach((timer) => clearTimeout(timer))
    resumeTimersRef.current = []
    resumeDeferredSidsRef.current = null
  }, [])

  const updatePausedState = useCallback((nextIds, nextReason) => {
    const uniqueSorted = Array.from(new Set(nextIds.filter(Boolean))).sort()
    queueMicrotask(() => {
      setPausedState((prev) => {
        const sameReason = prev.pauseReason === nextReason
        const sameIds =
          prev.ids.length === uniqueSorted.length &&
          prev.ids.every((id, index) => id === uniqueSorted[index])
        if (sameReason && sameIds) return prev
        return { ids: uniqueSorted, pauseReason: nextReason }
      })
    })
  }, [])

  const pausedCameraIdSet = useMemo(
    () => new Set(pausedState.ids),
    [pausedState.ids],
  )

  const paramsRef = useRef({
    room,
    egressProfile,
    highQuality,
    pinnedParticipantId,
    primaryParticipantId,
    tabHiddenPaused,
    visibleParticipantIds,
    spotlightParticipantId,
    isStripCollapsed,
    hostParticipantId,
    presenterParticipantId,
    raisedHandIds,
    isDataSaver,
    isLowPower,
    isInAppPiP,
    isNativePiP,
    autoSpeakerDwellMs,
    enforceRoomSizeGuard,
  })
  useLayoutEffect(() => {
    paramsRef.current = {
      room,
      egressProfile,
      highQuality,
      pinnedParticipantId,
      primaryParticipantId,
      tabHiddenPaused,
      visibleParticipantIds,
      spotlightParticipantId,
      isStripCollapsed,
      hostParticipantId,
      presenterParticipantId,
      raisedHandIds,
      isDataSaver,
      isLowPower,
      isInAppPiP,
      isNativePiP,
      autoSpeakerDwellMs,
      enforceRoomSizeGuard,
    }
  }, [
    room,
    egressProfile,
    highQuality,
    pinnedParticipantId,
    primaryParticipantId,
    tabHiddenPaused,
    visibleParticipantIds,
    spotlightParticipantId,
    isStripCollapsed,
    hostParticipantId,
    presenterParticipantId,
    raisedHandIds,
    isDataSaver,
    isInAppPiP,
    isNativePiP,
    autoSpeakerDwellMs,
    enforceRoomSizeGuard,
    isLowPower,
  ])

  useLayoutEffect(() => {
    speakerDwellRef.current.clear()
    if (dwellTimerRef.current !== null) {
      clearTimeout(dwellTimerRef.current)
      dwellTimerRef.current = null
    }
  }, [
    room,
    pinnedParticipantId,
    spotlightParticipantId,
    isStripCollapsed,
    isDataSaver,
    isLowPower,
    isInAppPiP,
    tabHiddenPaused,
  ])

  useEffect(() => {
    return () => {
      if (dwellTimerRef.current !== null) {
        clearTimeout(dwellTimerRef.current)
        dwellTimerRef.current = null
      }
      clearResumeWaves()
    }
  }, [clearResumeWaves])

  useEffect(() => {
    clearResumeWaves()
  }, [room, clearResumeWaves])

  const reconcileSubscriptions = useCallback(() => {
    const {
      room: activeRoom,
      egressProfile: activeEgressProfile,
      highQuality: activeHighQuality,
      pinnedParticipantId: activePinnedParticipantId,
      primaryParticipantId: activePrimaryParticipantId,
      tabHiddenPaused: activeTabHiddenPaused,
      visibleParticipantIds: activeVisibleParticipantIds,
      spotlightParticipantId: activeSpotlightParticipantId,
      isStripCollapsed: activeIsStripCollapsed,
      hostParticipantId: activeHostParticipantId,
      presenterParticipantId: activePresenterParticipantId,
      raisedHandIds: activeRaisedHandIds,
      isDataSaver: activeIsDataSaver,
      isLowPower: activeIsLowPower,
      isInAppPiP: activeIsInAppPiP,
      autoSpeakerDwellMs: activeAutoSpeakerDwellMs,
      enforceRoomSizeGuard: activeEnforceRoomSizeGuard,
    } = paramsRef.current

    const isReturningFromHiddenPause =
      prevTabHiddenPausedRef.current === true &&
      activeTabHiddenPaused === false
    prevTabHiddenPausedRef.current = activeTabHiddenPaused
    if (activeTabHiddenPaused || activeIsDataSaver || activeIsLowPower) {
      clearResumeWaves()
    }

    if (!activeRoom) {
      clearResumeWaves()
      lastSignatureRef.current = { room: null, signature: null }
      appliedQualityBySidRef.current.clear()
      subscriberPausedCountRef.current = 0
      speakerDwellRef.current.clear()
      if (dwellTimerRef.current !== null) {
        clearTimeout(dwellTimerRef.current)
        dwellTimerRef.current = null
      }
      updatePausedState([], null)
      return
    }

    const normalizedQuality = normalizeConnectionQuality(
      activeRoom.localParticipant?.connectionQuality,
    )

    const publications = []
    const publicationBySid = new Map()
    const publicationParticipantBySid = new Map()
    const publicationStates = []

    activeRoom.remoteParticipants?.forEach?.((participant) => {
      participant.trackPublications?.forEach?.((publication) => {
        if (publication.kind !== Track.Kind.Video) return

        publicationStates.push([
          publication.trackSid ?? "",
          participant.identity ?? "",
          publication.source ?? "",
          publication.subscriptionStatus ?? "",
          publication.videoQuality ?? "",
        ])
        publications.push({
          trackSid: publication.trackSid,
          participantId: participant.identity,
          source: publication.source,
          isLocal: false,
        })
        publicationBySid.set(publication.trackSid, publication)
        publicationParticipantBySid.set(
          publication.trackSid,
          participant.identity,
        )
      })
    })

    publicationStates.sort((a, b) => {
      const left = String(a[0])
      const right = String(b[0])
      return left < right ? -1 : left > right ? 1 : 0
    })

    const activeSpeaker = activeRoom.activeSpeakers?.find(
      (participant) => !participant.isLocal,
    )
    const activeSpeakerId = activeSpeaker?.identity ?? null

    const visibleList = normalizeIdList(activeVisibleParticipantIds)
    const visibleSet = visibleList ? new Set(visibleList) : null
    const raisedList = normalizeIdList(activeRaisedHandIds)

    const now = Date.now()
    speakerDwellRef.current.forEach((expireAt, participantId) => {
      if (expireAt <= now || (visibleSet && !visibleSet.has(participantId))) {
        speakerDwellRef.current.delete(participantId)
      }
    })
    const heldSpeakerIds = Array.from(speakerDwellRef.current.keys()).sort()

    const hasGatingParams =
      activeVisibleParticipantIds != null ||
      activeEnforceRoomSizeGuard === true ||
      Boolean(activeIsStripCollapsed) ||
      Boolean(activeIsDataSaver) ||
      Boolean(activeIsLowPower) ||
      Boolean(activeIsInAppPiP) ||
      activeSpotlightParticipantId != null ||
      activeHostParticipantId != null ||
      activePresenterParticipantId != null ||
      activeRaisedHandIds != null

    const roomParticipantCount = hasGatingParams
      ? (activeRoom.remoteParticipants?.size ?? 0) + 1
      : null

    const signature = JSON.stringify([
      publicationStates,
      activeSpeakerId,
      normalizedQuality,
      activeEgressProfile ?? null,
      Boolean(activeHighQuality),
      activePinnedParticipantId ?? null,
      activePrimaryParticipantId ?? null,
      Boolean(activeTabHiddenPaused),
      visibleList,
      activeSpotlightParticipantId ?? null,
      Boolean(activeIsStripCollapsed),
      activeHostParticipantId ?? null,
      activePresenterParticipantId ?? null,
      raisedList,
      Boolean(activeIsDataSaver),
      Boolean(activeIsLowPower),
      Boolean(activeIsInAppPiP),
      Boolean(activeEnforceRoomSizeGuard),
      roomParticipantCount,
      heldSpeakerIds,
    ])

    const bypassSignature = dwellBypassSignatureRef.current
    dwellBypassSignatureRef.current = false
    const last = lastSignatureRef.current
    if (
      !bypassSignature &&
      last.room === activeRoom &&
      last.signature === signature
    ) {
      return
    }
    if (last.room !== activeRoom) {
      appliedQualityBySidRef.current.clear()
    }
    lastSignatureRef.current = { room: activeRoom, signature }

    if (activeTabHiddenPaused) {
      appliedQualityBySidRef.current.clear()
      let pausedCount = 0
      const nextPausedCameraIds = []
      publicationBySid.forEach((publication, trackSid) => {
        if (!publication?.setSubscribed) return
        const isUnsubscribed =
          publication.subscriptionStatus ===
          TrackPublication.SubscriptionStatus.Unsubscribed
        if (!isUnsubscribed) {
          publication.setSubscribed(false)
        }
        pausedCount += 1
        if (
          publication.source === Track.Source.Camera ||
          publication.source === TRACK_SOURCE_CAMERA
        ) {
          const participantId = publicationParticipantBySid.get(trackSid)
          if (participantId) {
            nextPausedCameraIds.push(participantId)
          }
        }
      })
      subscriberPausedCountRef.current = pausedCount
      updatePausedState(nextPausedCameraIds, "hidden-tab")
      return
    }

    const policy = resolveCallPolicy(activeEgressProfile, activeHighQuality)

    const hasActiveScreenShare = publications.some(
      (pub) => pub.source === TRACK_SOURCE_SCREEN_SHARE,
    )

    const planOptions = {
      primaryParticipantId: activePrimaryParticipantId,
      hasActiveScreenShare,
    }
    if (visibleList !== null) planOptions.visibleParticipantIds = visibleList
    if (activeSpotlightParticipantId != null) {
      planOptions.spotlightParticipantId = activeSpotlightParticipantId
    }
    if (activeIsStripCollapsed) planOptions.isStripCollapsed = true
    if (roomParticipantCount !== null) {
      planOptions.roomParticipantCount = roomParticipantCount
    }
    if (activeHostParticipantId != null) {
      planOptions.hostParticipantId = activeHostParticipantId
    }
    if (activePresenterParticipantId != null) {
      planOptions.presenterParticipantId = activePresenterParticipantId
    }
    if (raisedList !== null) planOptions.raisedHandIds = raisedList
    if (activeIsDataSaver) planOptions.isDataSaver = true
    if (activeIsLowPower) planOptions.isLowPower = true
    if (activeIsInAppPiP) planOptions.isInAppPiP = true
    if (
      heldSpeakerIds.length > 0 &&
      (hasGatingParams || policy.egressProfile === EGRESS_PROFILE_STANDARD)
    ) {
      planOptions.heldSpeakerIds = heldSpeakerIds
    }

    const basePlan = resolveSubscriptionPlan(
      publications,
      activeSpeakerId,
      activePinnedParticipantId,
      policy.subscribe.maxVideoTiles,
      policy.egressProfile,
      planOptions,
    )

    const baseSubscribedCameraSids = new Set(
      basePlan
        .filter(
          (d) =>
            d.source === TRACK_SOURCE_CAMERA &&
            !d.isLocal &&
            d.subscribed === true,
        )
        .map((d) => d.trackSid),
    )

    const plan = resolveEffectiveSubscriptionPlan(
      activeRoom.localParticipant?.connectionQuality,
      basePlan,
    )

    if (resumeDeferredSidsRef.current) {
      const priorityParticipantIds = new Set(
        [
          activePrimaryParticipantId,
          activeSpeakerId,
          activePinnedParticipantId,
          activeSpotlightParticipantId,
          activePresenterParticipantId,
        ].filter(Boolean),
      )
      plan.forEach((decision) => {
        if (
          decision.source === TRACK_SOURCE_SCREEN_SHARE ||
          (decision.source === TRACK_SOURCE_CAMERA &&
            priorityParticipantIds.has(decision.participantId))
        ) {
          resumeDeferredSidsRef.current?.delete(decision.trackSid)
        }
      })
      if (resumeDeferredSidsRef.current.size === 0) {
        resumeDeferredSidsRef.current = null
      }
    }

    if (isReturningFromHiddenPause && !activeIsDataSaver && !activeIsLowPower) {
      const priorityParticipantIds = new Set(
        [
          activePrimaryParticipantId,
          activeSpeakerId,
          activePinnedParticipantId,
          activeSpotlightParticipantId,
          activePresenterParticipantId,
        ].filter(Boolean),
      )
      const prioritySids = new Set()
      const remainingCameras = []
      plan.forEach((decision) => {
        if (decision.subscribed !== true) return
        if (decision.source === TRACK_SOURCE_SCREEN_SHARE) {
          prioritySids.add(decision.trackSid)
          return
        }
        if (
          decision.source === TRACK_SOURCE_CAMERA &&
          priorityParticipantIds.has(decision.participantId)
        ) {
          prioritySids.add(decision.trackSid)
          return
        }
        if (decision.source === TRACK_SOURCE_CAMERA) {
          remainingCameras.push(decision)
        }
      })
      prioritySids.forEach((trackSid) => {
        resumeDeferredSidsRef.current?.delete(trackSid)
      })
      remainingCameras.sort((left, right) => {
        const leftSid = String(left.trackSid ?? "")
        const rightSid = String(right.trackSid ?? "")
        return leftSid < rightSid ? -1 : leftSid > rightSid ? 1 : 0
      })
      if (remainingCameras.length > 0) {
        resumeDeferredSidsRef.current = new Set(
          remainingCameras.map((decision) => decision.trackSid),
        )
        const waves = []
        for (let i = 0; i < remainingCameras.length; i += RESUME_WAVE_SIZE) {
          waves.push(remainingCameras.slice(i, i + RESUME_WAVE_SIZE))
        }
        waves.forEach((wave, waveIndex) => {
          const timer = setTimeout(() => {
            const params = paramsRef.current
            if (
              params.room !== activeRoom ||
              params.tabHiddenPaused ||
              params.isDataSaver ||
              params.isLowPower
            ) {
              return
            }
            const deferred = resumeDeferredSidsRef.current
            if (!deferred) return
            wave.forEach((decision) => {
              deferred.delete(decision.trackSid)
            })
            if (deferred.size === 0) {
              resumeDeferredSidsRef.current = null
            }
            dwellBypassSignatureRef.current = true
            reconcileSubscriptionsRef.current?.()
          }, (waveIndex + 1) * RESUME_WAVE_INTERVAL_MS)
          resumeTimersRef.current.push(timer)
        })
      } else {
        resumeDeferredSidsRef.current = null
      }
    }

    appliedQualityBySidRef.current.forEach((_val, sid) => {
      if (!publicationBySid.has(sid)) {
        appliedQualityBySidRef.current.delete(sid)
      }
    })

    let policyPausedCount = 0
    const nextPausedCameraIds = []
    let networkPausedAnyCamera = false
    plan.forEach((decision) => {
      const publication = publicationBySid.get(decision.trackSid)
      if (!publication?.setSubscribed) return
      const isDeferred =
        resumeDeferredSidsRef.current?.has(decision.trackSid) === true
      const effectiveSubscribed = decision.subscribed && !isDeferred
      if (!effectiveSubscribed) {
        policyPausedCount += 1
        if (decision.source === TRACK_SOURCE_CAMERA && decision.participantId) {
          nextPausedCameraIds.push(decision.participantId)
          if (baseSubscribedCameraSids.has(decision.trackSid)) {
            networkPausedAnyCamera = true
          }
        }
      }

      const isUnsubscribed =
        publication.subscriptionStatus ===
        TrackPublication.SubscriptionStatus.Unsubscribed

      if (effectiveSubscribed === isUnsubscribed) {
        publication.setSubscribed(effectiveSubscribed)
        if (effectiveSubscribed) {
          appliedQualityBySidRef.current.delete(decision.trackSid)
        }
      }

      if (!effectiveSubscribed) {
        appliedQualityBySidRef.current.delete(decision.trackSid)
        return
      }

      const quality = VIDEO_QUALITY_VALUES[decision.quality]
      if (typeof publication.setVideoQuality === "function") {
        const appliedMap = appliedQualityBySidRef.current
        const hasApplied = appliedMap.has(decision.trackSid)
        const prevApplied = appliedMap.get(decision.trackSid)
        if (quality !== undefined) {
          // Explicitly pin resolved qualities (including HIGH for the healthy
          // 2-layer VP8 screen share on HiDPI displays). Do not gate on
          // `publication.videoQuality !== quality` because livekit-client's
          // getter defaults to VideoQuality.HIGH when requestedMaxQuality is unset.
          if (!hasApplied || prevApplied !== quality) {
            publication.setVideoQuality(quality)
            appliedMap.set(decision.trackSid, quality)
          }
        } else if (
          (hasApplied && prevApplied !== undefined) ||
          (!hasApplied && publication.videoQuality !== VideoQuality.HIGH)
        ) {
          publication.setVideoQuality(undefined)
          appliedMap.set(decision.trackSid, undefined)
        }
      }
    })
    subscriberPausedCountRef.current = policyPausedCount

    let nextPauseReason = null
    if (normalizedQuality === CONNECTION_QUALITY_LOST) {
      nextPauseReason = "network"
    } else if (activeIsDataSaver) {
      nextPauseReason = "data-saver"
    } else if (
      normalizedQuality === CONNECTION_QUALITY_POOR &&
      (hasActiveScreenShare || networkPausedAnyCamera)
    ) {
      nextPauseReason = "network"
    } else if (activeIsLowPower && nextPausedCameraIds.length > 0) {
      nextPauseReason = "low-power"
    } else if (activeIsStripCollapsed) {
      nextPauseReason = "strip-collapsed"
    } else if (nextPausedCameraIds.length > 0) {
      nextPauseReason = "cap"
    }
    updatePausedState(nextPausedCameraIds, nextPauseReason)

    const dwellMs =
      typeof activeAutoSpeakerDwellMs === "number" &&
      Number.isFinite(activeAutoSpeakerDwellMs) &&
      activeAutoSpeakerDwellMs > 0
        ? activeAutoSpeakerDwellMs
        : 0
    const isProtectedRole =
      activeSpeakerId !== null &&
      (activeSpeakerId === activePinnedParticipantId ||
        activeSpeakerId === activeSpotlightParticipantId ||
        activeSpeakerId === activePresenterParticipantId ||
        activeSpeakerId === activeHostParticipantId)
    const isActiveSpeakerSubscribed =
      activeSpeakerId !== null &&
      plan.some(
        (d) =>
          d.source === TRACK_SOURCE_CAMERA &&
          !d.isLocal &&
          d.participantId === activeSpeakerId &&
          d.subscribed === true,
      )
    if (
      dwellMs > 0 &&
      (hasGatingParams || policy.egressProfile === EGRESS_PROFILE_STANDARD) &&
      isActiveSpeakerSubscribed &&
      !isProtectedRole
    ) {
      const existingExpireAt = speakerDwellRef.current.get(activeSpeakerId)
      if (!(existingExpireAt > now)) {
        speakerDwellRef.current.set(activeSpeakerId, now + dwellMs)
      }
    }

    if (dwellTimerRef.current !== null) {
      clearTimeout(dwellTimerRef.current)
      dwellTimerRef.current = null
    }
    let earliestExpireAt = Infinity
    speakerDwellRef.current.forEach((expireAt) => {
      if (expireAt > now && expireAt < earliestExpireAt) {
        earliestExpireAt = expireAt
      }
    })
    if (Number.isFinite(earliestExpireAt)) {
      const delay = Math.max(0, earliestExpireAt - now)
      dwellTimerRef.current = setTimeout(() => {
        dwellTimerRef.current = null
        dwellBypassSignatureRef.current = true
        reconcileSubscriptionsRef.current?.()
      }, delay)
    }
  }, [updatePausedState, clearResumeWaves])

  useLayoutEffect(() => {
    reconcileSubscriptionsRef.current = reconcileSubscriptions
  }, [reconcileSubscriptions])

  const subscribeDownlink = useCallback(
    (onStoreChange) => {
      if (!room) return () => {}

      const events = [
        RoomEvent.ConnectionQualityChanged,
        RoomEvent.Connected,
        RoomEvent.Reconnected,
        RoomEvent.Disconnected,
      ]
      const handleChange = () => onStoreChange()

      events.forEach((event) => room.on(event, handleChange))
      return () => {
        events.forEach((event) => room.off(event, handleChange))
      }
    },
    [room],
  )

  const isDownlinkConstrained = useSyncExternalStore(subscribeDownlink, () =>
    isDownlinkQualityConstrained(room),
  )

  useEffect(() => {
    reconcileSubscriptions()
  }, [
    room,
    egressProfile,
    highQuality,
    pinnedParticipantId,
    primaryParticipantId,
    tabHiddenPaused,
    visibleParticipantIds,
    spotlightParticipantId,
    isStripCollapsed,
    hostParticipantId,
    presenterParticipantId,
    raisedHandIds,
    isDataSaver,
    isLowPower,
    isInAppPiP,
    isNativePiP,
    autoSpeakerDwellMs,
    enforceRoomSizeGuard,
    reconcileSubscriptions,
  ])

  useEffect(() => {
    if (!room) return undefined

    const events = [
      RoomEvent.Connected,
      RoomEvent.Reconnected,
      RoomEvent.ConnectionStateChanged,
      RoomEvent.SignalConnected,
      RoomEvent.RoomMoved,
      RoomEvent.ParticipantConnected,
      RoomEvent.ParticipantDisconnected,
      RoomEvent.TrackPublished,
      RoomEvent.TrackUnpublished,
      RoomEvent.TrackSubscribed,
      RoomEvent.TrackUnsubscribed,
      RoomEvent.ActiveSpeakersChanged,
      RoomEvent.ConnectionQualityChanged,
    ]

    events.forEach((event) => room.on(event, reconcileSubscriptions))

    return () => {
      events.forEach((event) => room.off(event, reconcileSubscriptions))
    }
  }, [room, reconcileSubscriptions])

  // Pause remote video tracks after the tab stays hidden for hiddenTabPauseMs,
  // keeping audio running, and restore immediately when the tab becomes visible.
  useEffect(() => {
    if (typeof document === "undefined") return undefined

    const clearHiddenTimer = () => {
      if (hiddenTimerRef.current !== null) {
        clearTimeout(hiddenTimerRef.current)
        hiddenTimerRef.current = null
      }
    }

    const startHiddenTimer = () => {
      clearHiddenTimer()
      const delay =
        typeof hiddenTabPauseMs === "number" && hiddenTabPauseMs >= 0
          ? hiddenTabPauseMs
          : 7000
      hiddenTimerRef.current = setTimeout(() => {
        hiddenTimerRef.current = null
        setTabHiddenPaused(true)
      }, delay)
    }

    // WHY (2026-12-31 / ADR-0025): Native Document PiP renders remote video
    // live while the main meeting tab is backgrounded, so pause exemption must
    // stay active until PiP closes.
    if (isNativePiP) {
      clearHiddenTimer()
    } else if (document.visibilityState === "hidden") {
      startHiddenTimer()
    }

    const handleVisibilityChange = () => {
      if (document.visibilityState === "hidden") {
        if (isNativePiP) {
          clearHiddenTimer()
          return
        }
        startHiddenTimer()
      } else {
        clearHiddenTimer()
        setTabHiddenPaused((prev) => (prev ? false : prev))
      }
    }

    document.addEventListener("visibilitychange", handleVisibilityChange)
    return () => {
      document.removeEventListener("visibilitychange", handleVisibilityChange)
      clearHiddenTimer()
    }
  }, [hiddenTabPauseMs, isNativePiP])

  // Dev-only QA handle: __catspeakSimulateScenario("subscriber-bandwidth", bps)
  useEffect(() => {
    if (!import.meta.env.DEV || typeof room?.simulateScenario !== "function") {
      return undefined
    }

    window.__catspeakSimulateScenario = (scenario, arg) =>
      room.simulateScenario(scenario, arg)

    return () => {
      delete window.__catspeakSimulateScenario
    }
  }, [room])

  return useMemo(
    () => ({
      isDownlinkConstrained,
      tabHiddenPaused,
      subscriberPausedCountRef,
      pausedCameraIds: pausedCameraIdSet,
      pauseReason: pausedState.pauseReason,
    }),
    [
      isDownlinkConstrained,
      tabHiddenPaused,
      pausedCameraIdSet,
      pausedState.pauseReason,
    ],
  )
}

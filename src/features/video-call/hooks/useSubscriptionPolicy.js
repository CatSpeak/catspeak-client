import { useEffect, useRef, useState } from "react"
import { RoomEvent, Track, TrackPublication, VideoQuality } from "livekit-client"

import {
  CONNECTION_QUALITY_LOST,
  CONNECTION_QUALITY_POOR,
  TRACK_SOURCE_SCREEN_SHARE,
  VIDEO_QUALITY_HIGH,
  VIDEO_QUALITY_LOW,
  VIDEO_QUALITY_MEDIUM,
  normalizeConnectionQuality,
  resolveCallPolicy,
  resolveEffectiveSubscriptionPlan,
  resolveSubscriptionPlan,
} from "@/features/video-call/utils/callPolicy"

const VIDEO_QUALITY_VALUES = {
  [VIDEO_QUALITY_LOW]: VideoQuality.LOW,
  [VIDEO_QUALITY_MEDIUM]: VideoQuality.MEDIUM,
  [VIDEO_QUALITY_HIGH]: VideoQuality.HIGH,
  [VideoQuality.LOW]: VideoQuality.LOW,
  [VideoQuality.MEDIUM]: VideoQuality.MEDIUM,
  [VideoQuality.HIGH]: VideoQuality.HIGH,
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
}) => {
  const [revision, setRevision] = useState(0)
  const [tabHiddenPaused, setTabHiddenPaused] = useState(false)
  const hiddenTimerRef = useRef(null)

  useEffect(() => {
    if (!room) return undefined

    const handleChange = () => setRevision((value) => value + 1)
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

    events.forEach((event) => room.on(event, handleChange))

    return () => {
      events.forEach((event) => room.off(event, handleChange))
    }
  }, [room])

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

    const handleVisibilityChange = () => {
      if (document.visibilityState === "hidden") {
        clearHiddenTimer()
        const delay =
          typeof hiddenTabPauseMs === "number" && hiddenTabPauseMs >= 0
            ? hiddenTabPauseMs
            : 7000
        hiddenTimerRef.current = setTimeout(() => {
          hiddenTimerRef.current = null
          setTabHiddenPaused(true)
        }, delay)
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
  }, [hiddenTabPauseMs])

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

  useEffect(() => {
    if (!room) return

    const policy = resolveCallPolicy(egressProfile, highQuality)

    const publications = []
    const publicationBySid = new Map()

    room.remoteParticipants.forEach((participant) => {
      participant.trackPublications.forEach((publication) => {
        if (publication.kind !== Track.Kind.Video) return

        publications.push({
          trackSid: publication.trackSid,
          participantId: participant.identity,
          source: publication.source,
          isLocal: false,
        })
        publicationBySid.set(publication.trackSid, publication)
      })
    })

    if (tabHiddenPaused) {
      publicationBySid.forEach((publication) => {
        if (!publication?.setSubscribed) return
        const isUnsubscribed =
          publication.subscriptionStatus ===
          TrackPublication.SubscriptionStatus.Unsubscribed
        if (!isUnsubscribed) {
          publication.setSubscribed(false)
        }
      })
      return
    }

    const activeSpeaker = room.activeSpeakers.find(
      (participant) => !participant.isLocal,
    )

    const hasActiveScreenShare = publications.some(
      (pub) => pub.source === TRACK_SOURCE_SCREEN_SHARE,
    )

    const basePlan = resolveSubscriptionPlan(
      publications,
      activeSpeaker?.identity ?? null,
      pinnedParticipantId,
      policy.subscribe.maxVideoTiles,
      policy.egressProfile,
      {
        primaryParticipantId,
        hasActiveScreenShare,
      },
    )

    const plan = resolveEffectiveSubscriptionPlan(
      room.localParticipant?.connectionQuality,
      basePlan,
    )

    plan.forEach((decision) => {
      const publication = publicationBySid.get(decision.trackSid)
      if (!publication?.setSubscribed) return

      const isUnsubscribed =
        publication.subscriptionStatus ===
        TrackPublication.SubscriptionStatus.Unsubscribed

      if (decision.subscribed === isUnsubscribed) {
        publication.setSubscribed(decision.subscribed)
      }

      if (!decision.subscribed) return

      const quality = VIDEO_QUALITY_VALUES[decision.quality]
      if (quality !== undefined) {
        // Explicitly pin resolved qualities (including HIGH for the healthy
        // 2-layer VP8 screen share on HiDPI displays) instead of resetting to
        // adaptive.
        if (publication.videoQuality !== quality) {
          publication.setVideoQuality(quality)
        }
      } else if (publication.videoQuality !== VideoQuality.HIGH) {
        publication.setVideoQuality(undefined)
      }
    })
  }, [
    room,
    egressProfile,
    highQuality,
    pinnedParticipantId,
    primaryParticipantId,
    tabHiddenPaused,
    revision,
  ])

  const normalizedQuality = normalizeConnectionQuality(
    room?.localParticipant?.connectionQuality,
  )
  const isDownlinkConstrained =
    normalizedQuality === CONNECTION_QUALITY_POOR ||
    normalizedQuality === CONNECTION_QUALITY_LOST

  return {
    isDownlinkConstrained,
    tabHiddenPaused,
  }
}

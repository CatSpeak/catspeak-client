import { useEffect, useState } from "react"
import { RoomEvent, Track, TrackPublication, VideoQuality } from "livekit-client"

import {
  VIDEO_QUALITY_LOW,
  resolveCallPolicy,
  resolveEffectiveSubscriptionPlan,
  resolveSubscriptionPlan,
} from "@/features/video-call/utils/callPolicy"

const VIDEO_QUALITY_VALUES = {
  [VIDEO_QUALITY_LOW]: VideoQuality.LOW,
}

/**
 * Applies the egress subscription policy to remote video publications.
 *
 * - "standard" (foreign) participants keep at most 2 remote camera tiles
 *   (pinned + active speaker) at LOW and receive screen share at LOW
 *   (720p@8fps@700k simulcast layer).
 * - "full" participants stay subscribed to every tile; when total remote
 *   cameras exceed FULL_GRID_LOW_QUALITY_THRESHOLD (6), non-essential remote
 *   cameras are capped to LOW while active speaker, pinned camera, and screen
 *   share remain on adaptiveStream auto (quality: undefined).
 *
 * Audio publications and the local self-view are never touched. Remote video
 * tracks are managed exclusively via setSubscribed / setVideoQuality — never
 * setEnabled(false/true), which would disable LiveKit's adaptiveStream pausing.
 *
 * Independently of the egress profile, the local participant's connection
 * quality degrades every remote video subscription: POOR drops non-essential
 * tiles and lowers remaining essentials (including screen share) to LOW, LOST
 * switches to audio-only, and both recover automatically once quality improves.
 */
export const useSubscriptionPolicy = ({
  room,
  egressProfile,
  highQuality,
  pinnedParticipantId,
}) => {
  const [revision, setRevision] = useState(0)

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

    const activeSpeaker = room.activeSpeakers?.find(
      (participant) => !participant.isLocal,
    )

    const basePlan = resolveSubscriptionPlan(
      publications,
      activeSpeaker?.identity ?? null,
      pinnedParticipantId,
      policy.subscribe.maxVideoTiles,
      policy.egressProfile,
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
      if (typeof publication.setVideoQuality !== "function") return

      const quality = VIDEO_QUALITY_VALUES[decision.quality]
      if (quality !== undefined) {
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
    revision,
  ])
}

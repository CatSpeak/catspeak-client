import { useEffect, useMemo, useRef } from "react"
import { MicOff, Monitor, Presentation, User } from "lucide-react"

import AnnotationCanvas from "@/features/video-call/components/annotation/AnnotationCanvas"
import { sanitizeSlideImageSrc } from "@/store/api/presentationApi"

const MAX_STRIP_PARTICIPANTS = 5
const MAX_GRID_PARTICIPANTS = 9

function RemoteVideoTrack({ track, videoRef = null, className = "" }) {
  const internalRef = useRef(null)
  const targetRef = videoRef ?? internalRef

  useEffect(() => {
    const element = targetRef.current
    if (!element || !track) return undefined

    track.attach(element)
    return () => {
      track.detach(element)
    }
  }, [track, targetRef])

  return (
    <video
      ref={targetRef}
      autoPlay
      playsInline
      muted
      className={className}
    />
  )
}

function ParticipantTile({ participant, isSpeaking, compact = false }) {
  const displayName = participant?.name || participant?.identity || "Guest"
  const initial = displayName.trim().charAt(0).toUpperCase() || "G"
  const hasVideo = Boolean(participant?.videoTrack && participant?.isCameraEnabled !== false)

  return (
    <div
      className={`relative overflow-hidden rounded-xl bg-slate-900 border ${
        isSpeaking
          ? "border-emerald-400 ring-2 ring-emerald-400/60"
          : "border-slate-800"
      } ${compact ? "h-full min-h-0 flex-1" : "h-full w-full"}`}
    >
      {hasVideo ? (
        <RemoteVideoTrack
          track={participant.videoTrack}
          className="h-full w-full object-cover"
        />
      ) : (
        <div className="flex h-full w-full items-center justify-center bg-slate-900">
          <div
            className={`flex items-center justify-center rounded-full bg-slate-800 font-semibold text-slate-200 ${
              compact ? "h-11 w-11 text-base" : "h-16 w-16 text-xl"
            }`}
          >
            {initial || <User className="h-6 w-6" />}
          </div>
        </div>
      )}

      <div className="pointer-events-none absolute inset-x-0 bottom-0 flex items-center justify-between gap-2 bg-gradient-to-t from-slate-950/90 via-slate-950/50 to-transparent px-2.5 py-1.5">
        <span className="truncate text-xs font-medium text-white">
          {displayName}
        </span>
        {participant?.isMicrophoneEnabled === false ? (
          <MicOff className="h-3.5 w-3.5 shrink-0 text-rose-400" />
        ) : null}
      </div>
    </div>
  )
}

function getGridClassName(count) {
  if (count <= 1) return "grid-cols-1 grid-rows-1"
  if (count === 2) return "grid-cols-2 grid-rows-1"
  if (count <= 4) return "grid-cols-2 grid-rows-2"
  if (count <= 6) return "grid-cols-3 grid-rows-2"
  return "grid-cols-3 grid-rows-3"
}

export default function EgressSpotlightStage({
  presentationState = null,
  pageUrl = null,
  pageDimensions = null,
  screenShareTrackRef = null,
  participants = [],
  activeSpeakerIds = [],
  annotationState = null,
  className = "",
}) {
  const stageContainerRef = useRef(null)
  const slideImgRef = useRef(null)
  const screenVideoRef = useRef(null)

  const speakerIdSet = useMemo(
    () => new Set(activeSpeakerIds ?? []),
    [activeSpeakerIds],
  )

  const sortedParticipants = useMemo(() => {
    if (!participants.length) return []
    const speaking = []
    const idle = []
    for (const participant of participants) {
      if (speakerIdSet.has(participant.identity)) {
        speaking.push(participant)
      } else {
        idle.push(participant)
      }
    }
    return [...speaking, ...idle]
  }, [participants, speakerIdSet])

  const safePageUrl = useMemo(() => sanitizeSlideImageSrc(pageUrl), [pageUrl])
  const hasPresentation = Boolean(presentationState?.presentationId)
  const screenTrack = screenShareTrackRef?.track ?? null
  const hasScreenShare = Boolean(!hasPresentation && screenTrack)
  const isSpotlight = hasPresentation || hasScreenShare

  if (isSpotlight) {
    const stripParticipants = sortedParticipants.slice(0, MAX_STRIP_PARTICIPANTS)
    const hiddenCount = Math.max(0, sortedParticipants.length - stripParticipants.length)

    return (
      <div
        className={`flex h-full w-full gap-3 bg-slate-950 p-3 text-white overflow-hidden ${className}`}
      >
        <div
          ref={stageContainerRef}
          className="relative flex flex-[4] min-w-0 h-full items-center justify-center overflow-hidden rounded-xl border border-slate-800 bg-slate-900"
        >
          {hasPresentation ? (
            safePageUrl ? (
              <img
                ref={slideImgRef}
                src={safePageUrl}
                alt={`Presentation slide ${presentationState?.currentPage ?? 1}`}
                className="max-h-full max-w-full select-none object-contain"
                draggable={false}
              />
            ) : (
              <div className="flex flex-col items-center gap-2 text-slate-400">
                <Presentation className="h-8 w-8" />
                <span className="text-sm font-medium">
                  Slide {presentationState?.currentPage ?? 1}
                  {presentationState?.pageCount
                    ? ` / ${presentationState.pageCount}`
                    : ""}
                </span>
              </div>
            )
          ) : (
            <RemoteVideoTrack
              track={screenTrack}
              videoRef={screenVideoRef}
              className="h-full w-full object-contain"
            />
          )}

          <AnnotationCanvas
            containerRef={stageContainerRef}
            videoRef={hasPresentation ? null : screenVideoRef}
            mediaRef={hasPresentation ? slideImgRef : null}
            mediaNaturalSize={hasPresentation ? pageDimensions : null}
            items={annotationState?.items ?? []}
            liveStrokes={annotationState?.liveStrokes ?? []}
            draftShape={annotationState?.draftShape ?? null}
            lasers={annotationState?.lasers ?? []}
            readOnly={true}
            isLowPower={false}
            canAnnotate={false}
            showAuthorPills={true}
          />

          <div className="pointer-events-none absolute left-3 top-3 flex items-center gap-1.5 rounded-full bg-slate-950/75 px-2.5 py-1 text-xs font-medium text-slate-200 backdrop-blur-sm">
            {hasPresentation ? (
              <>
                <Presentation className="h-3.5 w-3.5 text-sky-400" />
                <span>
                  {presentationState?.currentPage ?? 1}
                  {presentationState?.pageCount
                    ? ` / ${presentationState.pageCount}`
                    : ""}
                </span>
              </>
            ) : (
              <>
                <Monitor className="h-3.5 w-3.5 text-emerald-400" />
                <span>Screen</span>
              </>
            )}
          </div>
        </div>

        {stripParticipants.length > 0 ? (
          <div className="flex h-full w-[220px] shrink-0 flex-col gap-2 overflow-hidden">
            {stripParticipants.map((participant) => (
              <ParticipantTile
                key={participant.identity}
                participant={participant}
                isSpeaking={speakerIdSet.has(participant.identity)}
                compact
              />
            ))}
            {hiddenCount > 0 ? (
              <div className="shrink-0 rounded-lg bg-slate-900 px-2.5 py-1 text-center text-xs text-slate-400">
                +{hiddenCount} more
              </div>
            ) : null}
          </div>
        ) : null}
      </div>
    )
  }

  const gridParticipants = sortedParticipants.slice(0, MAX_GRID_PARTICIPANTS)
  if (gridParticipants.length === 0) {
    return (
      <div
        className={`flex h-full w-full items-center justify-center bg-slate-950 text-slate-400 ${className}`}
      >
        <span className="text-sm font-medium">Waiting for participants...</span>
      </div>
    )
  }

  return (
    <div
      className={`grid h-full w-full gap-3 bg-slate-950 p-3 text-white ${getGridClassName(
        gridParticipants.length,
      )} ${className}`}
    >
      {gridParticipants.map((participant) => (
        <ParticipantTile
          key={participant.identity}
          participant={participant}
          isSpeaking={speakerIdSet.has(participant.identity)}
        />
      ))}
    </div>
  )
}

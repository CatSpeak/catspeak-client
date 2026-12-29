import { useCallback, useContext, useEffect, useMemo, useState } from "react"

import { useGlobalVideoCall as useVideoCallContext } from "@/features/video-call/context/GlobalVideoCallProvider"
import {
  VideoTilePinContext,
  useActiveSpeakerIds,
} from "@/features/video-call/context/videoCallContext"
import {
  JAMBOARD_SPOTLIGHT_TYPE,
  useSpotlight,
} from "@/features/video-call/hooks/useSpotlight"
import { useGame } from "@/features/games/context/GameContext"
import { parseMetadata } from "@/features/video-call/hooks/useParticipantList"
import {
  LARGE_ROOM_THRESHOLD,
  resolveEffectiveLayoutMode,
} from "@/features/video-call/utils/layoutConfig"
import SpotlightLayout from "./layouts/SpotlightLayout"
import NormalVideoLayout from "./layouts/NormalVideoLayout"
import PiPLayout from "./layouts/PiPLayout"

const GAME_SPOTLIGHT_ITEM = Object.freeze({ type: "game" })
const NOOP = () => {}

/**
 * Renders a responsive grid of VideoTile and ScreenShareTile components.
 * Supports clicking any tile to elevate it into a Spotlight, moving others
 * to a sidebar (desktop) or bottom scroll row (mobile).
 *
 * layoutMode from context:
 *  - "auto"      → stage-first on screen share / >25 rooms, PiP for 2, grid otherwise
 *  - "grid"      → always NormalVideoLayout unless user manually expands a screen share
 *  - "spotlight" → PiPLayout
 *  - "sidebar"   → SpotlightLayout when >1 item, else NormalVideoLayout
 */
const VideoGrid = () => {
  const {
    participants,
    screenShareTracks,
    layoutMode,
    maxTiles,
    hideEmptyTiles,
    room,
    isJamboardOpen = false,
    isJamboardMinimized = false,
    jamboard = null,
  } = useVideoCallContext()
  const pinContext = useContext(VideoTilePinContext)
  const pinnedParticipantId = pinContext?.pinnedParticipantId ?? null
  const activeSpeakerIds = useActiveSpeakerIds()
  const { gameState, gameType } = useGame()
  const isGameActive = gameState !== "idle" && !!gameType

  // Per-session only — never persisted to localStorage.
  const [isStripCollapsed, setIsStripCollapsed] = useState(false)
  const [gridExpandedScreenShare, setGridExpandedScreenShare] = useState(false)

  const onToggleStripCollapsed = useCallback(() => {
    setIsStripCollapsed((prev) => !prev)
  }, [])

  const { spotlightItem, handleTileClick } = useSpotlight(
    screenShareTracks,
    participants,
    {
      layoutMode,
      isJamboardOpen,
      isJamboardMinimized,
      onExpandJamboard: jamboard?.expandJamboard,
    },
  )

  const hasScreenShare = (screenShareTracks?.length || 0) > 0

  useEffect(() => {
    if ((screenShareTracks?.length || 0) === 0) {
      Promise.resolve().then(() => setGridExpandedScreenShare(false))
    }
  }, [screenShareTracks?.length])

  const filteredParticipants = useMemo(
    () =>
      hideEmptyTiles
        ? (participants || []).filter((p) => p.isLocal || p.isCameraEnabled)
        : participants || [],
    [hideEmptyTiles, participants],
  )

  const totalItems =
    (screenShareTracks?.length || 0) + filteredParticipants.length

  const activeSpeakerName = useMemo(() => {
    if (!Array.isArray(participants) || participants.length === 0) return null
    const speakerIds = Array.isArray(activeSpeakerIds) ? activeSpeakerIds : []
    for (const speakerId of speakerIds) {
      const match = participants.find(
        (p) => !p.isLocal && String(p.identity) === String(speakerId),
      )
      if (match) {
        return match.displayName || match.name || match.identity || null
      }
    }
    const speakingRemote = participants.find((p) => !p.isLocal && p.isSpeaking)
    if (speakingRemote) {
      return (
        speakingRemote.displayName ||
        speakingRemote.name ||
        speakingRemote.identity ||
        null
      )
    }
    return null
  }, [activeSpeakerIds, participants])

  // Build a default spotlight item for forced/stage-first layouts
  const getDefaultSpotlightItem = () => {
    if (hasScreenShare) {
      return { type: "screen", trackRef: screenShareTracks[0] }
    }
    if (filteredParticipants.length === 0) return null

    const isLargeAutoStage =
      (layoutMode === "auto" || !layoutMode) &&
      totalItems > LARGE_ROOM_THRESHOLD

    if (isLargeAutoStage) {
      if (pinnedParticipantId != null) {
        const pinned = filteredParticipants.find(
          (p) => String(p.identity) === String(pinnedParticipantId),
        )
        if (pinned) {
          return { type: "video", participant: pinned }
        }
      }

      const hostId = room?.creatorId ?? room?.teacherId ?? room?.instructorId
      const hostParticipant =
        hostId != null
          ? filteredParticipants.find((p) => {
              const accId = parseMetadata(p.metadata)?.accountId ?? p.identity
              return accId != null && String(accId) === String(hostId)
            })
          : filteredParticipants.find((p) => {
              const meta = parseMetadata(p.metadata)
              return meta?.isHost === true || meta?.role === "Host"
            })
      if (hostParticipant) {
        return { type: "video", participant: hostParticipant }
      }

      const speakerIds = Array.isArray(activeSpeakerIds) ? activeSpeakerIds : []
      for (const speakerId of speakerIds) {
        const speaker = filteredParticipants.find(
          (p) => !p.isLocal && String(p.identity) === String(speakerId),
        )
        if (speaker) {
          return { type: "video", participant: speaker }
        }
      }
      const speakingRemote = filteredParticipants.find(
        (p) => !p.isLocal && p.isSpeaking,
      )
      if (speakingRemote) {
        return { type: "video", participant: speakingRemote }
      }
    }

    return { type: "video", participant: filteredParticipants[0] }
  }

  const handleSpotlightTileClick = useCallback(
    (item) => {
      handleTileClick(item)
    },
    [handleTileClick],
  )

  const handleGridExpandedTileClick = useCallback(
    (item) => {
      if (
        item?.type === "screen" &&
        item.trackRef?.publication?.trackSid ===
          screenShareTracks?.[0]?.publication?.trackSid
      ) {
        setGridExpandedScreenShare(false)
        return
      }
      handleTileClick(item)
    },
    [handleTileClick, screenShareTracks],
  )

  // ── Khi Game đang chạy: Tự động dùng SpotlightLayout để nhúng Game vào ô chính (trái) ──
  if (isGameActive) {
    return (
      <SpotlightLayout
        spotlightItem={GAME_SPOTLIGHT_ITEM}
        screenShareTracks={screenShareTracks}
        participants={filteredParticipants}
        handleTileClick={NOOP}
        totalItems={totalItems}
        isGameActive={true}
        isStripCollapsed={isStripCollapsed}
        onToggleStripCollapsed={onToggleStripCollapsed}
        activeSpeakerName={activeSpeakerName}
      />
    )
  }

  // ── Khi Jamboard đang mở và không thu nhỏ: luôn hiển thị SpotlightLayout ──
  if (isJamboardOpen && !isJamboardMinimized) {
    return (
      <SpotlightLayout
        spotlightItem={spotlightItem || { type: JAMBOARD_SPOTLIGHT_TYPE }}
        screenShareTracks={screenShareTracks}
        participants={filteredParticipants}
        handleTileClick={handleSpotlightTileClick}
        totalItems={totalItems}
        isStripCollapsed={isStripCollapsed}
        onToggleStripCollapsed={onToggleStripCollapsed}
        activeSpeakerName={activeSpeakerName}
      />
    )
  }

  // ── Explicit "grid" mode: NEVER auto-hijacked by screen share ──
  if (layoutMode === "grid") {
    if (hasScreenShare && gridExpandedScreenShare) {
      return (
        <SpotlightLayout
          spotlightItem={{ type: "screen", trackRef: screenShareTracks[0] }}
          screenShareTracks={screenShareTracks}
          participants={filteredParticipants}
          handleTileClick={handleGridExpandedTileClick}
          totalItems={totalItems}
          isStripCollapsed={isStripCollapsed}
          onToggleStripCollapsed={onToggleStripCollapsed}
          activeSpeakerName={activeSpeakerName}
        />
      )
    }

    return (
      <NormalVideoLayout
        screenShareTracks={screenShareTracks}
        participants={filteredParticipants}
        handleTileClick={NOOP}
        totalItems={totalItems}
        maxTiles={maxTiles}
        onExpandScreenShare={
          hasScreenShare ? () => setGridExpandedScreenShare(true) : undefined
        }
      />
    )
  }

  const effectiveMode = resolveEffectiveLayoutMode({
    layoutMode,
    totalItems,
    hasScreenShare,
    isGameActive,
  })

  if (effectiveMode === "pip") {
    return (
      <PiPLayout
        spotlightItem={spotlightItem || getDefaultSpotlightItem()}
        screenShareTracks={screenShareTracks}
        participants={filteredParticipants}
        handleTileClick={handleSpotlightTileClick}
      />
    )
  }

  if (effectiveMode === "spotlight" || (spotlightItem && totalItems > 1)) {
    if (totalItems > 1 || hasScreenShare) {
      return (
        <SpotlightLayout
          spotlightItem={spotlightItem || getDefaultSpotlightItem()}
          screenShareTracks={screenShareTracks}
          participants={filteredParticipants}
          handleTileClick={handleSpotlightTileClick}
          totalItems={totalItems}
          isStripCollapsed={isStripCollapsed}
          onToggleStripCollapsed={onToggleStripCollapsed}
          activeSpeakerName={activeSpeakerName}
        />
      )
    }
  }

  return (
    <NormalVideoLayout
      screenShareTracks={screenShareTracks}
      participants={filteredParticipants}
      handleTileClick={handleTileClick}
      totalItems={totalItems}
      maxTiles={maxTiles}
    />
  )
}

export default VideoGrid

import { useCallback, useEffect } from "react"

import { useGlobalVideoCall as useVideoCallContext } from "@/features/video-call/context/GlobalVideoCallProvider"
import { useSpotlight } from "@/features/video-call/hooks/useSpotlight"
import { useGame } from "@/features/games/context/GameContext"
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
 *  - "auto"      → original behavior (spotlight on click / screen share)
 *  - "grid"      → always NormalVideoLayout
 *  - "spotlight"  → PiPLayout (for 2 items) or full-screen first participant
 *  - "sidebar"   → always SpotlightLayout with first item as spotlight
 */
const VideoGrid = () => {
  const { participants, screenShareTracks, layoutMode, maxTiles, hideEmptyTiles, setPinnedParticipantId } = useVideoCallContext()
  const { gameState, gameType } = useGame()
  const isGameActive = gameState !== "idle" && !!gameType

  const { spotlightItem, handleTileClick } = useSpotlight(
    screenShareTracks,
    participants,
  )

  useEffect(() => {
    if (!setPinnedParticipantId) return

    setPinnedParticipantId(
      spotlightItem?.type === "video"
        ? (spotlightItem.participant?.identity ?? null)
        : null,
    )
  }, [spotlightItem, setPinnedParticipantId])

  const filteredParticipants = hideEmptyTiles
    ? participants.filter((p) => p.isLocal || p.isCameraEnabled)
    : participants

  const totalItems = (screenShareTracks?.length || 0) + (filteredParticipants?.length || 0)

  // Build a default spotlight item for forced layouts (sidebar/spotlight)
  const getDefaultSpotlightItem = () => {
    // Prefer screen share as spotlight
    if (screenShareTracks?.length > 0) {
      return { type: "screen", trackRef: screenShareTracks[0] }
    }
    // Otherwise use the first participant
    if (filteredParticipants?.length > 0) {
      return { type: "video", participant: filteredParticipants[0] }
    }
    return null
  }

  const handleSpotlightTileClick = useCallback(
    (item) => {
      handleTileClick(item)
    },
    [handleTileClick],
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
      />
    )
  }

  // ── "spotlight" mode: PiPLayout ──
  if (layoutMode === "spotlight") {
    const forcedSpotlight = spotlightItem || getDefaultSpotlightItem()
    return (
      <PiPLayout
        spotlightItem={forcedSpotlight}
        screenShareTracks={screenShareTracks}
        participants={filteredParticipants}
        handleTileClick={handleSpotlightTileClick}
      />
    )
  }

  // ── "sidebar" mode: always SpotlightLayout ──
  if (layoutMode === "sidebar") {
    const forcedSpotlight = spotlightItem || getDefaultSpotlightItem()

    if (forcedSpotlight && totalItems > 1) {
      return (
        <SpotlightLayout
          spotlightItem={forcedSpotlight}
          screenShareTracks={screenShareTracks}
          participants={filteredParticipants}
          handleTileClick={handleSpotlightTileClick}
          totalItems={totalItems}
        />
      )
    }

    // Fallback for 1 item: just show the normal layout
    return (
      <NormalVideoLayout
        screenShareTracks={screenShareTracks}
        participants={filteredParticipants}
        handleTileClick={handleSpotlightTileClick}
        totalItems={totalItems}
        maxTiles={maxTiles}
      />
    )
  }

  // ── "grid" mode or "auto" mode: ──
  // If an item is spotlighted (screen share active or user pinned a tile):
  if (spotlightItem) {
    if (layoutMode === "auto" && totalItems === 2) {
      return (
        <PiPLayout
          spotlightItem={spotlightItem}
          screenShareTracks={screenShareTracks}
          participants={filteredParticipants}
          handleTileClick={handleSpotlightTileClick}
        />
      )
    }

    return (
      <SpotlightLayout
        spotlightItem={spotlightItem}
        screenShareTracks={screenShareTracks}
        participants={filteredParticipants}
        handleTileClick={handleSpotlightTileClick}
        totalItems={totalItems}
      />
    )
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

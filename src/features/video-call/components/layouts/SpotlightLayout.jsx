import React, { useCallback, useMemo } from "react"
import {
  AnimatePresence,
  motion as Motion,
  useReducedMotion,
} from "framer-motion"
import ScreenShareTile from "../ScreenShareTile"
import VideoTile from "../VideoTile"
import GameTile from "../GameTile"
import OverflowTile from "../OverflowTile"
import { useGame } from "@/features/games/context/GameContext"
import { useGridParticipants } from "@/features/video-call/hooks/useGridParticipants"
import { useMediaQuery } from "@/shared/hooks/useMediaQuery"
import { M3_MOTION } from "@/shared/constants/motion"

// Identifier cho spotlight item = game. Dùng string literal để track ở redux/video state.
export const GAME_SPOTLIGHT_TYPE = "game"

const SpotlightLayout = ({
  spotlightItem,
  screenShareTracks,
  participants,
  handleTileClick,
  totalItems,
}) => {
  const { gameState, gameType } = useGame()
  const isGameActive = gameState !== "idle" && !!gameType
  const prefersReducedMotion = useReducedMotion()
  const isLowCore =
    typeof navigator !== "undefined" &&
    typeof navigator.hardwareConcurrency === "number" &&
    navigator.hardwareConcurrency > 0 &&
    navigator.hardwareConcurrency <= 4
  const enableLayoutAnim =
    !prefersReducedMotion && (totalItems ?? 0) < 4 && !isLowCore

  const tileTransition = prefersReducedMotion
    ? { duration: 0 }
    : {
        layout: M3_MOTION.standard.spatial.fast,
        scale: M3_MOTION.standard.effects.default,
        opacity: M3_MOTION.standard.effects.fast,
      }

  const isSpotlightGame =
    isGameActive && spotlightItem?.type === GAME_SPOTLIGHT_TYPE

  // Filter sidebar items
  const sidebarScreenShares = useMemo(() => {
    if (isSpotlightGame) return screenShareTracks ?? []
    return (screenShareTracks ?? []).filter((trackRef) => {
      if (spotlightItem?.type !== "screen") return true
      return (
        trackRef.publication?.trackSid !==
        spotlightItem.trackRef?.publication?.trackSid
      )
    })
  }, [isSpotlightGame, screenShareTracks, spotlightItem])

  const sidebarParticipants = useMemo(() => {
    if (isSpotlightGame || spotlightItem?.type === "screen") {
      return participants ?? []
    }
    if (spotlightItem?.type === "video") {
      return (participants ?? []).filter(
        (p) => p.identity !== spotlightItem?.participant?.identity,
      )
    }
    return participants ?? []
  }, [isSpotlightGame, participants, spotlightItem])

  const showGameInSidebar = isGameActive && !isSpotlightGame

  // Combine sidebar items into single array for useGridParticipants
  const sidebarAllItems = useMemo(() => {
    const list = []
    if (showGameInSidebar) {
      list.push({ type: GAME_SPOTLIGHT_TYPE, key: GAME_SPOTLIGHT_TYPE })
    }
    sidebarScreenShares.forEach((t) => {
      list.push({
        type: "screen",
        data: t,
        key: `screen-${t.publication?.trackSid || t.participant?.identity}`,
      })
    })
    sidebarParticipants.forEach((p) => {
      list.push({
        type: "video",
        data: p,
        key: `video-${p.identity}`,
      })
    })
    return list
  }, [showGameInSidebar, sidebarScreenShares, sidebarParticipants])

  // Limit sidebar items: max 3 tiles when stacked horizontally (<1280px) so
  // names stay readable instead of getting squeezed into ~115px tiles; max 5
  // in the vertical sidebar on desktop (>=1280px).
  const isXl = useMediaQuery("(min-width: 1280px)")
  const { visibleItems, overflowItems, overflowCount } = useGridParticipants(
    sidebarAllItems,
    isXl ? 5 : 3,
  )

  const hasSidebarItems = sidebarAllItems.length > 0

  const sidebarVideoClickHandlers = useMemo(() => {
    if (isGameActive || typeof handleTileClick !== "function") return new Map()
    const map = new Map()
    for (const item of visibleItems) {
      if (item.type === "video" && item.data?.identity) {
        map.set(item.data.identity, () =>
          handleTileClick({ type: "video", participant: item.data }),
        )
      }
    }
    return map
  }, [isGameActive, handleTileClick, visibleItems])

  const sidebarScreenClickHandlers = useMemo(() => {
    if (isGameActive || typeof handleTileClick !== "function") return new Map()
    const map = new Map()
    for (const item of visibleItems) {
      if (item.type === "screen") {
        map.set(item.key, () =>
          handleTileClick({ type: "screen", trackRef: item.data }),
        )
      }
    }
    return map
  }, [isGameActive, handleTileClick, visibleItems])

  const handleGameTileClick = useCallback(() => {
    if (typeof handleTileClick !== "function") return
    handleTileClick({ type: GAME_SPOTLIGHT_TYPE })
  }, [handleTileClick])

  const handleSpotlightClick = useCallback(() => {
    if (!spotlightItem || typeof handleTileClick !== "function") return
    handleTileClick(spotlightItem)
  }, [handleTileClick, spotlightItem])

  const renderSidebarItem = (item) => {
    if (item.type === GAME_SPOTLIGHT_TYPE) {
      return (
        <Motion.div
          key={item.key}
          layout={enableLayoutAnim}
          initial={prefersReducedMotion ? false : { opacity: 0, scale: 0.94 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={prefersReducedMotion ? undefined : { opacity: 0, scale: 0.94 }}
          transition={tileTransition}
          className="relative h-full w-full min-h-0 min-w-0"
        >
          <GameTile isMain={false} onClick={handleGameTileClick} />
        </Motion.div>
      )
    }

    if (item.type === "screen") {
      return (
        <Motion.div
          key={item.key}
          layout={enableLayoutAnim}
          initial={prefersReducedMotion ? false : { opacity: 0, scale: 0.94 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={prefersReducedMotion ? undefined : { opacity: 0, scale: 0.94 }}
          transition={tileTransition}
          className="relative h-full w-full min-h-0 min-w-0"
        >
          <ScreenShareTile
            trackRef={item.data}
            presenterDisplayName={
              item.data.participant?.name ||
              item.data.participant?.identity ||
              "Unknown"
            }
            isLocal={item.data.participant?.isLocal}
            readOnly
            onClick={sidebarScreenClickHandlers.get(item.key)}
          />
        </Motion.div>
      )
    }

    return (
      <Motion.div
        key={item.key}
        layout={enableLayoutAnim}
        initial={prefersReducedMotion ? false : { opacity: 0, scale: 0.94 }}
        animate={{ opacity: 1, scale: 1 }}
        exit={prefersReducedMotion ? undefined : { opacity: 0, scale: 0.94 }}
        transition={tileTransition}
        className="relative h-full w-full min-h-0 min-w-0"
      >
        <VideoTile
          participant={item.data}
          onClick={sidebarVideoClickHandlers.get(item.data.identity)}
        />
      </Motion.div>
    )
  }

  return (
    <div className="flex h-full w-full flex-col gap-2 xl:flex-row overflow-hidden p-0">
      {/* Main spotlight tile */}
      <Motion.div
        layout={enableLayoutAnim}
        transition={
          prefersReducedMotion
            ? { duration: 0 }
            : { layout: M3_MOTION.standard.spatial.fast }
        }
        className="flex-[3] xl:flex-[4] min-h-0 min-w-0 relative overflow-hidden rounded-xl"
      >
        {isSpotlightGame ? (
          <GameTile isMain={true} />
        ) : spotlightItem?.type === "screen" ? (
          <div className="h-full w-full">
            <ScreenShareTile
              trackRef={spotlightItem.trackRef}
              presenterDisplayName={
                spotlightItem.trackRef.participant?.name ||
                spotlightItem.trackRef.participant?.identity ||
                "Unknown"
              }
              isLocal={spotlightItem.trackRef.participant?.isLocal}
              readOnly={false}
              onClick={handleSpotlightClick}
            />
          </div>
        ) : spotlightItem?.participant ? (
          <div className="h-full w-full">
            <VideoTile
              participant={spotlightItem.participant}
              onClick={handleSpotlightClick}
            />
          </div>
        ) : isGameActive ? (
          <GameTile isMain={true} />
        ) : null}
      </Motion.div>

      {/* Sidebar: non-spotlighted tiles without scrollbars */}
      {hasSidebarItems && (
        <div
          className={`min-h-0 min-w-0 ${isGameActive ? "hidden xl:flex flex-1" : "flex flex-1"}`}
        >
          <div className="flex flex-1 gap-2 min-h-0 min-w-0 flex-row xl:flex-col overflow-hidden">
            <AnimatePresence initial={false} mode="popLayout">
              {visibleItems.map((item) => renderSidebarItem(item))}
              {overflowCount > 0 && (
                <Motion.div
                  key="overflow-tile"
                  layout={enableLayoutAnim}
                  initial={
                    prefersReducedMotion ? false : { opacity: 0, scale: 0.94 }
                  }
                  animate={{ opacity: 1, scale: 1 }}
                  exit={
                    prefersReducedMotion
                      ? undefined
                      : { opacity: 0, scale: 0.94 }
                  }
                  transition={tileTransition}
                  className="relative h-full w-full min-h-0 min-w-0 overflow-hidden rounded-xl"
                >
                  <OverflowTile
                    overflowItems={overflowItems}
                    overflowCount={overflowCount}
                  />
                </Motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
      )}
    </div>
  )
}

export default SpotlightLayout

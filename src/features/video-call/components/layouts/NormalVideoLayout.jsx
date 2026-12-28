import React, { useContext, useEffect, useMemo, useRef } from "react"
import {
  AnimatePresence,
  motion as Motion,
  useReducedMotion,
} from "framer-motion"
import ScreenShareTile from "../ScreenShareTile"
import VideoTile from "../VideoTile"
import OverflowTile from "../OverflowTile"
import { useGridParticipants } from "@/features/video-call/hooks/useGridParticipants"
import { VideoTilePinContext } from "@/features/video-call/context/videoCallContext"
import { useGlobalVideoCall } from "@/features/video-call/context/GlobalVideoCallProvider"
import { M3_MOTION } from "@/shared/constants/motion"

const NormalVideoLayout = ({
  screenShareTracks,
  participants,
  handleTileClick,
  totalItems,
  maxTiles,
  onExpandScreenShare = null,
}) => {
  const pinContext = useContext(VideoTilePinContext)
  const pinnedParticipantId = pinContext?.pinnedParticipantId ?? null
  const pausedCameraIds = pinContext?.pausedCameraIds ?? null
  const { reportLayoutSubscriptionState } = useGlobalVideoCall()

  const prefersReducedMotion = useReducedMotion()
  const isLowCore =
    typeof navigator !== "undefined" &&
    typeof navigator.hardwareConcurrency === "number" &&
    navigator.hardwareConcurrency > 0 &&
    navigator.hardwareConcurrency <= 4
  const enableLayoutAnim =
    !prefersReducedMotion && totalItems < 4 && !isLowCore

  const tileTransition = prefersReducedMotion
    ? { duration: 0 }
    : {
        layout: M3_MOTION.standard.spatial.fast,
        scale: M3_MOTION.standard.effects.default,
        opacity: M3_MOTION.standard.effects.fast,
      }

  const allItems = useMemo(
    () => [
      ...(screenShareTracks || []).map((t) => ({
        type: "screen",
        data: t,
        key: `screen-${t.publication?.trackSid || t.participant?.identity}`,
      })),
      ...(participants || []).map((p) => ({
        type: "video",
        data: p,
        key: `video-${p.identity}`,
      })),
    ],
    [screenShareTracks, participants],
  )

  const { visibleItems, overflowItems, overflowCount } = useGridParticipants(
    allItems,
    maxTiles,
    { pinnedParticipantId, pausedCameraIds },
  )

  const visibleParticipantIds = useMemo(() => {
    const seen = new Set()
    const ids = []
    for (const item of visibleItems) {
      if (
        item.type === "video" &&
        item.data &&
        !item.data.isLocal &&
        item.data.identity &&
        !seen.has(item.data.identity)
      ) {
        seen.add(item.data.identity)
        ids.push(item.data.identity)
      }
    }
    return ids
  }, [visibleItems])

  const visibleKey = visibleParticipantIds.join("\u0000")
  const lastReportedKeyRef = useRef(null)

  useEffect(() => {
    if (lastReportedKeyRef.current === visibleKey) return
    lastReportedKeyRef.current = visibleKey
    reportLayoutSubscriptionState?.({
      visibleParticipantIds,
      spotlightParticipantId: null,
      isStripCollapsed: false,
    })
  }, [reportLayoutSubscriptionState, visibleKey, visibleParticipantIds])

  const isClickable = totalItems >= 2
  const videoClickHandlers = useMemo(() => {
    if (!isClickable || typeof handleTileClick !== "function") return new Map()
    const map = new Map()
    for (const item of visibleItems) {
      if (item.type === "video" && item.data?.identity) {
        map.set(item.data.identity, () =>
          handleTileClick({ type: "video", participant: item.data }),
        )
      }
    }
    return map
  }, [isClickable, handleTileClick, visibleItems])

  const screenClickHandlers = useMemo(() => {
    if (!isClickable || typeof handleTileClick !== "function") return new Map()
    const map = new Map()
    for (const item of visibleItems) {
      if (item.type === "screen") {
        map.set(item.key, () =>
          handleTileClick({ type: "screen", trackRef: item.data }),
        )
      }
    }
    return map
  }, [isClickable, handleTileClick, visibleItems])

  const renderTile = (item, extraClass = "") => {
    if (item.type === "screen") {
      return (
        <Motion.div
          key={item.key}
          layout={enableLayoutAnim}
          initial={prefersReducedMotion ? false : { opacity: 0, scale: 0.94 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={prefersReducedMotion ? undefined : { opacity: 0, scale: 0.94 }}
          transition={tileTransition}
          className={`relative overflow-hidden rounded-xl ${extraClass}`}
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
            onClick={screenClickHandlers.get(item.key)}
            onExpandFocus={onExpandScreenShare}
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
        className={`relative overflow-hidden rounded-xl ${extraClass}`}
      >
        <VideoTile
          participant={item.data}
          onClick={videoClickHandlers.get(item.data.identity)}
        />
      </Motion.div>
    )
  }

  const displayCount = visibleItems.length + (overflowCount > 0 ? 1 : 0)

  const getGridClass = () => {
    if (displayCount <= 1) return "grid grid-cols-1 grid-rows-1"
    if (displayCount === 2)
      return "grid grid-cols-1 sm:grid-cols-2 grid-rows-2 sm:grid-rows-1"
    if (displayCount === 3)
      return "grid grid-cols-2 sm:grid-cols-3 grid-rows-2 sm:grid-rows-1"
    if (displayCount === 4) return "grid grid-cols-2 grid-rows-2"
    if (displayCount <= 6)
      return "grid grid-cols-2 sm:grid-cols-3 grid-rows-3 sm:grid-rows-2"
    if (displayCount <= 9)
      return "grid grid-cols-2 sm:grid-cols-3 grid-rows-2 sm:grid-rows-3"
    if (displayCount <= 12)
      return "grid grid-cols-2 sm:grid-cols-4 grid-rows-4 sm:grid-rows-3"
    return "grid grid-cols-2 sm:grid-cols-4 grid-rows-4"
  }

  return (
    <div className="relative h-full w-full overflow-hidden p-0">
      <div className={`h-full w-full gap-2 ${getGridClass()}`}>
        <AnimatePresence initial={false} mode="popLayout">
          {visibleItems.map((item) =>
            renderTile(item, "w-full h-full min-h-0 min-w-0"),
          )}
          {overflowCount > 0 && (
            <Motion.div
              key="overflow-tile"
              layout={enableLayoutAnim}
              initial={
                prefersReducedMotion ? false : { opacity: 0, scale: 0.94 }
              }
              animate={{ opacity: 1, scale: 1 }}
              exit={
                prefersReducedMotion ? undefined : { opacity: 0, scale: 0.94 }
              }
              transition={tileTransition}
              className="relative overflow-hidden rounded-xl w-full h-full min-h-0 min-w-0"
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
  )
}

export default NormalVideoLayout

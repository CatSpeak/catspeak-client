import React, {
  useState,
  useRef,
  useCallback,
  useEffect,
  useMemo,
} from "react"
import ScreenShareTile from "../ScreenShareTile"
import VideoTile from "../VideoTile"
import { useGlobalVideoCall } from "@/features/video-call/context/GlobalVideoCallProvider"

// CSS position classes for each corner
const CORNER_CLASSES = {
  "bottom-right": "bottom-3 right-3 md:bottom-4 md:right-4",
  "bottom-left": "bottom-3 left-3 md:bottom-4 md:left-4",
  "top-right": "top-3 right-3 md:top-4 md:right-4",
  "top-left": "top-3 left-3 md:top-4 md:left-4",
}

const isLocalItem = (item) =>
  item?.type === "video" &&
  Boolean(item.data?.isLocal || item.data?.participant?.isLocal)

const pickPresenterPipItem = (mainItem, allItems) => {
  const videoItems = allItems.filter((i) => i.type === "video")
  const remoteVideos = videoItems.filter((i) => !isLocalItem(i))

  const presenterParticipant = mainItem?.data?.participant
  const presenterIdentity = presenterParticipant?.identity
  const presenterIsLocal = Boolean(presenterParticipant?.isLocal)

  if (presenterIdentity && !presenterIsLocal) {
    const matchingPresenter = remoteVideos.find(
      (i) => i.data?.identity === presenterIdentity,
    )
    if (matchingPresenter) return matchingPresenter
  }

  const activeSpeakerRemote = remoteVideos.find(
    (i) => i.data?.isSpeaking === true,
  )
  if (activeSpeakerRemote) return activeSpeakerRemote

  if (remoteVideos.length > 0) return remoteVideos[0]

  return videoItems[0] ?? allItems.find((i) => i !== mainItem) ?? null
}

const PiPLayout = ({
  spotlightItem,
  screenShareTracks,
  participants,
  handleTileClick,
}) => {
  const { reportLayoutSubscriptionState } = useGlobalVideoCall()
  const containerRef = useRef(null)
  const pipRef = useRef(null)
  const dragState = useRef({
    isDragging: false,
    startX: 0,
    startY: 0,
    offsetX: 0,
    offsetY: 0,
    hasMoved: false,
  })
  const [corner, setCorner] = useState("bottom-right")
  const [dragging, setDragging] = useState(false)
  const [isSwapped, setIsSwapped] = useState(false)

  const getNearestCorner = useCallback((pipCenterX, pipCenterY) => {
    const container = containerRef.current
    if (!container) return "bottom-right"

    const rect = container.getBoundingClientRect()
    const midX = rect.width / 2
    const midY = rect.height / 2

    const isLeft = pipCenterX < midX
    const isTop = pipCenterY < midY

    if (isTop && isLeft) return "top-left"
    if (isTop && !isLeft) return "top-right"
    if (!isTop && isLeft) return "bottom-left"
    return "bottom-right"
  }, [])

  const handlePointerDown = useCallback((e) => {
    e.preventDefault()
    e.currentTarget.setPointerCapture(e.pointerId)

    const pip = pipRef.current
    if (!pip) return

    const pipRect = pip.getBoundingClientRect()
    dragState.current = {
      isDragging: true,
      startX: e.clientX,
      startY: e.clientY,
      // Store the initial offset from the pointer to the pip's top-left
      offsetX: e.clientX - pipRect.left,
      offsetY: e.clientY - pipRect.top,
      hasMoved: false,
    }
    setDragging(true)

    // Remove transition during drag for immediate feedback
    pip.style.transition = "none"
  }, [])

  const handlePointerMove = useCallback((e) => {
    if (!dragState.current.isDragging) return

    const dx = Math.abs(e.clientX - dragState.current.startX)
    const dy = Math.abs(e.clientY - dragState.current.startY)
    if (dx > 5 || dy > 5) {
      dragState.current.hasMoved = true
    }

    const container = containerRef.current
    const pip = pipRef.current
    if (!container || !pip) return

    const containerRect = container.getBoundingClientRect()
    const pipW = pip.offsetWidth
    const pipH = pip.offsetHeight

    // Calculate new position relative to the container
    let newLeft = e.clientX - containerRect.left - dragState.current.offsetX
    let newTop = e.clientY - containerRect.top - dragState.current.offsetY

    // Clamp within container bounds
    newLeft = Math.max(0, Math.min(newLeft, containerRect.width - pipW))
    newTop = Math.max(0, Math.min(newTop, containerRect.height - pipH))

    // Apply position directly via inline styles for instant response
    pip.style.inset = "auto"
    pip.style.left = `${newLeft}px`
    pip.style.top = `${newTop}px`
    pip.style.right = "auto"
    pip.style.bottom = "auto"
  }, [])

  const handlePointerUp = useCallback(() => {
    if (!dragState.current.isDragging) return
    dragState.current.isDragging = false

    const container = containerRef.current
    const pip = pipRef.current
    if (!container || !pip) return

    if (!dragState.current.hasMoved) {
      setIsSwapped((prev) => !prev)
    }

    const containerRect = container.getBoundingClientRect()
    const pipRect = pip.getBoundingClientRect()

    // Calculate pip center relative to the container
    const pipCenterX = pipRect.left - containerRect.left + pipRect.width / 2
    const pipCenterY = pipRect.top - containerRect.top + pipRect.height / 2

    const nearest = getNearestCorner(pipCenterX, pipCenterY)

    // Clear inline styles so Tailwind corner classes take over
    pip.style.transition = ""
    pip.style.inset = ""
    pip.style.left = ""
    pip.style.top = ""
    pip.style.right = ""
    pip.style.bottom = ""

    setCorner(nearest)
    setDragging(false)
  }, [getNearestCorner])

  const renderItem = (item, { readOnly = true, compact = false } = {}) => {
    if (item.type === "screen") {
      return (
        <ScreenShareTile
          trackRef={item.data}
          presenterDisplayName={
            item.data.participant?.name ||
            item.data.participant?.identity ||
            "Unknown"
          }
          isLocal={item.data.participant?.isLocal}
          readOnly={readOnly}
          onClick={() =>
            handleTileClick?.({ type: "screen", trackRef: item.data })
          }
        />
      )
    }
    return (
      <VideoTile
        participant={item.data}
        compact={compact}
        onClick={() =>
          handleTileClick?.({ type: "video", participant: item.data })
        }
      />
    )
  }

  // ── Build items & determine main/pip ──
  const allItems = useMemo(
    () => [
      ...(screenShareTracks || []).map((t, index) => ({
        type: "screen",
        data: t,
        key:
          t.publication?.trackSid ||
          `screen-${t.participant?.identity || index}`,
      })),
      ...(participants || []).map((p) => ({
        type: "video",
        data: p,
        key: `video-${p.identity}`,
      })),
    ],
    [screenShareTracks, participants],
  )

  const { mainItem, pipItem } = useMemo(() => {
    if (allItems.length === 0) return { mainItem: null, pipItem: null }
    if (allItems.length === 1) return { mainItem: allItems[0], pipItem: null }

    let resolvedMain = null
    let resolvedPip = null

    const isScreenSpotlight = spotlightItem?.type === "screen"

    if (isScreenSpotlight) {
      const targetSid = spotlightItem.trackRef?.publication?.trackSid
      const targetIdentity = spotlightItem.trackRef?.participant?.identity
      resolvedMain =
        allItems.find(
          (i) =>
            i.type === "screen" &&
            (targetSid
              ? i.data.publication?.trackSid === targetSid
              : i.data.participant?.identity === targetIdentity),
        ) ??
        allItems.find((i) => i.type === "screen") ??
        allItems[0]

      resolvedPip = pickPresenterPipItem(resolvedMain, allItems)
    } else {
      const localIndex = allItems.findIndex((i) => isLocalItem(i))

      if (localIndex !== -1) {
        if (spotlightItem) {
          const isSpotlightVideo = spotlightItem.type === "video"
          const spotIndex = allItems.findIndex((i) =>
            isSpotlightVideo
              ? i.type === "video" &&
                i.data.identity === spotlightItem.participant?.identity
              : i.type === "screen" &&
                i.data.publication?.trackSid ===
                  spotlightItem.trackRef?.publication?.trackSid,
          )

          if (spotIndex !== -1 && spotIndex !== localIndex) {
            resolvedMain = allItems[spotIndex]
          }
        }

        if (!resolvedMain) {
          const firstNonLocalIndex = allItems.findIndex((i) => !isLocalItem(i))
          if (firstNonLocalIndex !== -1) {
            resolvedMain = allItems[firstNonLocalIndex]
          } else {
            resolvedMain = allItems[localIndex === 0 ? 1 : 0]
          }
        }

        // If main is a screen share (e.g. mobile/forced PiP without explicit spotlightItem),
        // pick Presenter PiP rather than hardcoding local self-view.
        if (resolvedMain?.type === "screen") {
          resolvedPip = pickPresenterPipItem(resolvedMain, allItems)
        } else {
          resolvedPip = allItems[localIndex]
        }
      } else {
        resolvedMain = allItems[0]
        resolvedPip =
          resolvedMain?.type === "screen"
            ? pickPresenterPipItem(resolvedMain, allItems)
            : allItems[1]
      }
    }

    if (isSwapped && resolvedMain && resolvedPip) {
      return { mainItem: resolvedPip, pipItem: resolvedMain }
    }
    return { mainItem: resolvedMain, pipItem: resolvedPip }
  }, [allItems, spotlightItem, isSwapped])

  const { visibleParticipantIds, spotlightParticipantId } = useMemo(() => {
    const ids = []
    const seen = new Set()
    for (const item of [mainItem, pipItem]) {
      if (
        item?.type === "video" &&
        !isLocalItem(item) &&
        item.data?.identity &&
        !seen.has(item.data.identity)
      ) {
        seen.add(item.data.identity)
        ids.push(item.data.identity)
      }
    }
    const spotId =
      mainItem?.type === "video" && !isLocalItem(mainItem)
        ? mainItem.data?.identity ?? null
        : null
    return {
      visibleParticipantIds: ids,
      spotlightParticipantId: spotId,
    }
  }, [mainItem, pipItem])

  const reportKey = `${visibleParticipantIds.join("\u0000")}|${spotlightParticipantId ?? ""}`
  const lastReportKeyRef = useRef(null)

  useEffect(() => {
    if (lastReportKeyRef.current === reportKey) return
    lastReportKeyRef.current = reportKey
    reportLayoutSubscriptionState?.({
      visibleParticipantIds,
      spotlightParticipantId,
      isStripCollapsed: false,
    })
  }, [
    reportLayoutSubscriptionState,
    reportKey,
    visibleParticipantIds,
    spotlightParticipantId,
  ])

  // Fallback just in case
  if (!mainItem) return null

  if (!pipItem) {
    return (
      <div
        ref={containerRef}
        className="relative h-full w-full overflow-hidden"
      >
        {/* Main Background Video */}
        <div className="absolute inset-0 w-full h-full p-2">
          {renderItem(mainItem, { readOnly: false })}
        </div>
      </div>
    )
  }

  return (
    <div ref={containerRef} className="relative h-full w-full overflow-hidden">
      {/* Main Background Video */}
      <div className="absolute inset-0 w-full h-full">
        {renderItem(mainItem, { readOnly: false })}
      </div>

      {/* Floating PiP Video — draggable, snaps to 4 corners */}
      <div
        ref={pipRef}
        className={`absolute ${CORNER_CLASSES[corner]} w-[134px] h-[190px] md:w-[240px] md:h-[135px] rounded-xl overflow-hidden shadow-2xl border-2 border-white/20 z-20 ${dragging ? "" : "transition-all duration-300 ease-out"}`}
        style={{ touchAction: "none" }}
      >
        {renderItem(pipItem, { compact: true })}

        {/* Transparent drag handle overlay */}
        <div
          className="absolute inset-0 z-50 cursor-grab active:cursor-grabbing"
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
        />
      </div>
    </div>
  )
}

export default PiPLayout

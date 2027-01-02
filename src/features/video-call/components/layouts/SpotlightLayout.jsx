import React, {
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react"
import {
  AnimatePresence,
  motion as Motion,
  useReducedMotion,
} from "framer-motion"
import { ChevronDown, ChevronUp, Eye, EyeOff, LayoutGrid } from "lucide-react"
import ScreenShareTile from "../ScreenShareTile"
import PresentationStageTile from "../presentation/PresentationStageTile"
import VideoTile from "../VideoTile"
import GameTile from "../GameTile"
import OverflowTile from "../OverflowTile"
import { useGame } from "@/features/games/context/GameContext"
import { useGridParticipants } from "@/features/video-call/hooks/useGridParticipants"
import { VideoTilePinContext } from "@/features/video-call/context/videoCallContext"
import { useGlobalVideoCall } from "@/features/video-call/context/GlobalVideoCallProvider"
import { PRESENTATION_SPOTLIGHT_TYPE } from "@/features/video-call/hooks/useSpotlight"
import { useMeetingMediaControls } from "@/features/video-call/hooks/useMeetingMediaControls"
import { resolveAllowAnnotation } from "@/features/video-call/utils/annotationPolicy"
import {
  CO_HOST_PERMISSIONS,
  hasCoHostPermission,
} from "@/features/co-host/constants"
import { useLanguage } from "@/shared/context/LanguageContext"
import {
  DESKTOP_SIDEBAR_BREAKPOINT_PX,
  MOBILE_STRIP_BREAKPOINT_PX,
} from "@/features/video-call/utils/layoutConfig"
import { M3_MOTION } from "@/shared/constants/motion"

// Identifier cho spotlight item = game. Dùng string literal để track ở redux/video state.
export const GAME_SPOTLIGHT_TYPE = "game"

const CORNER_CLASSES = {
  "bottom-right": "bottom-3 right-3",
  "bottom-left": "bottom-3 left-3",
  "top-right": "top-3 right-3",
  "top-left": "top-3 left-3",
}

const SpotlightLayout = ({
  spotlightItem,
  screenShareTracks,
  participants,
  handleTileClick,
  totalItems,
  isStripCollapsed = false,
  onToggleStripCollapsed = null,
  isGameActive: isGameActiveProp = false,
  activeSpeakerName = null,
}) => {
  const { gameState, gameType } = useGame()
  const isGameActive =
    Boolean(isGameActiveProp) || (gameState !== "idle" && !!gameType)

  const pinContext = useContext(VideoTilePinContext)
  const pinnedParticipantId = pinContext?.pinnedParticipantId ?? null
  const pausedCameraIds = pinContext?.pausedCameraIds ?? null
  const {
    reportLayoutSubscriptionState,
    lkRoom,
    user,
    room,
    isPiP,
    isLowPower,
    presentationState,
    presentationPageUrl,
    presentationPageLoading,
    presentationPageError,
    presentationPageDimensions,
    retryPresentationPage,
    goToPresentationPage,
    closePresentation,
    setShowPresentationPicker,
    canControlPresentation,
  } = useGlobalVideoCall()
  const { t } = useLanguage()
  const { isHost, coHost, roomStateData } = useMeetingMediaControls()
  const allowAnnotation = resolveAllowAnnotation(roomStateData)
  const coHostCanManageShare = (coHost?.permissions ?? []).includes(
    CO_HOST_PERMISSIONS.MANAGE_STUDENT_SHARE,
  )
  const coHostCanTakeOver =
    hasCoHostPermission(
      coHost,
      user?.accountId,
      CO_HOST_PERMISSIONS.MANAGE_STUDENT_SHARE,
    ) ||
    hasCoHostPermission(
      coHost,
      user?.accountId,
      CO_HOST_PERMISSIONS.STOP_MEMBER_SHARE,
    )
  const moderatorAccountIds = [
    room?.creatorId,
    presentationState?.presenterAccountId,
    coHostCanManageShare ? coHost?.coHostAccountId : null,
  ].filter((id) => id != null)

  const layoutCopy = t?.rooms?.videoCall?.changeLayout ?? {}
  const collapseStripLabel =
    layoutCopy.collapseStrip || "Thu gọn dải camera"
  const expandStripLabel =
    layoutCopy.expandStrip || "Mở rộng dải camera"
  const hidePresenterPipLabel =
    layoutCopy.hidePresenterPip || "Ẩn camera người trình bày"
  const showPresenterPipLabel =
    layoutCopy.showPresenterPip || "Hiện camera người trình bày"
  const noActiveSpeakerLabel =
    layoutCopy.noActiveSpeaker || "Đã thu gọn camera"

  // Track responsive breakpoints cleanly (SSR-safe defaults)
  const [viewportWidth, setViewportWidth] = useState(() =>
    typeof window !== "undefined"
      ? window.innerWidth
      : DESKTOP_SIDEBAR_BREAKPOINT_PX,
  )

  useEffect(() => {
    if (typeof window === "undefined") return undefined
    const handleResize = () => setViewportWidth(window.innerWidth)
    handleResize()
    window.addEventListener("resize", handleResize)
    return () => window.removeEventListener("resize", handleResize)
  }, [])

  const isDesktopSidebar = viewportWidth >= DESKTOP_SIDEBAR_BREAKPOINT_PX
  const isMobileStrip = viewportWidth < MOBILE_STRIP_BREAKPOINT_PX

  // Strip collapse state (controlled when onToggleStripCollapsed provided, else internal fallback)
  const isControlledStrip = typeof onToggleStripCollapsed === "function"
  const [internalStripCollapsed, setInternalStripCollapsed] = useState(null)

  const effectiveDesktopCollapsed = isControlledStrip
    ? Boolean(isStripCollapsed)
    : internalStripCollapsed !== null
      ? internalStripCollapsed
      : Boolean(isStripCollapsed)

  const handleToggleDesktopStrip = useCallback(() => {
    if (isControlledStrip) {
      onToggleStripCollapsed()
    } else {
      setInternalStripCollapsed(
        (prev) => !(prev !== null ? prev : Boolean(isStripCollapsed)),
      )
    }
  }, [isControlledStrip, onToggleStripCollapsed, isStripCollapsed])

  // Mobile Screen Share Presenter PiP + Strip Expand state
  const [isPresenterPipHidden, setIsPresenterPipHidden] = useState(false)
  const [isMobileStripExpanded, setIsMobileStripExpanded] = useState(false)
  const effectivePresenterPipHidden =
    isPresenterPipHidden || Boolean(isStripCollapsed)

  const handleHidePresenterPip = useCallback(() => {
    setIsPresenterPipHidden(true)
    if (isControlledStrip && !isStripCollapsed) {
      onToggleStripCollapsed()
    }
  }, [isControlledStrip, isStripCollapsed, onToggleStripCollapsed])

  const handleShowPresenterPip = useCallback(() => {
    setIsPresenterPipHidden(false)
    if (isControlledStrip && isStripCollapsed) {
      onToggleStripCollapsed()
    }
  }, [isControlledStrip, isStripCollapsed, onToggleStripCollapsed])

  // Draggable state for mobile Presenter PiP
  const mainContainerRef = useRef(null)
  const pipRef = useRef(null)
  const dragState = useRef({
    isDragging: false,
    startX: 0,
    startY: 0,
    offsetX: 0,
    offsetY: 0,
  })
  const [pipCorner, setPipCorner] = useState("bottom-right")
  const [isDraggingPip, setIsDraggingPip] = useState(false)

  const handlePipPointerDown = useCallback((e) => {
    e.preventDefault()
    e.currentTarget.setPointerCapture?.(e.pointerId)
    const pip = pipRef.current
    if (!pip) return
    const pipRect = pip.getBoundingClientRect()
    dragState.current = {
      isDragging: true,
      startX: e.clientX,
      startY: e.clientY,
      offsetX: e.clientX - pipRect.left,
      offsetY: e.clientY - pipRect.top,
    }
    setIsDraggingPip(true)
    pip.style.transition = "none"
  }, [])

  const handlePipPointerMove = useCallback((e) => {
    if (!dragState.current.isDragging) return
    const container = mainContainerRef.current
    const pip = pipRef.current
    if (!container || !pip) return
    const containerRect = container.getBoundingClientRect()
    const pipW = pip.offsetWidth
    const pipH = pip.offsetHeight
    let newLeft = e.clientX - containerRect.left - dragState.current.offsetX
    let newTop = e.clientY - containerRect.top - dragState.current.offsetY
    newLeft = Math.max(0, Math.min(newLeft, containerRect.width - pipW))
    newTop = Math.max(0, Math.min(newTop, containerRect.height - pipH))
    pip.style.inset = "auto"
    pip.style.left = `${newLeft}px`
    pip.style.top = `${newTop}px`
    pip.style.right = "auto"
    pip.style.bottom = "auto"
  }, [])

  const handlePipPointerUp = useCallback(() => {
    if (!dragState.current.isDragging) return
    dragState.current.isDragging = false
    const container = mainContainerRef.current
    const pip = pipRef.current
    if (!container || !pip) return
    const containerRect = container.getBoundingClientRect()
    const pipRect = pip.getBoundingClientRect()
    const midX = containerRect.width / 2
    const midY = containerRect.height / 2
    const cx = pipRect.left - containerRect.left + pipRect.width / 2
    const cy = pipRect.top - containerRect.top + pipRect.height / 2
    const isLeft = cx < midX
    const isTop = cy < midY
    const nextCorner = isTop
      ? isLeft
        ? "top-left"
        : "top-right"
      : isLeft
        ? "bottom-left"
        : "bottom-right"
    pip.style.transition = ""
    pip.style.inset = ""
    pip.style.left = ""
    pip.style.top = ""
    pip.style.right = ""
    pip.style.bottom = ""
    setPipCorner(nextCorner)
    setIsDraggingPip(false)
  }, [])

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

  const { visibleItems, overflowItems, overflowCount } = useGridParticipants(
    sidebarAllItems,
    isDesktopSidebar ? 5 : 3,
    { pinnedParticipantId, pausedCameraIds, allowCustomSmallCap: true },
  )

  const hasSidebarItems = sidebarAllItems.length > 0
  const isMobileScreenShare =
    isMobileStrip &&
    (spotlightItem?.type === "screen" ||
      spotlightItem?.type === PRESENTATION_SPOTLIGHT_TYPE) &&
    !isGameActive

  // Select Presenter PiP participant for mobile screen share / presentation:
  // prefer presenter (if remote), else active speaker remote,
  // else first remote participant; fall back to local only if no remote exists.
  const presenterParticipant = useMemo(() => {
    if (!isMobileScreenShare) return null
    const allVideoParticipants = sidebarParticipants
    const remoteParticipants = allVideoParticipants.filter((p) => !p?.isLocal)

    if (spotlightItem?.type === PRESENTATION_SPOTLIGHT_TYPE) {
      const presAccountId = presentationState?.presenterAccountId
      if (presAccountId != null) {
        const matchRemote = remoteParticipants.find(
          (p) =>
            (p?.accountId != null &&
              String(p.accountId) === String(presAccountId)) ||
            String(p?.identity) === String(presAccountId),
        )
        if (matchRemote) return matchRemote
      }
    } else {
      const trackParticipant = spotlightItem?.trackRef?.participant
      if (trackParticipant && !trackParticipant.isLocal) {
        const matched = remoteParticipants.find(
          (p) => p.identity === trackParticipant.identity,
        )
        return matched || trackParticipant
      }
    }

    const activeSpeakerRemote = remoteParticipants.find(
      (p) => p?.isSpeaking === true,
    )
    if (activeSpeakerRemote) return activeSpeakerRemote

    if (remoteParticipants.length > 0) return remoteParticipants[0]

    return spotlightItem?.trackRef?.participant || allVideoParticipants[0] || null
  }, [
    isMobileScreenShare,
    sidebarParticipants,
    spotlightItem,
    presentationState?.presenterAccountId,
  ])

  // Active speaker text for collapsed corner pill
  const resolvedActiveSpeakerName = useMemo(() => {
    if (activeSpeakerName) return activeSpeakerName
    const speaking = (participants ?? []).find(
      (p) => !p?.isLocal && p?.isSpeaking === true,
    )
    return speaking ? speaking.name || speaking.identity || null : null
  }, [activeSpeakerName, participants])

  const activeSpeakerText = resolvedActiveSpeakerName
    ? (layoutCopy.activeSpeakerLabel || "Đang nói: {{name}}").replaceAll(
        "{{name}}",
        () => resolvedActiveSpeakerName,
      )
    : noActiveSpeakerLabel

  // Determine effective collapsed state and mounted remote camera IDs
  const { visibleParticipantIds, spotlightParticipantId, effectiveCollapsed } =
    useMemo(() => {
      const mountedRemoteIds = []
      const seen = new Set()
      const addRemoteId = (participant) => {
        if (
          participant &&
          !participant.isLocal &&
          participant.identity &&
          !seen.has(participant.identity)
        ) {
          seen.add(participant.identity)
          mountedRemoteIds.push(participant.identity)
        }
      }

      const nextSpotlightId =
        spotlightItem?.type === "video"
          ? spotlightItem.participant?.identity ?? null
          : null

      let collapsed = false

      if (isGameActive && !isDesktopSidebar) {
        collapsed = true
      } else if (isMobileScreenShare) {
        if (isMobileStripExpanded) {
          collapsed = false
          for (const item of visibleItems) {
            if (item.type === "video") addRemoteId(item.data)
          }
        } else if (effectivePresenterPipHidden || !presenterParticipant) {
          collapsed = true
        } else {
          collapsed = false
          addRemoteId(presenterParticipant)
        }
      } else {
        collapsed = hasSidebarItems ? effectiveDesktopCollapsed : false
        if (spotlightItem?.type === "video" && !isGameActive) {
          addRemoteId(spotlightItem.participant)
        }
        if (!collapsed && hasSidebarItems) {
          for (const item of visibleItems) {
            if (item.type === "video") addRemoteId(item.data)
          }
        }
      }

      return {
        visibleParticipantIds: mountedRemoteIds,
        spotlightParticipantId: nextSpotlightId,
        effectiveCollapsed: collapsed,
      }
    }, [
      spotlightItem,
      isGameActive,
      isDesktopSidebar,
      isMobileScreenShare,
      isMobileStripExpanded,
      effectivePresenterPipHidden,
      presenterParticipant,
      hasSidebarItems,
      effectiveDesktopCollapsed,
      visibleItems,
    ])

  const reportKey = `${visibleParticipantIds.join("\u0000")}|${spotlightParticipantId ?? ""}|${effectiveCollapsed ? "1" : "0"}`
  const lastReportKeyRef = useRef(null)

  useEffect(() => {
    if (lastReportKeyRef.current === reportKey) return
    lastReportKeyRef.current = reportKey
    reportLayoutSubscriptionState?.({
      visibleParticipantIds,
      spotlightParticipantId,
      isStripCollapsed: effectiveCollapsed,
    })
  }, [
    reportLayoutSubscriptionState,
    reportKey,
    visibleParticipantIds,
    spotlightParticipantId,
    effectiveCollapsed,
  ])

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

  const sidebarTotalCount = visibleItems.length + (overflowCount > 0 ? 1 : 0)
  // Keep <= 3 desktop sidebar tiles at natural 16:9 instead of stretching vertically.
  const useNaturalAspectSidebar = isDesktopSidebar && sidebarTotalCount <= 3
  const sidebarTileSizeClass = useNaturalAspectSidebar
    ? "relative h-full w-full xl:h-auto xl:aspect-video min-h-0 min-w-0"
    : "relative h-full w-full min-h-0 min-w-0"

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
          className={sidebarTileSizeClass}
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
          className={sidebarTileSizeClass}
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
        className={sidebarTileSizeClass}
      >
        <VideoTile
          participant={item.data}
          onClick={sidebarVideoClickHandlers.get(item.data.identity)}
        />
      </Motion.div>
    )
  }

  const showStandardSidebar =
    hasSidebarItems &&
    !isMobileScreenShare &&
    !(isGameActive && !isDesktopSidebar) &&
    !effectiveDesktopCollapsed

  const showDesktopCollapsedPill =
    hasSidebarItems &&
    !isMobileScreenShare &&
    !(isGameActive && !isDesktopSidebar) &&
    effectiveDesktopCollapsed

  const showExpandedMobileStrip =
    isMobileScreenShare && isMobileStripExpanded && hasSidebarItems

  return (
    <div className="flex h-full w-full flex-col gap-2 xl:flex-row overflow-hidden p-0">
      {/* Main spotlight tile */}
      <Motion.div
        ref={mainContainerRef}
        layout={
          enableLayoutAnim &&
          spotlightItem?.type !== "screen" &&
          spotlightItem?.type !== PRESENTATION_SPOTLIGHT_TYPE
        }
        transition={
          prefersReducedMotion
            ? { duration: 0 }
            : { layout: M3_MOTION.standard.spatial.fast }
        }
        className={`${
          isMobileScreenShare && !isMobileStripExpanded
            ? "flex-1"
            : "flex-[3] xl:flex-[4]"
        } min-h-0 min-w-0 relative overflow-hidden rounded-xl`}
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
        ) : spotlightItem?.type === PRESENTATION_SPOTLIGHT_TYPE ? (
          <div className="h-full w-full">
            <PresentationStageTile
              activeState={presentationState}
              pageUrl={presentationPageUrl}
              pageLoading={presentationPageLoading}
              pageError={presentationPageError}
              pageDimensions={presentationPageDimensions}
              onRetryPage={retryPresentationPage}
              onGoToPage={goToPresentationPage}
              onClose={closePresentation}
              onRequestTakeover={() => setShowPresentationPicker?.(true)}
              canControl={canControlPresentation}
              canTakeOver={Boolean(
                (isHost || coHostCanTakeOver) &&
                  !canControlPresentation &&
                  isDesktopSidebar,
              )}
              lkRoom={lkRoom}
              user={user}
              isHost={isHost}
              coHost={coHost}
              roomStateData={roomStateData}
              allowAnnotation={allowAnnotation}
              moderatorAccountIds={moderatorAccountIds}
              isLowPower={Boolean(isLowPower)}
              readOnly={false}
              isPiP={Boolean(isPiP)}
              t={t}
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

        {/* Desktop/Tablet collapsed corner pill (solid dark bg) */}
        {showDesktopCollapsedPill && (
          <div
            data-testid="spotlight-collapsed-pill"
            className="absolute top-3 right-3 z-20 flex items-center gap-2 rounded-full border border-white/15 bg-neutral-950/95 px-3 py-1.5 text-xs font-medium text-white shadow-lg"
          >
            <span className="max-w-[180px] truncate">{activeSpeakerText}</span>
            <button
              type="button"
              data-testid="spotlight-strip-expand"
              aria-label={expandStripLabel}
              title={expandStripLabel}
              onClick={handleToggleDesktopStrip}
              className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-neutral-800 text-white hover:bg-neutral-700 cursor-pointer"
            >
              <ChevronUp size={15} className="xl:-rotate-90" />
            </button>
          </div>
        )}

        {/* Mobile Screen Share: single draggable/collapsible Presenter PiP or restore pill */}
        {isMobileScreenShare && !isMobileStripExpanded && (
          <>
            {!effectivePresenterPipHidden && presenterParticipant ? (
              <div
                ref={pipRef}
                data-testid="mobile-presenter-pip"
                className={`absolute ${CORNER_CLASSES[pipCorner]} z-20 w-[134px] h-[100px] rounded-xl overflow-hidden border border-white/20 bg-neutral-950 shadow-2xl ${
                  isDraggingPip ? "" : "transition-all duration-200 ease-out"
                }`}
                style={{ touchAction: "none" }}
              >
                <VideoTile
                  participant={presenterParticipant}
                  compact
                  onClick={() =>
                    handleTileClick?.({
                      type: "video",
                      participant: presenterParticipant,
                    })
                  }
                />

                {/* Drag handle layer */}
                <div
                  className="absolute inset-0 z-10 cursor-grab active:cursor-grabbing"
                  onPointerDown={handlePipPointerDown}
                  onPointerMove={handlePipPointerMove}
                  onPointerUp={handlePipPointerUp}
                  onPointerCancel={handlePipPointerUp}
                />

                {/* Presenter PiP controls (solid dark bg) */}
                <div className="absolute top-1.5 right-1.5 z-30 flex items-center gap-1">
                  {hasSidebarItems && (
                    <button
                      type="button"
                      data-testid="mobile-strip-expand"
                      aria-label={expandStripLabel}
                      title={expandStripLabel}
                      onPointerDown={(e) => e.stopPropagation()}
                      onClick={(e) => {
                        e.stopPropagation()
                        setIsMobileStripExpanded(true)
                      }}
                      className="inline-flex h-7 w-7 items-center justify-center rounded-full border border-white/15 bg-neutral-950/95 text-white hover:bg-neutral-800 cursor-pointer"
                    >
                      <LayoutGrid size={13} />
                    </button>
                  )}
                  <button
                    type="button"
                    data-testid="mobile-presenter-pip-hide"
                    aria-label={hidePresenterPipLabel}
                    title={hidePresenterPipLabel}
                    onPointerDown={(e) => e.stopPropagation()}
                    onClick={(e) => {
                      e.stopPropagation()
                      handleHidePresenterPip()
                    }}
                    className="inline-flex h-7 w-7 items-center justify-center rounded-full border border-white/15 bg-neutral-950/95 text-white hover:bg-neutral-800 cursor-pointer"
                  >
                    <EyeOff size={13} />
                  </button>
                </div>
              </div>
            ) : (
              <div className="absolute bottom-3 right-3 z-20 flex items-center gap-1.5 rounded-full border border-white/15 bg-neutral-950/95 px-2.5 py-1.5 text-xs font-medium text-white shadow-lg">
                {presenterParticipant && (
                  <button
                    type="button"
                    data-testid="mobile-presenter-pip-show"
                    aria-label={showPresenterPipLabel}
                    title={showPresenterPipLabel}
                    onClick={handleShowPresenterPip}
                    className="inline-flex items-center gap-1.5 rounded-full bg-neutral-800 px-2.5 py-1 text-white hover:bg-neutral-700 cursor-pointer"
                  >
                    <Eye size={13} />
                    <span>{showPresenterPipLabel}</span>
                  </button>
                )}
                {hasSidebarItems && (
                  <button
                    type="button"
                    data-testid="mobile-strip-expand"
                    aria-label={expandStripLabel}
                    title={expandStripLabel}
                    onClick={() => setIsMobileStripExpanded(true)}
                    className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-neutral-800 text-white hover:bg-neutral-700 cursor-pointer"
                  >
                    <LayoutGrid size={13} />
                  </button>
                )}
              </div>
            )}
          </>
        )}
      </Motion.div>

      {/* Sidebar / Strip: non-spotlighted tiles without scrollbars */}
      {(showStandardSidebar || showExpandedMobileStrip) && (
        <div className="relative flex flex-1 min-h-0 min-w-0">
          <button
            type="button"
            data-testid="spotlight-strip-collapse"
            aria-label={collapseStripLabel}
            title={collapseStripLabel}
            onClick={() => {
              if (showExpandedMobileStrip) {
                setIsMobileStripExpanded(false)
              } else {
                handleToggleDesktopStrip()
              }
            }}
            className="absolute top-1.5 right-1.5 z-20 inline-flex h-7 w-7 items-center justify-center rounded-full border border-white/15 bg-neutral-950/95 text-white hover:bg-neutral-800 shadow cursor-pointer"
          >
            <ChevronDown size={15} className="xl:-rotate-90" />
          </button>

          <div
            className={`flex flex-1 gap-2 min-h-0 min-w-0 flex-row xl:flex-col overflow-hidden ${
              useNaturalAspectSidebar ? "xl:justify-center" : ""
            }`}
          >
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
                  className={`${sidebarTileSizeClass} overflow-hidden rounded-xl`}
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

import React, { useEffect, useRef, useState } from "react"
import {
  Camera,
  ChevronLeft,
  ChevronRight,
  Download,
  Grid3X3,
  Loader2,
  Lock,
  LockOpen,
  Maximize,
  Minimize,
  Minimize2,
  MonitorUp,
  Plus,
  Presentation,
  Radio,
  Trash2,
  X,
} from "lucide-react"

import { useGlobalVideoCall } from "@/features/video-call/context/GlobalVideoCallProvider"
import { useLanguage } from "@/shared/context/LanguageContext"
import {
  JAMBOARD_COLORS,
  JAMBOARD_SELECTABLE_BACKGROUNDS,
  JAMBOARD_WIDTHS,
  MAX_JAMBOARD_PAGES,
} from "@/features/video-call/utils/jamboardProtocol"
import { renderJamboardFrame } from "@/features/video-call/utils/jamboardRenderer"
import { resolveLiveScreenVideoElement } from "@/features/video-call/utils/jamboardScreenCapture"
import JamboardCanvas from "./JamboardCanvas"
import JamboardToolbar from "./JamboardToolbar"
import JamboardStickyModal from "./JamboardStickyModal"

const BG_LABEL_KEYS = {
  screen: "bgScreen",
  blank: "bgBlank",
  dots: "bgDots",
  lines: "bgLines",
  grid: "bgGrid",
  chalkboard: "bgChalkboard",
}

const JamboardPreviewCanvas = ({ page, screenShareTrackRef = null }) => {
  const canvasRef = useRef(null)
  const [imageTick, setImageTick] = useState(0)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas || !page) return
    const ctx = canvas.getContext("2d")
    if (!ctx) return
    const sourceVideo =
      page.background === "screen"
        ? resolveLiveScreenVideoElement({ trackRef: screenShareTrackRef })
        : null
    renderJamboardFrame(ctx, {
      background: page.background || "blank",
      backgroundImage: page.backgroundImage || null,
      transparentScreen: false,
      sourceVideo,
      onImageLoad: () => setImageTick((n) => n + 1),
      items: page.items || [],
      liveStrokes: [],
      lasers: [],
      width: canvas.width,
      height: canvas.height,
      showAuthorPills: false,
      includeStickies: true,
    })
  }, [page, screenShareTrackRef, imageTick])

  return (
    <canvas
      ref={canvasRef}
      width={480}
      height={270}
      aria-hidden="true"
      className="h-full w-full object-contain"
    />
  )
}

const headerIconBtn =
  "flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 disabled:cursor-not-allowed disabled:opacity-40 dark:text-neutral-300 dark:hover:bg-white/10 dark:hover:text-white"

const JamboardTile = ({ isMain = true, onClick }) => {
  const { t } = useLanguage()
  const copy = t?.rooms?.videoCall?.jamboard ?? {}
  const {
    jamboard,
    screenShareTrackRef = null,
    presenterDisplayName = "",
    canShareScreen = true,
    handleToggleScreenShare,
  } = useGlobalVideoCall()

  const containerRef = useRef(null)
  const bgMenuRef = useRef(null)
  const [tool, setTool] = useState("pen")
  const [color, setColor] = useState(JAMBOARD_COLORS[0])
  const [width, setWidth] = useState(JAMBOARD_WIDTHS[1])
  const [bgMenuOpen, setBgMenuOpen] = useState(false)
  const [isFullscreen, setIsFullscreen] = useState(false)
  const [stickyModalOpen, setStickyModalOpen] = useState(false)
  const [editingSticky, setEditingSticky] = useState(null)

  useEffect(() => {
    if (!bgMenuOpen) return undefined
    const handlePointerDown = (event) => {
      if (bgMenuRef.current && !bgMenuRef.current.contains(event.target)) {
        setBgMenuOpen(false)
      }
    }
    document.addEventListener("pointerdown", handlePointerDown)
    return () => document.removeEventListener("pointerdown", handlePointerDown)
  }, [bgMenuOpen])

  useEffect(() => {
    const handleFullscreenChange = () => {
      setIsFullscreen(document.fullscreenElement === containerRef.current)
    }
    document.addEventListener("fullscreenchange", handleFullscreenChange)
    return () =>
      document.removeEventListener("fullscreenchange", handleFullscreenChange)
  }, [])

  if (!jamboard) return null

  const {
    currentPage,
    currentPageIndex = 0,
    pages = [],
    isFollowingLivePage = true,
    boardLocked = false,
    liveStrokes = [],
    draftShape = null,
    lasers = [],
    authorId,
    canEditJamboard = false,
    canModerateJamboard = false,
    isPeerCollaborativeRoom = false,
    canCloseJamboard = false,
    canManagePages = false,
    canToggleLock = false,
    setBoardLocked,
    addPage,
    deletePage,
    selectPage,
    syncToLivePage,
    setPageBackground,
    beginStroke,
    extendStroke,
    endStroke,
    beginShape,
    extendShape,
    endShape,
    commitText,
    upsertSticky,
    moveSticky,
    deleteSticky,
    sendLaserMove,
    eraseAt,
    undo,
    redo,
    clearScope,
    exportCurrentPage,
    snapScreenShareToJamboard,
    isSnappingScreen = false,
    minimizeJamboard,
    closeJamboard,
  } = jamboard

  const hasActiveScreenShare = Boolean(
    screenShareTrackRef && !screenShareTrackRef?.isMockScreen,
  )

  const totalPages = Math.max(1, pages.length)
  const pageNumber = currentPageIndex + 1
  const pageIndicator = (copy.pageIndicator || "{{current}} / {{total}}")
    .replaceAll("{{current}}", String(pageNumber))
    .replaceAll("{{total}}", String(totalPages))

  // ── Sidebar compact preview ──
  if (!isMain) {
    return (
      <div
        role="button"
        tabIndex={0}
        onClick={onClick}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault()
            onClick?.()
          }
        }}
        title={`${copy.title || "Jamboard"} — ${pageIndicator}`}
        className="group relative flex h-full w-full cursor-pointer items-center justify-center overflow-hidden rounded-xl border border-border bg-neutral-900 transition-colors hover:border-cath-red-400 dark:border-darkBorder"
      >
        <JamboardPreviewCanvas
          page={currentPage}
          screenShareTrackRef={screenShareTrackRef}
        />
        <div className="pointer-events-none absolute bottom-2 left-2 z-10 flex max-w-[calc(100%-16px)] items-center gap-1.5 rounded-full bg-black/55 px-2.5 py-1 text-white shadow-sm backdrop-blur-md">
          <Presentation size={13} className="shrink-0" />
          <span className="truncate text-xs font-medium">
            {copy.title || "Jamboard"} · {pageIndicator}
          </span>
        </div>
      </div>
    )
  }

  const handleSelectBackground = (bg) => {
    const prevBg = currentPage?.background || "blank"
    setPageBackground?.(bg, currentPage?.id)
    // Auto-flip default pen color for high contrast when toggling dark/live surfaces.
    if (bg === "chalkboard" && color.toLowerCase() === "#1e293b") {
      setColor("#ffffff")
    } else if (
      bg === "screen" &&
      (color.toLowerCase() === "#1e293b" || color.toLowerCase() === "#ffffff")
    ) {
      setColor("#ef4444")
    } else if (
      prevBg === "chalkboard" &&
      bg !== "chalkboard" &&
      bg !== "screen" &&
      color.toLowerCase() === "#ffffff"
    ) {
      setColor("#1e293b")
    }
    setBgMenuOpen(false)
  }

  const handleToggleFullscreen = () => {
    if (document.fullscreenElement === containerRef.current) {
      document.exitFullscreen?.().catch(() => {})
    } else {
      containerRef.current?.requestFullscreen?.().catch(() => {})
    }
  }

  const handleOpenNewSticky = () => {
    setEditingSticky(null)
    setStickyModalOpen(true)
  }

  const handleEditSticky = (note) => {
    setEditingSticky(note)
    setStickyModalOpen(true)
  }

  const handleSaveSticky = (payload) => {
    upsertSticky?.(payload)
    setTool("mouse")
  }

  return (
    <div
      ref={containerRef}
      className="relative flex h-full w-full flex-col overflow-hidden rounded-xl border border-border bg-slate-100 shadow-sm dark:border-darkBorder dark:bg-[#141414]"
    >
      {/* Top header */}
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-border bg-white/95 px-2.5 py-1.5 backdrop-blur-sm dark:border-darkBorder dark:bg-[#1A1A1A]/95 sm:px-3">
        {/* Title */}
        <div className="flex min-w-0 items-center gap-2">
          <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-cath-red-700/10 text-cath-red-700 dark:bg-red-500/20 dark:text-red-400">
            <Presentation size={16} />
          </div>
          <span className="truncate text-sm font-semibold text-slate-900 dark:text-white">
            {copy.title || "Jamboard"}
          </span>
        </div>

        {/* Center pager */}
        <div className="flex items-center gap-1">
          <button
            type="button"
            disabled={currentPageIndex <= 0}
            aria-label={copy.prevPage || "Previous page"}
            title={copy.prevPage || "Previous page"}
            onClick={() => selectPage?.(pages[currentPageIndex - 1]?.id)}
            className={headerIconBtn}
          >
            <ChevronLeft size={16} />
          </button>

          <span className="min-w-[54px] rounded-md bg-slate-100 px-2 py-1 text-center text-xs font-semibold text-slate-700 dark:bg-[#272727] dark:text-neutral-200">
            {pageIndicator}
          </span>

          <button
            type="button"
            disabled={currentPageIndex >= totalPages - 1}
            aria-label={copy.nextPage || "Next page"}
            title={copy.nextPage || "Next page"}
            onClick={() => selectPage?.(pages[currentPageIndex + 1]?.id)}
            className={headerIconBtn}
          >
            <ChevronRight size={16} />
          </button>

          {canManagePages && (
            <>
              <button
                type="button"
                disabled={totalPages >= MAX_JAMBOARD_PAGES}
                aria-label={copy.addPage || "Add page"}
                title={copy.addPage || "Add page"}
                onClick={() => addPage?.()}
                className={headerIconBtn}
              >
                <Plus size={16} />
              </button>
              {totalPages > 1 && (
                <button
                  type="button"
                  aria-label={copy.deletePage || "Delete page"}
                  title={copy.deletePage || "Delete page"}
                  onClick={() => deletePage?.(currentPage?.id)}
                  className={`${headerIconBtn} hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/50 dark:hover:text-red-400`}
                >
                  <Trash2 size={15} />
                </button>
              )}
            </>
          )}

          {!isFollowingLivePage && (
            <button
              type="button"
              onClick={() => syncToLivePage?.()}
              className="ml-1 flex items-center gap-1 rounded-full bg-cath-red-700 px-2.5 py-1 text-[11px] font-semibold text-white shadow-sm transition-colors hover:bg-cath-red-800 dark:bg-red-600 dark:hover:bg-red-500"
            >
              <Radio size={12} className="animate-pulse" />
              <span>{copy.syncLivePage || "Sync to live"}</span>
            </button>
          )}
        </div>

        {/* Right actions */}
        <div className="flex items-center gap-0.5 sm:gap-1">
          {hasActiveScreenShare && canManagePages && (
            <button
              type="button"
              disabled={isSnappingScreen}
              aria-label={copy.snapScreenBtn || "Snap screen to page"}
              title={
                isSnappingScreen
                  ? copy.snappingScreen || "Capturing..."
                  : copy.snapScreenBtn || "Snap screen to page"
              }
              onClick={() => snapScreenShareToJamboard?.()}
              className={headerIconBtn}
            >
              {isSnappingScreen ? (
                <Loader2 size={16} className="animate-spin" />
              ) : (
                <Camera size={16} />
              )}
            </button>
          )}

          {canManagePages && (
            <div ref={bgMenuRef} className="relative">
              <button
                type="button"
                aria-label={copy.background || "Background"}
                title={copy.background || "Background"}
                aria-expanded={bgMenuOpen}
                onClick={() => setBgMenuOpen((open) => !open)}
                className={headerIconBtn}
              >
                <Grid3X3 size={16} />
              </button>
              {bgMenuOpen && (
                <div
                  role="menu"
                  className="absolute right-0 top-full z-40 mt-1.5 w-44 overflow-hidden rounded-xl border border-slate-200 bg-white py-1 text-xs font-medium text-slate-700 shadow-xl dark:border-white/15 dark:bg-neutral-900 dark:text-neutral-100"
                >
                  {JAMBOARD_SELECTABLE_BACKGROUNDS.map((bg) => {
                    const active = (currentPage?.background || "blank") === bg
                    return (
                      <button
                        key={bg}
                        type="button"
                        role="menuitem"
                        onClick={() => handleSelectBackground(bg)}
                        className={`flex w-full items-center justify-between gap-2 px-3 py-2 text-left transition-colors hover:bg-slate-100 dark:hover:bg-white/10 ${
                          active
                            ? "bg-cath-red-700/10 font-semibold text-cath-red-700 dark:bg-red-500/20 dark:text-red-300"
                            : ""
                        }`}
                      >
                        <span className="truncate">
                          {copy[BG_LABEL_KEYS[bg]] || bg}
                        </span>
                        {bg === "screen" ? (
                          <span className="flex shrink-0 items-center gap-1">
                            {hasActiveScreenShare && (
                              <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse motion-reduce:animate-none" />
                            )}
                            <MonitorUp size={13} />
                          </span>
                        ) : bg === "chalkboard" ? (
                          <span className="h-3 w-3 shrink-0 rounded-sm border border-white/20 bg-zinc-900" />
                        ) : (
                          <span className="h-3 w-3 shrink-0 rounded-sm border border-slate-300 bg-white" />
                        )}
                      </button>
                    )
                  })}
                </div>
              )}
            </div>
          )}

          {canToggleLock && (
            <button
              type="button"
              aria-label={
                boardLocked
                  ? copy.unlockBoard || "Unlock editing"
                  : copy.lockBoard || "Lock editing (View-only)"
              }
              title={
                boardLocked
                  ? copy.unlockBoard || "Unlock editing"
                  : copy.lockBoard || "Lock editing (View-only)"
              }
              onClick={() => setBoardLocked?.(!boardLocked)}
              className={`${headerIconBtn} ${
                boardLocked
                  ? "bg-amber-100 text-amber-700 hover:bg-amber-200 dark:bg-amber-500/20 dark:text-amber-300 dark:hover:bg-amber-500/30"
                  : ""
              }`}
            >
              {boardLocked ? <Lock size={16} /> : <LockOpen size={16} />}
            </button>
          )}

          <button
            type="button"
            aria-label={copy.exportPng || "Download PNG"}
            title={copy.exportPng || "Download PNG"}
            onClick={() => exportCurrentPage?.()}
            className={headerIconBtn}
          >
            <Download size={16} />
          </button>

          <button
            type="button"
            aria-label={
              isFullscreen
                ? copy.exitFullscreen || "Exit fullscreen"
                : copy.fullscreen || "Fullscreen"
            }
            title={
              isFullscreen
                ? copy.exitFullscreen || "Exit fullscreen"
                : copy.fullscreen || "Fullscreen"
            }
            onClick={handleToggleFullscreen}
            className={headerIconBtn}
          >
            {isFullscreen ? <Minimize size={16} /> : <Maximize size={16} />}
          </button>

          <button
            type="button"
            aria-label={copy.minimize || "Minimize board"}
            title={copy.minimize || "Minimize board"}
            onClick={() => minimizeJamboard?.()}
            className={headerIconBtn}
          >
            <Minimize2 size={16} />
          </button>

          {canCloseJamboard && (
            <button
              type="button"
              aria-label={copy.closeForAll || "Close Jamboard"}
              title={copy.closeForAll || "Close Jamboard"}
              onClick={() => closeJamboard?.()}
              className={`${headerIconBtn} hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/50 dark:hover:text-red-400`}
            >
              <X size={16} />
            </button>
          )}
        </div>
      </div>

      {/* Canvas stage */}
      <div className="relative flex min-h-0 flex-1 overflow-hidden">
        <JamboardCanvas
          background={currentPage?.background || "blank"}
          backgroundImage={currentPage?.backgroundImage || null}
          screenShareTrackRef={screenShareTrackRef}
          presenterDisplayName={presenterDisplayName}
          canShareScreen={canShareScreen}
          onStartScreenShare={handleToggleScreenShare}
          copy={copy}
          items={currentPage?.items || []}
          liveStrokes={liveStrokes}
          draftShape={draftShape}
          lasers={lasers}
          canEdit={canEditJamboard}
          canModerate={canModerateJamboard}
          authorId={authorId}
          tool={tool}
          color={color}
          width={width}
          onStrokeStart={beginStroke}
          onStrokePoint={extendStroke}
          onStrokeEnd={endStroke}
          onShapeStart={beginShape}
          onShapePoint={extendShape}
          onShapeEnd={endShape}
          onTextCommit={commitText}
          onLaserMove={sendLaserMove}
          onErase={eraseAt}
          onToolChange={setTool}
          onMoveSticky={moveSticky}
          onEditSticky={handleEditSticky}
          onDeleteSticky={deleteSticky}
        />

        <JamboardToolbar
          tool={tool}
          color={color}
          width={width}
          canEdit={canEditJamboard}
          canModerate={canModerateJamboard}
          isPeerCollaborativeRoom={isPeerCollaborativeRoom}
          boardLocked={boardLocked}
          onToolChange={setTool}
          onOpenStickyModal={handleOpenNewSticky}
          onColorChange={setColor}
          onWidthChange={setWidth}
          onUndo={undo}
          onRedo={redo}
          onClear={clearScope}
        />

        <JamboardStickyModal
          open={stickyModalOpen}
          initialNote={editingSticky}
          onSave={handleSaveSticky}
          onClose={() => {
            setStickyModalOpen(false)
            setEditingSticky(null)
          }}
        />
      </div>
    </div>
  )
}

export default JamboardTile

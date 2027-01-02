import { useEffect, useMemo, useRef, useState } from "react"
import {
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  Eye,
  Maximize2,
  Pencil,
  Presentation,
  RefreshCw,
  X,
  ZoomIn,
  ZoomOut,
} from "lucide-react"
import { useLanguage } from "@/shared/context/LanguageContext"
import { sanitizeSlideImageSrc } from "@/store/api/presentationApi"
import {
  ANNOTATION_COLORS,
  ANNOTATION_WIDTHS,
  buildPresentationSurfaceKey,
} from "@/features/video-call/utils/annotationProtocol"
import { resolveAllowAnnotation } from "@/features/video-call/utils/annotationPolicy"
import { CO_HOST_PERMISSIONS, hasCoHostPermission } from "@/features/co-host/constants"
import { useScreenAnnotation } from "@/features/video-call/hooks/useScreenAnnotation"
import AnnotationCanvas from "@/features/video-call/components/annotation/AnnotationCanvas"
import AnnotationToolbar from "@/features/video-call/components/annotation/AnnotationToolbar"

const ZOOM_STEPS = ["fit", 1, 1.25, 1.5, 2]

const isTypingElement = (target) =>
  Boolean(
    target &&
      (target.tagName === "INPUT" ||
        target.tagName === "TEXTAREA" ||
        target.tagName === "SELECT" ||
        target.isContentEditable ||
        target.closest?.("[contenteditable], [data-annotation-text-editor]")),
  )

const PresentationStageTile = ({
  activeState,
  pageUrl,
  pageLoading = false,
  pageError = null,
  pageDimensions = null,
  onRetryPage = null,
  onGoToPage = null,
  onClose = null,
  onRequestTakeover = null,
  canControl = false,
  canTakeOver = false,
  lkRoom = null,
  user = null,
  isHost = false,
  coHost = null,
  roomStateData = null,
  allowAnnotation: allowAnnotationProp,
  moderatorAccountIds = [],
  isLowPower = false,
  readOnly = false,
  isPiP = false,
  t: tProp,
  className = "",
}) => {
  const { t: contextT } = useLanguage()
  const t = tProp ?? contextT
  const copy = t?.rooms?.videoCall?.presentation ?? {}
  const stageCopy = copy.stage ?? {}
  const annotationCopy = t?.rooms?.videoCall?.annotation ?? {}

  const stageRef = useRef(null)
  const imgRef = useRef(null)
  const jumpPopoverRef = useRef(null)

  const [zoom, setZoom] = useState("fit")
  const [isAnnotating, setIsAnnotating] = useState(false)
  const [annotationTool, setAnnotationTool] = useState("mouse")
  const [annotationColor, setAnnotationColor] = useState(ANNOTATION_COLORS[0])
  const [annotationWidth, setAnnotationWidth] = useState(ANNOTATION_WIDTHS[1])
  const [naturalSizeState, setNaturalSizeState] = useState(null)
  const [jumpState, setJumpState] = useState({ key: "", open: false })
  const [jumpInput, setJumpInput] = useState("")

  const presentationId = activeState?.presentationId ?? null
  const currentPage = activeState?.currentPage ?? 1
  const pageCount = activeState?.pageCount ?? 1
  const title = activeState?.title || copy.title || "Presentation"
  const presenterName = activeState?.presenterDisplayName || ""
  const accountId = user?.accountId ?? user?.id ?? null
  const pageKey = `${presentationId ?? ""}:${currentPage}`
  const naturalSize = naturalSizeState?.key === pageKey ? naturalSizeState.size : null
  const jumpOpen = jumpState.open && jumpState.key === pageKey

  const surfaceKey = useMemo(
    () => (presentationId && currentPage >= 1 ? buildPresentationSurfaceKey(presentationId, currentPage) : null),
    [currentPage, presentationId],
  )
  const isPresenter = Boolean(
    accountId != null &&
      activeState?.presenterAccountId != null &&
      String(activeState.presenterAccountId) === String(accountId),
  )
  const coHostCanModerate = hasCoHostPermission(coHost, accountId, CO_HOST_PERMISSIONS.MANAGE_STUDENT_SHARE)
  const effectiveAllowAnnotation =
    typeof allowAnnotationProp === "boolean" ? allowAnnotationProp : resolveAllowAnnotation(roomStateData)

  const annotation = useScreenAnnotation({
    room: lkRoom,
    screenTrackSid: surfaceKey,
    surfaceKey,
    presentationId,
    enabled: Boolean(surfaceKey && !isPiP),
    isPrimary: !readOnly,
    isHost,
    isPresenter,
    coHost,
    coHostCanModerate,
    accountId,
    authorName: user?.fullName || user?.username || "Guest",
    allowAnnotation: effectiveAllowAnnotation,
    moderatorAccountIds,
  })

  const effectiveCanAnnotate = Boolean(!readOnly && !isPiP && annotation.canAnnotate)
  const shouldMountAnnotationCanvas = Boolean(
    !isPiP &&
      surfaceKey &&
      (annotationTool !== "mouse" ||
        (annotation.items?.length ?? 0) > 0 ||
        (annotation.liveStrokes?.length ?? 0) > 0 ||
        (annotation.lasers?.length ?? 0) > 0 ||
        Boolean(annotation.draftShape)),
  )
  const safeSlideSrc = useMemo(() => sanitizeSlideImageSrc(pageUrl), [pageUrl])
  const resolvedPageNaturalSize = pageDimensions ?? naturalSize

  useEffect(() => {
    if (!jumpOpen) return undefined
    const handlePointerDown = (event) => {
      if (jumpPopoverRef.current && !jumpPopoverRef.current.contains(event.target)) {
        setJumpState({ key: pageKey, open: false })
      }
    }
    const handleKeyDown = (event) => {
      if (event.key === "Escape") {
        event.preventDefault()
        setJumpState({ key: pageKey, open: false })
      }
    }
    document.addEventListener("pointerdown", handlePointerDown)
    window.addEventListener("keydown", handleKeyDown)
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown)
      window.removeEventListener("keydown", handleKeyDown)
    }
  }, [jumpOpen, pageKey])

  useEffect(() => {
    if (!canControl || readOnly || pageCount <= 1) return undefined
    const handleKeyDown = (event) => {
      if (isTypingElement(event.target)) return
      if (event.key === "ArrowLeft" || event.key === "PageUp") {
        event.preventDefault()
        onGoToPage?.(currentPage - 1)
      } else if (event.key === "ArrowRight" || event.key === "PageDown") {
        event.preventDefault()
        onGoToPage?.(currentPage + 1)
      }
    }
    window.addEventListener("keydown", handleKeyDown)
    return () => window.removeEventListener("keydown", handleKeyDown)
  }, [canControl, currentPage, onGoToPage, pageCount, readOnly])

  const zoomIndex = ZOOM_STEPS.indexOf(zoom)
  const canZoomOut = zoomIndex > 0
  const canZoomIn = zoomIndex >= 0 && zoomIndex < ZOOM_STEPS.length - 1
  const stepZoom = (delta) => {
    setZoom((prev) => {
      const idx = ZOOM_STEPS.indexOf(prev)
      return ZOOM_STEPS[Math.max(0, Math.min(ZOOM_STEPS.length - 1, idx + delta))]
    })
  }

  const toggleAnnotation = () => {
    const next = !isAnnotating
    setIsAnnotating(next)
    setAnnotationTool(next ? "pen" : "mouse")
  }
  const exitAnnotation = () => {
    setIsAnnotating(false)
    setAnnotationTool("mouse")
  }
  const submitJumpPage = (event) => {
    event.preventDefault()
    const target = Math.trunc(Number(jumpInput))
    if (!Number.isFinite(target)) return
    onGoToPage?.(Math.max(1, Math.min(pageCount, target)))
    setJumpState({ key: pageKey, open: false })
  }

  const pageIndicatorText = (stageCopy.pageIndicator || "{{current}} / {{total}}")
    .replaceAll("{{current}}", () => String(currentPage))
    .replaceAll("{{total}}", () => String(pageCount))
  const presenterBadgeText = presenterName
    ? (stageCopy.presenterBadge || "{{name}} is presenting").replaceAll("{{name}}", () => presenterName)
    : (stageCopy.presenterBadge || "Presenting").replace(/[:：]\s*\{\{name\}\}|\{\{name\}\}/g, "").trim() || "Presenting"
  const stageStyle =
    zoom === "fit"
      ? undefined
      : { width: `${zoom * 100}%`, height: `${zoom * 100}%`, minWidth: "100%", minHeight: "100%" }

  return (
    <div
      className={`relative flex h-full w-full flex-col overflow-hidden rounded-xl border border-slate-200 bg-slate-100 text-slate-900 shadow-sm dark:border-white/10 dark:bg-neutral-950 dark:text-neutral-100 ${className}`}
    >
      {!isPiP && (
        <div className="pointer-events-none absolute inset-x-3 top-3 z-20 flex items-center justify-between gap-2">
          <div className="pointer-events-auto flex min-w-0 max-w-[70%] items-center gap-2 rounded-full border border-slate-200/80 bg-white/90 px-3.5 py-1.5 text-xs font-medium text-slate-800 shadow-md backdrop-blur dark:border-white/15 dark:bg-neutral-900/90 dark:text-neutral-100">
            <Presentation size={15} className="shrink-0 text-cath-red-700 dark:text-red-400" />
            <span className="truncate font-semibold">{title}</span>
            <span className="hidden truncate text-slate-500 sm:inline dark:text-neutral-400">· {presenterBadgeText}</span>
          </div>

          <div className="pointer-events-auto flex shrink-0 items-center gap-2">
            {!canControl && (
              <span className="hidden min-h-[36px] items-center gap-1.5 rounded-full border border-slate-200/80 bg-white/90 px-3 text-xs font-medium text-slate-600 shadow-sm backdrop-blur sm:inline-flex dark:border-white/15 dark:bg-neutral-900/90 dark:text-neutral-300">
                <Eye size={13} />
                <span>{stageCopy.viewingOnly || "Viewing"}</span>
              </span>
            )}
            {canTakeOver && !canControl && !readOnly && (
              <button
                type="button"
                onClick={() => onRequestTakeover?.()}
                className="inline-flex min-h-[44px] items-center justify-center rounded-full border border-slate-200 bg-white/95 px-4 text-xs font-semibold text-slate-800 shadow-md transition-colors hover:bg-slate-100 dark:border-white/15 dark:bg-neutral-900/95 dark:text-neutral-100 dark:hover:bg-neutral-800"
              >
                {stageCopy.takeOverButton || "Take over"}
              </button>
            )}
            {canControl && !readOnly && (
              <button
                type="button"
                onClick={() => onClose?.()}
                aria-label={stageCopy.closePresentation || "Stop presenting"}
                title={stageCopy.closePresentation || "Stop presenting"}
                className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center gap-1.5 rounded-full border border-red-200 bg-white/95 px-3.5 text-xs font-semibold text-cath-red-700 shadow-md transition-colors hover:bg-red-50 dark:border-red-500/30 dark:bg-neutral-900/95 dark:text-red-300 dark:hover:bg-red-950/40"
              >
                <X size={16} />
                <span className="hidden sm:inline">{stageCopy.closePresentation || "Stop"}</span>
              </button>
            )}
          </div>
        </div>
      )}

      <div className="relative flex-1 overflow-auto">
        <div ref={stageRef} style={stageStyle} className="relative flex h-full w-full items-center justify-center p-2">
          {pageLoading && !safeSlideSrc && (
            <div
              role="status"
              aria-label={stageCopy.loadingPage || "Loading slide..."}
              className="flex h-full w-full max-w-4xl animate-pulse flex-col items-center justify-center rounded-xl border border-slate-200 bg-slate-200/80 dark:border-white/10 dark:bg-neutral-800/80"
            >
              <Presentation size={36} className="mb-2 opacity-40" />
              <span className="text-xs font-medium text-slate-500 dark:text-neutral-400">
                {stageCopy.loadingPage || "Loading slide..."}
              </span>
            </div>
          )}

          {pageError && !pageLoading && (
            <div
              role="alert"
              className="flex max-w-sm flex-col items-center gap-3 rounded-2xl border border-red-200 bg-white p-6 text-center shadow-lg dark:border-red-500/30 dark:bg-neutral-900"
            >
              <AlertCircle className="h-8 w-8 text-red-600 dark:text-red-400" />
              <p className="text-sm font-medium text-slate-700 dark:text-neutral-200">
                {stageCopy.pageError || "Could not load this slide."}
              </p>
              <button
                type="button"
                onClick={() => onRetryPage?.()}
                className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-cath-red-700 px-4 text-sm font-semibold text-white transition-colors hover:bg-cath-red-800 dark:bg-red-600 dark:hover:bg-red-500"
              >
                <RefreshCw size={15} />
                <span>{copy.materials?.retryButton || "Retry"}</span>
              </button>
            </div>
          )}

          {safeSlideSrc && !pageError && (
            <img
              ref={imgRef}
              src={safeSlideSrc}
              alt={`${title} - ${currentPage}/${pageCount}`}
              draggable={false}
              onLoad={(event) => {
                const target = event.currentTarget
                if (target.naturalWidth > 0 && target.naturalHeight > 0) {
                  setNaturalSizeState({
                    key: pageKey,
                    size: { width: target.naturalWidth, height: target.naturalHeight },
                  })
                }
              }}
              className="h-full w-full select-none object-contain"
            />
          )}

          {shouldMountAnnotationCanvas && (
            <AnnotationCanvas
              containerRef={stageRef}
              mediaRef={imgRef}
              mediaNaturalSize={resolvedPageNaturalSize}
              items={annotation.items}
              liveStrokes={annotation.liveStrokes}
              draftShape={annotation.draftShape}
              lasers={annotation.lasers}
              readOnly={!effectiveCanAnnotate}
              isLowPower={Boolean(isLowPower)}
              canAnnotate={annotation.canAnnotate}
              tool={annotationTool}
              color={annotationColor}
              width={annotationWidth}
              localAuthorId={accountId}
              onStrokeStart={annotation.beginStroke}
              onStrokePoint={annotation.extendStroke}
              onStrokeEnd={annotation.endStroke}
              onShapeStart={annotation.beginShape}
              onShapePoint={annotation.extendShape}
              onShapeEnd={annotation.endShape}
              onTextCommit={annotation.commitText}
              onLaserMove={annotation.sendLaserMove}
              onErase={annotation.eraseAt}
              onToolChange={setAnnotationTool}
            />
          )}
        </div>
      </div>

      {isAnnotating && !readOnly && !isPiP && (
        <AnnotationToolbar
          tool={annotationTool}
          color={annotationColor}
          width={annotationWidth}
          canModerate={annotation.canModerateAnnotation}
          presenterLocked={annotation.presenterLocked}
          canToggleLock={annotation.canTogglePresenterLock}
          disabled={!annotation.canAnnotate}
          onTogglePresenterLock={() => annotation.setPresenterLock(!annotation.presenterLocked)}
          onToolChange={setAnnotationTool}
          onColorChange={setAnnotationColor}
          onWidthChange={setAnnotationWidth}
          onUndo={annotation.undo}
          onRedo={annotation.redo}
          onClear={annotation.clearScope}
          onExit={exitAnnotation}
        />
      )}

      {!isPiP && (
        <div className="pointer-events-none absolute inset-x-3 bottom-3 z-20 flex flex-wrap items-center justify-center gap-2">
          <div className="pointer-events-auto flex items-center gap-1 rounded-full border border-slate-200/80 bg-white/95 p-1 text-slate-800 shadow-lg backdrop-blur dark:border-white/15 dark:bg-neutral-900/95 dark:text-neutral-100">
            {canControl && !readOnly && (
              <button
                type="button"
                disabled={currentPage <= 1}
                onClick={() => onGoToPage?.(currentPage - 1)}
                aria-label={stageCopy.prevPage || "Previous page"}
                title={stageCopy.prevPage || "Previous page"}
                className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full transition-colors hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-40 dark:hover:bg-white/10"
              >
                <ChevronLeft size={18} />
              </button>
            )}

            <div ref={jumpPopoverRef} className="relative">
              {canControl && !readOnly ? (
                <button
                  type="button"
                  onClick={() => {
                    setJumpInput(String(currentPage))
                    setJumpState((prev) => ({
                      key: pageKey,
                      open: !(prev.open && prev.key === pageKey),
                    }))
                  }}
                  aria-label={stageCopy.jumpToPage || "Jump to page"}
                  title={stageCopy.jumpToPage || "Jump to page"}
                  className="inline-flex min-h-[44px] items-center justify-center rounded-full px-3 text-xs font-semibold tabular-nums transition-colors hover:bg-slate-100 dark:hover:bg-white/10"
                >
                  {pageIndicatorText}
                </button>
              ) : (
                <span className="inline-flex min-h-[44px] items-center justify-center px-3 text-xs font-semibold tabular-nums">
                  {pageIndicatorText}
                </span>
              )}

              {jumpOpen && canControl && !readOnly && (
                <form
                  onSubmit={submitJumpPage}
                  className="absolute bottom-full left-1/2 mb-2 flex -translate-x-1/2 items-center gap-1.5 rounded-xl border border-slate-200 bg-white p-2 shadow-xl dark:border-white/15 dark:bg-neutral-900"
                >
                  <label className="sr-only" htmlFor="presentation-jump-input">
                    {stageCopy.jumpLabel || "Page"}
                  </label>
                  <input
                    id="presentation-jump-input"
                    type="number"
                    min={1}
                    max={pageCount}
                    value={jumpInput}
                    onChange={(event) => setJumpInput(event.target.value)}
                    className="h-10 w-16 rounded-lg border border-slate-200 bg-slate-50 px-2 text-center text-sm font-semibold text-slate-900 focus:border-cath-red-600 focus:outline-none dark:border-white/15 dark:bg-neutral-800 dark:text-white"
                  />
                  <button
                    type="submit"
                    className="inline-flex min-h-[44px] items-center justify-center rounded-lg bg-cath-red-700 px-3 text-xs font-semibold text-white hover:bg-cath-red-800 dark:bg-red-600 dark:hover:bg-red-500"
                  >
                    {stageCopy.jumpLabel || "Go"}
                  </button>
                </form>
              )}
            </div>

            {canControl && !readOnly && (
              <button
                type="button"
                disabled={currentPage >= pageCount}
                onClick={() => onGoToPage?.(currentPage + 1)}
                aria-label={stageCopy.nextPage || "Next page"}
                title={stageCopy.nextPage || "Next page"}
                className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full transition-colors hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-40 dark:hover:bg-white/10"
              >
                <ChevronRight size={18} />
              </button>
            )}

            <span className="mx-0.5 h-6 w-px bg-slate-200 dark:bg-white/15" />

            <button
              type="button"
              disabled={!canZoomOut}
              onClick={() => stepZoom(-1)}
              aria-label={stageCopy.zoomOut || "Zoom out"}
              title={stageCopy.zoomOut || "Zoom out"}
              className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full transition-colors hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-40 dark:hover:bg-white/10"
            >
              <ZoomOut size={16} />
            </button>

            <button
              type="button"
              onClick={() => setZoom("fit")}
              aria-label={stageCopy.zoomFit || "Fit to view"}
              title={stageCopy.zoomFit || "Fit to view"}
              className="inline-flex min-h-[44px] items-center justify-center gap-1 rounded-full px-2.5 text-xs font-semibold tabular-nums transition-colors hover:bg-slate-100 dark:hover:bg-white/10"
            >
              <Maximize2 size={13} />
              <span>{zoom === "fit" ? stageCopy.zoomFit || "Fit" : `${Math.round(zoom * 100)}%`}</span>
            </button>

            <button
              type="button"
              disabled={!canZoomIn}
              onClick={() => stepZoom(1)}
              aria-label={stageCopy.zoomIn || "Zoom in"}
              title={stageCopy.zoomIn || "Zoom in"}
              className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full transition-colors hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-40 dark:hover:bg-white/10"
            >
              <ZoomIn size={16} />
            </button>

            {effectiveCanAnnotate && (
              <>
                <span className="mx-0.5 h-6 w-px bg-slate-200 dark:bg-white/15" />
                <button
                  type="button"
                  aria-pressed={isAnnotating}
                  onClick={toggleAnnotation}
                  aria-label={stageCopy.annotateToggle || annotationCopy.button || "Annotate"}
                  title={stageCopy.annotateToggle || annotationCopy.button || "Annotate"}
                  className={`inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-full px-3.5 text-xs font-semibold transition-colors ${
                    isAnnotating
                      ? "bg-cath-red-700 text-white hover:bg-cath-red-800 dark:bg-red-600 dark:hover:bg-red-500"
                      : "hover:bg-slate-100 dark:hover:bg-white/10"
                  }`}
                >
                  <Pencil size={15} />
                  <span className="hidden sm:inline">
                    {stageCopy.annotateToggle || annotationCopy.button || "Annotate"}
                  </span>
                </button>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  )
}

export default PresentationStageTile

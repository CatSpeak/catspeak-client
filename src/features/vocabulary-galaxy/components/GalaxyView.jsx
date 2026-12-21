import React, { useCallback, useEffect, useMemo, useRef, useState } from "react"
import {
  Check,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  RotateCcw,
  X,
  ZoomIn,
  ZoomOut,
} from "lucide-react"
import { useLanguage } from "@/shared/context/LanguageContext"
import IconButton from "@/shared/components/ui/buttons/IconButton"
import PillButton from "@/shared/components/ui/buttons/PillButton"
import Switch from "@/shared/components/ui/inputs/Switch"
import { useGalaxyEngine } from "../hooks/useGalaxyEngine"
import { useGalaxyControls } from "../hooks/useGalaxyControls"
import { GALAXY_STATE_COLORS, GALAXY_STATE_LABELS } from "../core/galaxyState"
import { GALAXY_CLUSTERS, MOCK_GALAXY_WORDS } from "../mocks/mockGalaxyData"

const SHOW_STATS = import.meta.env.DEV

/**
 * Ngân hà từ vựng (FE-01). Dữ liệu vào qua props -> S4 chỉ cần thay `words`/`clusters` bằng API thật.
 * Bố cục Grand Design xoắn ốc 4 nhánh tự nhiên, không bị vón cục theo chủ đề,
 * không có đường tròn giới hạn cứng ở rìa ngoài.
 */
const GalaxyView = ({
  words = MOCK_GALAXY_WORDS,
  clusters = GALAXY_CLUSTERS,
  onWordClick = null,
  onLearnWord = null,
  showLegend = true,
  compact = false,
  className = "",
}) => {
  const { t } = useLanguage()
  const g = t?.vocabularyGalaxy || {}
  const stateLabel = (s) => g.states?.[s] || GALAXY_STATE_LABELS[s]

  const canvasRef = useRef(null)
  const containerRef = useRef(null)
  const tooltipRef = useRef(null)
  const statsRef = useRef(null)
  const [isFullscreen, setIsFullscreen] = useState(false)

  const toggleFullscreen = useCallback(async () => {
    const el = containerRef.current
    if (!el) return
    try {
      if (!document.fullscreenElement) {
        await el.requestFullscreen?.()
      } else {
        await document.exitFullscreen?.()
      }
    } catch (err) {
      console.warn("Fullscreen toggle failed:", err)
    }
  }, [])

  useEffect(() => {
    const onFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement))
    }
    document.addEventListener("fullscreenchange", onFsChange)
    return () => document.removeEventListener("fullscreenchange", onFsChange)
  }, [])

  const {
    layout,
    cameraRef,
    hoverIndex,
    selectedStarIndex,
    selectStar,
    isAutoRotating,
    toggleAutoRotate,
    showNebula,
    toggleNebula,
    isWebGL,
    resetView,
    setFaceOnView,
    setEdgeOnView,
    zoomIn,
    zoomOut,
    controls,
    pickAt,
    focusStar,
  } = useGalaxyEngine({
    words,
    clusters,
    canvasRef,
    tooltipRef,
    statsRef: SHOW_STATS ? statsRef : undefined,
  })
  useGalaxyControls(canvasRef, cameraRef, controls)

  // Chỉ mở quick flashcard khi click chọn sao (hover chỉ sáng sao + cursor pointer)
  const isPinned = selectedStarIndex >= 0
  // Từ vừa bấm "Học từ" trong phiên này: nút đổi sang trạng thái "Đã học" thay vì biến mất.
  const [learnedIds, setLearnedIds] = useState(() => new Set())
  const activeWord = isPinned ? words[selectedStarIndex] : null

  const activeCluster = useMemo(
    () =>
      activeWord?.clusterId
        ? clusters.find((c) => c.id === activeWord.clusterId)
        : null,
    [activeWord, clusters],
  )

  // Đếm số sao theo mức để dựng legend
  const counts = useMemo(() => {
    const c = { 0: 0, 1: 0, 2: 0, 3: 0 }
    words.forEach((w) => {
      c[w.aState ?? 0] = (c[w.aState ?? 0] ?? 0) + 1
    })
    return c
  }, [words])

  const handleClick = (e) => {
    // Nếu vừa mới kéo chuột (drag) để xoay hoặc pan thì tuyệt đối không bắt click nhầm sao
    if (controls.didDragRecentlyRef?.current) return

    controls.onInteract?.()

    const rect = canvasRef.current?.getBoundingClientRect()
    if (!rect) return
    const x = e.clientX - rect.left
    const y = e.clientY - rect.top

    // Ưu tiên cao nhất: nếu con trỏ chuột đang hover trúng một sao, lấy chính xác sao đó!
    let clickedIdx = hoverIndex >= 0 ? hoverIndex : -1
    if (clickedIdx < 0) {
      // Nếu click trực tiếp không qua hover (hoặc touch click), pick với bán kính 14px khớp với hover
      clickedIdx = pickAt(x, y, 14)
    }
    if (clickedIdx < 0) {
      // Fallback dung sai nhẹ cho thao tác chạm trên màn hình cảm ứng
      clickedIdx = pickAt(x, y, 18)
    }

    if (clickedIdx >= 0) {
      const word = words[clickedIdx]
      focusStar(clickedIdx)
      selectStar(clickedIdx)
      if (onWordClick && word) onWordClick(word)
    } else {
      selectStar(-1)
      cameraRef.current?.unlock()
    }
    e.currentTarget.blur?.()
  }

  const handleDoubleClick = () => {
    if (hoverIndex < 0 && selectedStarIndex < 0) {
      resetView()
    }
  }

  const handleCloseCard = (e) => {
    e.stopPropagation()
    selectStar(-1)
    cameraRef.current?.unlock()
  }

  return (
    <div
      ref={containerRef}
      className={`relative isolate overflow-hidden border-t border-border dark:border-darkBorder bg-[#161925] ${className}`}
    >
      {/* Top-Left: Stats & Controls Hint */}
      <div className="pointer-events-none absolute left-4 top-4 z-10 flex flex-col gap-1 rounded border border-white/15 bg-black/50 px-2 py-1 text-white/70 backdrop-blur-md">
        <div className="flex items-center gap-2">
          {SHOW_STATS && (
            <span ref={statsRef} className="text-xs text-emerald-300" />
          )}
          {!isWebGL && (
            <span className="text-xs text-amber-300">
              {g.fallback || "(Canvas 2D mode)"}
            </span>
          )}
        </div>

        {/* Mobile / Tablet: Chạm cảm ứng (Touch Controls) */}
        <div className="flex flex-col gap-1 text-xs text-white/60 md:hidden">
          {(
            g.hintTouch || [
              "- 1 ngón kéo để xoay",
              "- Chụm 2 ngón để thu phóng",
              "- 2 ngón kéo để di chuyển",
            ]
          ).map((line, i) => (
            <span key={i}>{line}</span>
          ))}
        </div>

        {/* Laptop / Desktop: Chuột (Mouse Controls) */}
        <div className="hidden flex-col gap-1 text-xs text-white/60 md:flex">
          {(
            g.hintMouse || [
              "- Kéo chuột để xoay",
              "- Cuộn chuột để thu phóng",
              "- Chuột phải để di chuyển",
            ]
          ).map((line, i) => (
            <span key={i}>{line}</span>
          ))}
        </div>
      </div>

      <canvas
        ref={canvasRef}
        onClick={handleClick}
        onDoubleClick={handleDoubleClick}
        className={`absolute inset-0 h-full w-full touch-none select-none ${hoverIndex >= 0 || isPinned ? "cursor-pointer" : "cursor-grab active:cursor-grabbing"}`}
        aria-label={g.canvasLabel || "Vocabulary galaxy"}
        role="img"
      />

      {/* Quick Flashcard (Tự động ghim khi bấm, kèm nút đóng X) */}
      <div
        ref={tooltipRef}
        data-side="right"
        data-vert="above"
        className="group absolute left-0 top-0 z-20 will-change-transform"
        style={{
          visibility: activeWord ? "visible" : "hidden",
          pointerEvents: isPinned ? "auto" : "none",
        }}
      >
        {activeWord && (
          <div
            className="absolute w-60 rounded-xl border border-white/20 bg-[#0d1226]/95 p-4 text-white shadow-2xl backdrop-blur-md transition-all
              group-data-[side=right]:left-4 group-data-[side=right]:right-auto
              group-data-[side=left]:right-4 group-data-[side=left]:left-auto
              group-data-[vert=above]:bottom-4 group-data-[vert=above]:top-auto
              group-data-[vert=below]:top-4 group-data-[vert=below]:bottom-auto"
          >
            {/* Nút đóng card khi đang ghim */}
            {isPinned && (
              <IconButton
                onClick={handleCloseCard}
                variant="iconOnly"
                title="Close card"
                aria-label="Close card"
                className="absolute right-2 top-2"
              >
                <X />
              </IconButton>
            )}

            <div className="pr-6 text-2xl sm:text-3xl md:text-4xl font-bold">
              {activeWord.word}
            </div>
            <div className="mt-1 text-sm text-cyan-200/80">
              {activeWord.pinyin}
            </div>
            <div className="mt-2 border-t border-white/15 pt-2 text-sm">
              {activeWord.meaning}
            </div>
            <div className="mt-2 flex items-center justify-between gap-2">
              <div className="flex min-w-0 flex-col gap-2">
                {activeCluster && (
                  <div className="flex items-center gap-1 text-xs text-white/60">
                    <span
                      className="h-2 w-2 shrink-0 rounded-full"
                      style={{ background: activeCluster.color }}
                    />
                    <span className="truncate">{activeCluster.label}</span>
                  </div>
                )}
                <div className="flex items-center gap-1 text-xs text-white/80">
                  <span
                    className="h-2 w-2 shrink-0 rounded-full"
                    style={{
                      background: GALAXY_STATE_COLORS[activeWord.aState ?? 0],
                    }}
                  />
                  {stateLabel(activeWord.aState ?? 0)}
                </div>
              </div>

              {/* Nút Học từ cho từ chưa học; bấm xong chuyển sang "Đã học" */}
              {onLearnWord &&
                ((activeWord.aState ?? 0) === 0 ? (
                  <PillButton
                    variant="primary"
                    onClick={(e) => {
                      e.stopPropagation()
                      setLearnedIds((prev) => new Set(prev).add(activeWord.id))
                      onLearnWord(activeWord)
                    }}
                    className="shrink-0"
                  >
                    {g.learnWord || "Học từ"}
                  </PillButton>
                ) : (
                  learnedIds.has(activeWord.id) && (
                    <PillButton
                      variant="transparent"
                      startIcon={<Check />}
                      disabled
                      className="shrink-0"
                    >
                      {g.learned || "Đã học"}
                    </PillButton>
                  )
                ))}
            </div>
          </div>
        )}
      </div>

      {/* Legend 4 mức trạng thái */}
      {showLegend && !compact && (
        <div className="pointer-events-none absolute right-4 top-4 flex flex-col gap-1 rounded border border-white/15 bg-black/50 px-2 py-1 backdrop-blur-md">
          {[0, 1, 2, 3].map((s) => (
            <div
              key={s}
              className="flex items-center gap-2 text-xs text-white/75"
            >
              <span
                className="h-2 w-2 rounded-full"
                style={{ background: GALAXY_STATE_COLORS[s] }}
              />
              <span>{GALAXY_STATE_LABELS[s]}</span>
              <span className="ml-auto text-xs text-white/40">
                {counts[s] ?? 0}
              </span>
            </div>
          ))}
        </div>
      )}

      {/* Điều khiển góc dưới bên phải */}
      {!compact && (
        <div className="pointer-events-none absolute bottom-4 right-4 flex items-center justify-end">
          <div className="pointer-events-auto flex items-center gap-2">
            {/* Pill controls: Nebula + Top/Side camera presets */}
            <div className="flex items-center gap-2">
              <div className="flex h-10 items-center gap-2 rounded-full border border-white/15 bg-black/50 pl-4 pr-2 backdrop-blur-md">
                <span className="text-sm font-medium text-white/90">
                  {g.nebula || "Nebula"}
                </span>
                <Switch
                  checked={showNebula}
                  onChange={toggleNebula}
                  aria-label={g.nebula || "Toggle nebula"}
                />
              </div>
              <PillButton
                title={g.faceOn || "Top view (face-on)"}
                aria-label={g.faceOn || "Top view (face-on)"}
                onClick={setFaceOnView}
                variant="transparent"
                innerClassName="border-white/15 bg-black/50"
              >
                {g.topView || "Top"}
              </PillButton>
              <PillButton
                title={g.edgeOn || "Side view (edge-on)"}
                aria-label={g.edgeOn || "Side view (edge-on)"}
                onClick={setEdgeOnView}
                variant="transparent"
                innerClassName="border-white/15 bg-black/50"
              >
                {g.sideView || "Side"}
              </PillButton>
            </div>

            <div className="h-6 w-px bg-white/15" aria-hidden="true" />

            {/* Icon controls: Play/Pause, Zoom, Reset, Fullscreen */}
            <div className="flex items-center">
              <IconButton
                title={
                  isAutoRotating
                    ? g.pauseRotate || "Pause rotation"
                    : g.playRotate || "Play rotation"
                }
                aria-label={
                  isAutoRotating
                    ? g.pauseRotate || "Pause rotation"
                    : g.playRotate || "Play rotation"
                }
                onClick={toggleAutoRotate}
                variant="overlay"
                innerClassName="border border-white/15 backdrop-blur-md"
              >
                {isAutoRotating ? <Pause /> : <Play />}
              </IconButton>
              <IconButton
                title={g.zoomIn || "Zoom in"}
                aria-label={g.zoomIn || "Zoom in"}
                onClick={() => zoomIn(5)}
                variant="overlay"
                innerClassName="border border-white/15 backdrop-blur-md"
              >
                <ZoomIn />
              </IconButton>
              <IconButton
                title={g.zoomOut || "Zoom out"}
                aria-label={g.zoomOut || "Zoom out"}
                onClick={() => zoomOut(5)}
                variant="overlay"
                innerClassName="border border-white/15 backdrop-blur-md"
              >
                <ZoomOut />
              </IconButton>
              <IconButton
                title={g.resetView || "Reset view"}
                aria-label={g.resetView || "Reset view"}
                onClick={resetView}
                variant="overlay"
                innerClassName="border border-white/15 backdrop-blur-md"
              >
                <RotateCcw />
              </IconButton>
              <IconButton
                title={
                  isFullscreen
                    ? g.exitFullscreen || "Exit fullscreen"
                    : g.fullscreen || "Fullscreen"
                }
                aria-label={
                  isFullscreen
                    ? g.exitFullscreen || "Exit fullscreen"
                    : g.fullscreen || "Fullscreen"
                }
                onClick={toggleFullscreen}
                variant="overlay"
                innerClassName="border border-white/15 backdrop-blur-md"
              >
                {isFullscreen ? <Minimize2 /> : <Maximize2 />}
              </IconButton>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

export default GalaxyView

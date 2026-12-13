/* eslint-disable react-refresh/only-export-components */
import React, { memo, useCallback, useEffect, useMemo, useState } from "react"
import { useLanguage } from "@/shared/context/LanguageContext"
import ReelCard from "../cards/ReelCard"

const CARD_CHROME_HEIGHT_RATIO = 0.42
const DEFAULT_MEDIA_HEIGHT_RATIO = 1.33

/**
 * Resolve responsive Masonry column count matching Tailwind breakpoints:
 * - < 640px (mobile): 2 columns
 * - 640px - 1023px (sm/md): 3 columns
 * - 1024px - 1279px (lg): 4 columns
 * - >= 1280px (xl): 5 columns
 */
export function resolveMasonryColumnCount(viewportWidth) {
  if (!Number.isFinite(viewportWidth) || viewportWidth <= 0) return 4
  if (viewportWidth >= 1280) return 5
  if (viewportWidth >= 1024) return 4
  if (viewportWidth >= 640) return 3
  return 2
}

function estimateMediaHeightRatio(reel, measuredRatios) {
  const measured = measuredRatios?.[reel.id]
  if (Number.isFinite(measured) && measured > 0) {
    return measured
  }
  if (reel.videoWidth > 0 && reel.videoHeight > 0) {
    return reel.videoHeight / reel.videoWidth
  }
  return DEFAULT_MEDIA_HEIGHT_RATIO
}

/**
 * True Pinterest-style Shortest-Column Masonry distributor:
 * Places each item left-to-right into the currently shortest column so:
 * 1. Every column (1..N) is guaranteed to receive cards when reels.length >= N
 *    (eliminating CSS `column-count` empty right-hand columns).
 * 2. Ultra-tall cards in one column naturally cause subsequent cards to flow into
 *    shorter neighboring columns to keep bottom edges balanced.
 * 3. Appending new pages during infinite scroll never reshuffles cards above.
 */
export function distributeReelsIntoMasonryColumns(
  reels,
  columnCount,
  measuredRatios = {},
) {
  const safeCount = Math.max(1, Number(columnCount) || 2)
  const columns = Array.from({ length: safeCount }, () => [])
  const columnHeights = new Array(safeCount).fill(0)

  reels.forEach((reel, index) => {
    let targetCol = 0
    let minHeight = columnHeights[0]

    for (let col = 1; col < safeCount; col++) {
      if (columnHeights[col] < minHeight - 0.001) {
        minHeight = columnHeights[col]
        targetCol = col
      }
    }

    columns[targetCol].push({ reel, index })
    const mediaHeightRatio = estimateMediaHeightRatio(reel, measuredRatios)
    columnHeights[targetCol] += mediaHeightRatio + CARD_CHROME_HEIGHT_RATIO
  })

  return columns
}

/**
 * Pinterest-style masonry grid of reel cards.
 * Preserves each card's natural thumbnail/video aspect ratio (9:16, 16:9, 1:1, etc.)
 * while balancing cards across all responsive columns without leaving trailing columns empty.
 *
 * @param {{ reels: Reel[], onReelClick: (reel: Reel) => void }} props
 */
const ReelGrid = memo(function ReelGrid({ reels, onReelClick }) {
  const { t } = useLanguage()
  const [columnCount, setColumnCount] = useState(() =>
    typeof window !== "undefined"
      ? resolveMasonryColumnCount(window.innerWidth)
      : 4,
  )
  const [measuredRatios, setMeasuredRatios] = useState({})

  useEffect(() => {
    if (typeof window === "undefined") return undefined

    const handleResize = () => {
      const nextCount = resolveMasonryColumnCount(window.innerWidth)
      setColumnCount((prev) => (prev === nextCount ? prev : nextCount))
    }

    handleResize()
    window.addEventListener("resize", handleResize)
    return () => window.removeEventListener("resize", handleResize)
  }, [])

  const handleAspectRatioDetected = useCallback((reelId, heightOverWidth) => {
    if (!reelId || !Number.isFinite(heightOverWidth) || heightOverWidth <= 0) {
      return
    }
    const rounded = Math.round(heightOverWidth * 1000) / 1000
    setMeasuredRatios((prev) => {
      if (prev[reelId] !== undefined && Math.abs(prev[reelId] - rounded) < 0.01) {
        return prev
      }
      return { ...prev, [reelId]: rounded }
    })
  }, [])

  const columns = useMemo(
    () => distributeReelsIntoMasonryColumns(reels, columnCount, measuredRatios),
    [reels, columnCount, measuredRatios],
  )

  if (reels.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-20 text-center px-4">
        <svg
          className="w-12 h-12 text-gray-300 mb-4"
          width="48"
          height="48"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <polygon points="23 7 16 12 23 17 23 7" />
          <rect x="1" y="5" width="15" height="14" rx="2" ry="2" />
        </svg>
        <span className="text-lg font-bold text-gray-700 dark:text-neutral-200 mb-2">
          {t.catSpeak.reels.noReelsFound}
        </span>
        <span className="text-sm text-gray-400">
          {t.catSpeak.reels.trySelectingDifferentTag}
        </span>
      </div>
    )
  }

  return (
    <div
      data-testid="reel-masonry-grid"
      data-column-count={columnCount}
      style={{
        gridTemplateColumns: `repeat(${columnCount}, minmax(0, 1fr))`,
      }}
      className="grid gap-3 sm:gap-4 w-full mx-auto items-start"
    >
      {columns.map((columnItems, colIndex) => (
        <div
          key={`reel-masonry-col-${colIndex}`}
          data-masonry-column={colIndex}
          className="flex flex-col gap-4 min-w-0 w-full"
        >
          {columnItems.map(({ reel, index }) => (
            <ReelCard
              key={reel.id}
              reel={reel}
              index={index}
              onSelect={onReelClick}
              onAspectRatioDetected={handleAspectRatioDetected}
            />
          ))}
        </div>
      ))}
    </div>
  )
})

export default ReelGrid

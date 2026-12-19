import React, { memo, useEffect, useState } from "react"
import { resolveMasonryColumnCount } from "./ReelGrid"

/**
 * Heights cycled to mimic the masonry visual during loading.
 */
const SKELETON_HEIGHTS = [260, 320, 220, 280, 340, 240, 300, 250]

/**
 * Skeleton placeholder grid displayed while reels are loading.
 * Uses the same Shortest-Column Masonry structure as ReelGrid so all columns fill evenly.
 *
 * @param {{ count?: number }} props
 */
const ReelGridSkeleton = memo(function ReelGridSkeleton({ count = 12 }) {
  const [columnCount, setColumnCount] = useState(() =>
    typeof window !== "undefined"
      ? resolveMasonryColumnCount(window.innerWidth)
      : 4,
  )

  useEffect(() => {
    if (typeof window === "undefined") return undefined
    const onResize = () => {
      const next = resolveMasonryColumnCount(window.innerWidth)
      setColumnCount((prev) => (prev === next ? prev : next))
    }
    onResize()
    window.addEventListener("resize", onResize)
    return () => window.removeEventListener("resize", onResize)
  }, [])

  const columns = Array.from({ length: columnCount }, () => [])
  const colHeights = new Array(columnCount).fill(0)

  for (let i = 0; i < count; i++) {
    const h = SKELETON_HEIGHTS[i % SKELETON_HEIGHTS.length]
    let targetCol = 0
    for (let c = 1; c < columnCount; c++) {
      if (colHeights[c] < colHeights[targetCol]) {
        targetCol = c
      }
    }
    columns[targetCol].push({ key: i, height: h })
    colHeights[targetCol] += h + 64
  }

  return (
    <div
      style={{
        gridTemplateColumns: `repeat(${columnCount}, minmax(0, 1fr))`,
      }}
      className="grid gap-3 sm:gap-4 w-full items-start"
    >
      {columns.map((items, colIdx) => (
        <div key={colIdx} className="flex flex-col gap-4 min-w-0 w-full">
          {items.map((item) => (
            <div key={item.key} className="w-full">
              <div
                className="bg-gray-200 dark:bg-[#272727] animate-pulse rounded-[20px] w-full"
                style={{ height: item.height }}
              />
              {/* Footer skeleton */}
              <div className="px-3 py-2.5">
                <div
                  className="bg-gray-200 dark:bg-[#272727] animate-pulse rounded-md w-4/5 mb-2"
                  style={{ height: 14 }}
                />
                <div className="flex items-center gap-1.5">
                  <div
                    className="bg-gray-200 dark:bg-[#272727] animate-pulse rounded-full"
                    style={{ width: 22, height: 22 }}
                  />
                  <div
                    className="bg-gray-200 dark:bg-[#272727] animate-pulse rounded-md"
                    style={{ height: 12, width: 80 }}
                  />
                </div>
              </div>
            </div>
          ))}
        </div>
      ))}
    </div>
  )
})

export default ReelGridSkeleton

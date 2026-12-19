import React from "react"
import { AlertTriangle } from "lucide-react"
import Skeleton from "@/shared/components/ui/indicators/Skeleton"

/**
 * StorageBar — displays the user's recording storage usage as a visual progress bar.
 * Mimics Google Drive's storage UI.
 *
 * @param {{ usedMb: number, limitMb: number, usagePercent: number, isQuotaExceeded: boolean, isLoading: boolean }} props
 */
const StorageBar = ({
  usedMb = 0,
  limitMb = 0,
  usagePercent = 0,
  isQuotaExceeded = false,
  isLoading = false,
  t,
}) => {
  // Clamp percentage to 0-100 for the bar width
  const clampedPercent = Math.min(Math.max(usagePercent, 0), 100)

  // Format storage helper
  const formatStorage = (mb) => {
    if (mb >= 1024) {
      const gb = mb / 1024
      return `${gb % 1 === 0 ? gb : gb.toFixed(1)} GB`
    }
    return `${Math.round(mb)} MB`
  }

  const usedFormatted = formatStorage(usedMb)
  const limitFormatted = formatStorage(limitMb)

  // Mimic Drive's primary blue. If quota exceeded, use red.
  const barColor = isQuotaExceeded ? "bg-red-500" : "bg-blue-500"

  if (isLoading) {
    return (
      <div aria-hidden="true" className="w-full">
        <div className="mb-2 flex h-9 items-end gap-2 pb-1">
          <Skeleton className="h-7 w-28" />
          <Skeleton className="h-3.5 w-24" />
        </div>
        <Skeleton className="h-2 w-full rounded-full" />
        <div className="mt-4 flex h-4 items-center gap-1">
          <Skeleton className="size-2 rounded-full" />
          <Skeleton className="h-3 w-16" />
        </div>
      </div>
    )
  }

  return (
    <div className="w-full">
      {/* Header text */}
      <div className="flex items-baseline mb-2">
        <span className="text-3xl text-gray-800 dark:text-white">
          {usedFormatted}
        </span>
        <span className="text-sm text-secondary ml-2">
          {t?.recordings?.storage?.limit_used?.replace(
            "{{limit}}",
            limitFormatted,
          ) || `of ${limitFormatted} used`}
        </span>
      </div>

      {/* Progress bar */}
      <div className="h-2 w-full bg-gray-100 dark:bg-[#272727] rounded-full overflow-hidden flex">
        <div
          className={`h-full rounded-full transition-all duration-500 ease-out ${barColor}`}
          style={{ width: `${clampedPercent}%` }}
        />
      </div>

      {/* Legend */}
      <div className="mt-4 flex items-center justify-between">
        <div className="flex items-center gap-4 text-xs font-medium text-gray-600 dark:text-neutral-300">
          <div className="flex items-center gap-1">
            <div className={`w-2 h-2 rounded-full ${barColor}`} />
            <span>{t?.recordings?.storage?.title || "Recordings"}</span>
          </div>
        </div>

        {isQuotaExceeded && (
          <div className="flex items-center gap-1 text-xs text-red-600">
            <AlertTriangle className="h-2 w-2" />
            <span>
              {t?.recordings?.storage?.quotaExceeded || "Storage full"}
            </span>
          </div>
        )}
      </div>
    </div>
  )
}

export default StorageBar

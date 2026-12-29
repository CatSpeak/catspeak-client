import { memo } from "react"
import { useTimezone } from "@/shared/hooks/useTimezone"

/**
 * DateSeparator — horizontal line with date label between message groups.
 */
const DateSeparator = memo(({ timestamp }) => {
  const { formatDate } = useTimezone()

  return (
    <div className="flex items-center justify-center py-3 px-4">
      <span className="text-xs font-semibold text-[#990011] dark:text-red-400 whitespace-nowrap">
        {formatDate(timestamp)}
      </span>
    </div>
  )
})

DateSeparator.displayName = "DateSeparator"

export default DateSeparator

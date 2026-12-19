import { useNavigate } from "react-router-dom"
import Avatar from "@/shared/components/ui/Avatar"
import { getProfilePath } from "@/shared/utils/navigation"
import { getSafeMediaUrl } from "@/shared/utils/imageUtils"

/**
 * Compact creator identity row used by calendar event cards and detail panels.
 */
const EventCreatorRow = ({
  creatorId,
  creatorName,
  creatorAvatarUrl,
  label,
  size = 22,
  onNavigate,
  className = "",
}) => {
  const navigate = useNavigate()

  if (!creatorName) return null

  const content = (
    <>
      <Avatar
        size={size}
        src={getSafeMediaUrl(creatorAvatarUrl)}
        name={creatorName}
        clickable={false}
        hoverScale={false}
      />
      {label && (
        <span className="shrink-0 text-xs text-gray-500 dark:text-neutral-400">
          {label}
        </span>
      )}
      <span className="truncate text-sm text-gray-700 dark:text-neutral-300">
        {creatorName}
      </span>
    </>
  )

  if (!creatorId) {
    return (
      <div className={`flex min-w-0 items-center gap-2 ${className}`}>
        {content}
      </div>
    )
  }

  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation()
        onNavigate?.()
        navigate(getProfilePath(creatorId))
      }}
      className={`flex min-w-0 max-w-full items-center gap-2 text-left hover:opacity-80 transition-opacity ${className}`}
    >
      {content}
    </button>
  )
}

export default EventCreatorRow

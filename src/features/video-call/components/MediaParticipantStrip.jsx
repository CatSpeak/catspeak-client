import { useEffect, useMemo } from "react"
import { Users } from "lucide-react"
import VideoTile from "@/features/video-call/components/VideoTile"
import { useGlobalVideoCall } from "@/features/video-call/context/GlobalVideoCallProvider"
import { getVisibleStripParticipants } from "@/features/video-call/utils/stripParticipants"

/** Fixed cells per row — never scrolls; extras collapse into the +N cell. */
const STRIP_MAX_CELLS = 4
/**
 * Compact strip of camera tiles shown below the watch-together media
 * spotlight, so participants remain visible while everyone watches.
 * Fixed cell count per row (no scroll) + "+N" cell — never overlays video.
 */
const MediaParticipantStrip = ({ participants }) => {
  let globalCall = null
  try {
    // eslint-disable-next-line react-hooks/rules-of-hooks
    globalCall = useGlobalVideoCall()
  } catch {
    globalCall = null
  }
  const openParticipantList = globalCall?.setActiveSidePanel ?? null
  const reportLayoutSubscriptionState =
    globalCall?.reportLayoutSubscriptionState ?? null

  const total = (participants || []).length
  // Room for the +N cell when crowded: 3 videos + 1 overflow = 4 cells.
  const visibleCount = total > STRIP_MAX_CELLS ? STRIP_MAX_CELLS - 1 : total
  const visible = getVisibleStripParticipants(participants, visibleCount)

  const visibleIdsJson = useMemo(() => {
    const ids = visible
      .filter((p) => p && !p.isLocal && p.identity)
      .map((p) => p.identity)
    ids.sort()
    return JSON.stringify(ids)
  }, [visible])

  useEffect(() => {
    if (typeof reportLayoutSubscriptionState !== "function") return
    reportLayoutSubscriptionState({
      visibleParticipantIds: JSON.parse(visibleIdsJson),
      spotlightParticipantId: null,
      isStripCollapsed: false,
    })
  }, [reportLayoutSubscriptionState, visibleIdsJson])

  if (visible.length === 0) return null

  const overflowCount = total - visible.length

  return (
    <section aria-label="Đang cùng xem" className="w-full shrink-0">
      <div className="mb-2 flex items-center gap-2 px-1">
        <span className="grid h-6 w-6 place-items-center rounded-full bg-gray-900/[0.06] dark:bg-white/10 text-gray-500 dark:text-[#AAAAAA]">
          <Users size={14} />
        </span>
        <p className="text-xs font-semibold tracking-wide text-gray-500 dark:text-[#AAAAAA]">
          Đang cùng xem · {total}
        </p>
      </div>
      {/* Responsive fixed grid — 2 cols on phones, 4 on sm+.
          Cells are aspect-video so one participant takes half a row
          (never a full-width banner); no x/y scroll ever. */}
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {visible.map((p) => (
          <div
            key={p.identity}
            className="aspect-video min-w-0 overflow-hidden rounded-xl bg-gray-100 dark:bg-neutral-900 shadow-sm ring-1 ring-black/10 dark:ring-white/10"
          >
            <VideoTile participant={p} compact />
          </div>
        ))}
        {overflowCount > 0 && (
          <button
            type="button"
            onClick={() => openParticipantList?.("participants")}
            aria-label={`Xem thêm ${overflowCount} người đang cùng xem`}
            title="Xem danh sách tham gia"
            className="flex aspect-video min-w-0 cursor-pointer flex-col items-center justify-center gap-0.5 rounded-xl bg-neutral-900 text-white shadow-sm ring-1 ring-black/10 dark:ring-white/10 transition-colors hover:bg-neutral-700 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-2 focus-visible:ring-red-500"
          >
            <span className="text-xl font-bold leading-none sm:text-2xl">+{overflowCount}</span>
            <span className="text-[10px] font-medium text-neutral-300">Xem thêm</span>
          </button>
        )}
      </div>
    </section>
  )
}

export default MediaParticipantStrip

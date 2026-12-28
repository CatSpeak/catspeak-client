import React from "react"
import { AnimatePresence, motion as Motion, useReducedMotion } from "framer-motion"
import Avatar from "@/shared/components/ui/Avatar"
import { useLanguage } from "@/shared/context/LanguageContext"
import { useGlobalVideoCall } from "@/features/video-call/context/GlobalVideoCallProvider"
import { sanitizeAvatarUrl } from "@/features/video-call/utils/livekitMetadataUtils"
import { getParticipantTheme } from "@/features/video-call/utils/participantTheme"
import { M3_MOTION } from "@/shared/constants/motion"

const parseMetadata = (metadata) => {
  if (!metadata) return {}
  try {
    return JSON.parse(metadata)
  } catch {
    return {}
  }
}

/**
 * Renders the "+N show more" overflow tile for grid/sidebar layouts.
 * Mimics Google Meet overflow tile, opening the participant list on click.
 *
 * @param {{
 *   overflowItems: Array,
 *   overflowCount: number,
 *   onClick?: () => void
 * }} props
 */
const OverflowTile = ({ overflowItems = [], overflowCount = 0, onClick }) => {
  const { t } = useLanguage()
  const shouldReduceMotion = useReducedMotion()
  let globalCtx = null
  try {
    // eslint-disable-next-line react-hooks/rules-of-hooks
    globalCtx = useGlobalVideoCall()
  } catch {
    globalCtx = null
  }

  const count = overflowCount || overflowItems.length
  if (count <= 0) return null

  const handleClick = () => {
    if (onClick) {
      onClick()
    } else if (globalCtx?.setActiveSidePanel) {
      globalCtx.setActiveSidePanel("participants")
    }
  }

  // Pick up to 3 participants from overflow to show stacked avatars
  const previewParticipants = overflowItems
    .filter((item) => item?.type === "video" && item.data)
    .slice(0, 3)
    .map((item) => item.data)

  return (
    <div
      onClick={handleClick}
      className="group relative h-full w-full min-h-[100px] overflow-hidden rounded-xl border border-white/10 bg-neutral-900/95 hover:bg-neutral-800/95 cursor-pointer shadow-lg flex flex-col items-center justify-center gap-2 p-3 select-none [container-type:inline-size]"
      title={t.rooms?.videoCall?.participantList?.title || "Participants"}
    >
      {/* Subtle radial glow background */}
      <div className="absolute inset-0 bg-gradient-to-b from-white/5 to-transparent opacity-50 group-hover:opacity-80 pointer-events-none" />

      {/* Stacked Avatar Previews */}
      {previewParticipants.length > 0 && (
        <div className="flex items-center justify-center -space-x-3 z-10">
          {previewParticipants.map((p, idx) => {
            const meta = parseMetadata(p.metadata)
            const name = p.name || p.identity || "?"
            const avatarUrl = sanitizeAvatarUrl(meta.avatarImageUrl)
            const theme = getParticipantTheme(p.identity || name)

            return (
              <div
                key={p.identity || idx}
                className="relative rounded-full ring-2 ring-neutral-900 shadow-md"
                style={{ zIndex: previewParticipants.length - idx }}
              >
                <Avatar
                  size={40}
                  name={name}
                  src={avatarUrl}
                  speaking={false}
                  className={theme.avatarClass}
                />
              </div>
            )
          })}
        </div>
      )}

      {/* Count & Text */}
      <div className="z-10 flex flex-col items-center text-center">
        <span className="inline-flex items-baseline text-white text-base tracking-tight tabular-nums">
          <span>+</span>
          <span className="relative inline-grid overflow-hidden">
            <AnimatePresence initial={false} mode="popLayout">
              <Motion.span
                key={count}
                initial={
                  shouldReduceMotion
                    ? false
                    : { y: "100%", opacity: 0 }
                }
                animate={{ y: "0%", opacity: 1 }}
                exit={
                  shouldReduceMotion
                    ? undefined
                    : { y: "-100%", opacity: 0 }
                }
                transition={
                  shouldReduceMotion
                    ? { duration: 0 }
                    : M3_MOTION.standard.spatial.fast
                }
                className="col-start-1 row-start-1"
              >
                {count}
              </Motion.span>
            </AnimatePresence>
          </span>
        </span>
        <span className="text-sm text-neutral-300 group-hover:text-white truncate max-w-full px-2">
          {t.rooms?.videoCall?.showMore || "Xem thêm"}
        </span>
      </div>
    </div>
  )
}

export default OverflowTile

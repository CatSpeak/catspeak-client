import React from "react"
import { Users, MessageSquare, LayoutGrid } from "lucide-react"
import { useGlobalVideoCall } from "@/features/video-call/context/GlobalVideoCallProvider"
import { useLanguage } from "@/shared/context/LanguageContext"
import IconButton from "@/shared/components/ui/buttons/IconButton"
import PillButton from "@/shared/components/ui/buttons/PillButton"

const RightSideControls = ({ className = "" }) => {
  const { t } = useLanguage()
  const {
    showParticipants,
    setShowParticipants,
    showChat,
    setShowChat,
    showLayout,
    setShowLayout,
    participants,
    unreadRoomChat,
    unreadAiChat,
  } = useGlobalVideoCall()

  const unreadMessages = (unreadRoomChat || 0) + (unreadAiChat || 0)
  const participantCount = participants?.length || 0
  // The badge only makes sense while the chat panel is closed — otherwise the
  // user is already reading the messages (RC-11 accuracy).
  const showUnreadBadge = !showChat && unreadMessages > 0

  return (
    <div className={`flex items-center justify-end ${className}`}>
      <PillButton
        variant={showParticipants ? "controlActive" : "control"}
        onClick={() => setShowParticipants(!showParticipants)}
        title={t.rooms?.videoCall?.controls?.participants || "Participants"}
        startIcon={<Users />}
      >
        {participantCount > 0 ? participantCount : null}
      </PillButton>

      <div className="relative">
        <IconButton
          variant={showChat ? "controlActive" : "control"}
          onClick={() => setShowChat(!showChat)}
          title={t.rooms?.videoCall?.controls?.chat || "Chat"}
        >
          <MessageSquare />
        </IconButton>
        {showUnreadBadge && (
          <div className="absolute top-0 md:-top-1 -right-1 flex h-5 w-5 items-center justify-center rounded-full bg-red-600 text-[10px] font-bold text-white shadow-sm pointer-events-none z-10">
            {unreadMessages > 9 ? "9+" : unreadMessages}
          </div>
        )}
      </div>

      <IconButton
        variant={showLayout ? "controlActive" : "control"}
        onClick={() => setShowLayout(!showLayout)}
        title={t.rooms?.videoCall?.changeLayout?.title || "Change layout"}
        aria-label={t.rooms?.videoCall?.changeLayout?.title || "Change layout"}
      >
        <LayoutGrid />
      </IconButton>
    </div>
  )
}

export default RightSideControls

import React, { useState } from "react"
import { useLanguage } from "@/shared/context/LanguageContext"
import Avatar from "@/shared/components/ui/Avatar"
import { filterHumanParticipants } from "@/features/video-call/utils/participantIdentity"
import ParticipantsListModal from "./ParticipantsListModal"

// TODO: Remove temporary mock data after visual preview
const MOCK_PARTICIPANTS = [
  {
    accountId: "mock-1",
    username: "Minh Anh",
    avatarUrl: "https://i.pravatar.cc/150?img=1",
  },
  {
    accountId: "mock-2",
    username: "Huy Nguyen",
    avatarUrl: "https://i.pravatar.cc/150?img=12",
  },
  {
    accountId: "mock-3",
    username: "Sarah Chen",
    avatarUrl: "https://i.pravatar.cc/150?img=5",
  },
  {
    accountId: "mock-4",
    username: "Kenji Sato",
    avatarUrl: "https://i.pravatar.cc/150?img=8",
  },
  {
    accountId: "mock-5",
    username: "Linh Tran",
    avatarUrl: "https://i.pravatar.cc/150?img=9",
  },
  {
    accountId: "mock-6",
    username: "Alex Park",
    avatarUrl: "https://i.pravatar.cc/150?img=15",
  },
  {
    accountId: "mock-7",
    username: "Emma Lee",
    avatarUrl: "https://i.pravatar.cc/150?img=20",
  },
]

const ParticipantsPreview = ({
  participants = [],
  participantCount,
  canViewList = false,
}) => {
  const { t } = useLanguage()
  const [isModalOpen, setIsModalOpen] = useState(false)
  // BE counts are human-only; filter again for stale caches / mixed lists.
  const humanParticipants = import.meta.env.DEV
    ? MOCK_PARTICIPANTS
    : filterHumanParticipants(participants)
  const count = import.meta.env.DEV
    ? MOCK_PARTICIPANTS.length
    : (participantCount ?? humanParticipants.length)

  if (count === 0) {
    return (
      <p className="text-sm text-secondary">
        {t.rooms.waitingScreen.noOneHere}
      </p>
    )
  }

  const MAX_VISIBLE = 5
  const visibleParticipants = humanParticipants.slice(0, MAX_VISIBLE)
  const remainingCount = Math.max(0, count - visibleParticipants.length)

  const isClickable = canViewList && humanParticipants.length > 0
  const avatarStack = (
    <>
      {visibleParticipants.map((p, index) => (
        <div
          key={p.accountId || index}
          title={p.username}
          className={`relative ${index !== 0 ? "-ml-3" : ""}`}
        >
          <Avatar
            src={p.avatarUrl}
            name={p.username || "User"}
            size={40}
            className="border border-white dark:border-[#1A1A1A] shadow-sm"
          />
        </div>
      ))}
      {remainingCount > 0 && (
        <div
          className={`z-10 flex h-10 w-10 items-center justify-center rounded-full border border-white dark:border-[#1A1A1A] bg-gray-100 dark:bg-neutral-800 text-xs font-semibold text-gray-600 dark:text-gray-300 shadow-sm ${visibleParticipants.length > 0 ? "-ml-3" : ""}`}
        >
          +{remainingCount}
        </div>
      )}
    </>
  )

  return (
    <div className="flex w-full flex-col items-center">
      {/* Participant List - Overlapping Avatars */}
      {isClickable ? (
        <button
          type="button"
          onClick={() => setIsModalOpen(true)}
          aria-label={
            t?.rooms?.waitingScreen?.participantsInRoom || "People in this room"
          }
          className="mb-1 flex flex-row items-center justify-center rounded-full cursor-pointer transition-transform hover:scale-105 focus:outline-none focus-visible:ring-2 focus-visible:ring-cath-red-700 dark:focus-visible:ring-red-500"
        >
          {avatarStack}
        </button>
      ) : (
        <div className="mb-1 flex flex-row items-center justify-center">
          {avatarStack}
        </div>
      )}

      {/* Meta Text */}
      <p className="text-sm text-secondary mt-1">
        <span>{count}</span> {t.rooms.waitingScreen.isHere}
      </p>

      {isClickable && (
        <ParticipantsListModal
          open={isModalOpen}
          onClose={() => setIsModalOpen(false)}
          participants={humanParticipants}
          count={count}
        />
      )}
    </div>
  )
}

export default ParticipantsPreview

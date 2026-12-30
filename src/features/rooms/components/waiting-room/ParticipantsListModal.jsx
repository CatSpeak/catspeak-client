import React from "react"
import Modal from "@/shared/components/ui/Modal"
import Avatar from "@/shared/components/ui/Avatar"
import { useLanguage } from "@/shared/context/LanguageContext"

const ParticipantsListModal = ({ open, onClose, participants = [], count }) => {
  const { t } = useLanguage()
  const totalCount = count ?? participants.length
  const titleBase =
    t?.rooms?.waitingScreen?.participantsInRoom || "People in this room"

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={`${titleBase} (${totalCount})`}
      className="md:max-w-[400px]"
      headerClassName="flex items-center justify-between p-4"
      bodyClassName="px-0 pb-4 max-h-[60vh] overflow-y-auto"
    >
      <ul className="flex flex-col gap-2">
        {participants.map((p, index) => {
          const displayName = p.username || "User"
          return (
            <li
              key={p.accountId || index}
              className="flex items-center gap-4 h-14 px-4"
            >
              <Avatar
                src={p.avatarUrl}
                name={displayName}
                size={40}
                className="shrink-0"
              />
              <span className="text-base truncate">{displayName}</span>
            </li>
          )
        })}
      </ul>
    </Modal>
  )
}

export default ParticipantsListModal

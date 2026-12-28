import React from "react"
import { Edit2 } from "lucide-react"
import { useLanguage } from "@/shared/context/LanguageContext"

const EditNickname = ({ user, onEditName, className = "" }) => {
  const { t } = useLanguage()

  const editLabel = t?.rooms?.waitingScreen?.editName || "Edit Name"

  return (
    <div
      className={`h-14 items-center gap-1.5 text-sm text-secondary dark:text-[#AAAAAA] ${className}`}
    >
      <p className="flex flex-wrap items-center gap-x-1.5">
        <span>
          {t?.rooms?.waitingScreen?.joinedAs ||
            t?.rooms?.waitingScreen?.joinedAsNickname ||
            "Tham gia với tên"}
          :
        </span>
        <span className="font-bold text-black dark:text-white">
          {user?.fullName || user?.username}
        </span>
      </p>
      <button
        type="button"
        onClick={onEditName}
        aria-label={editLabel}
        title={editLabel}
        className="inline-flex items-center justify-center rounded-full text-black/80 hover:text-black hover:bg-black/5 dark:text-white/80 dark:hover:text-white dark:hover:bg-white/10 transition-colors"
      >
        <Edit2 size={18} />
      </button>
    </div>
  )
}

export default EditNickname

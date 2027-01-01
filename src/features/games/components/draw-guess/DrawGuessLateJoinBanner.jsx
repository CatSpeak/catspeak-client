import React from "react"
import { Clock } from "lucide-react"

import { useLanguage } from "@/shared/context/LanguageContext"
import mascotWelcome from "@/features/tour-guide/assets/mascot/mascot_step1_welcome.png"

const DrawGuessLateJoinBanner = () => {
  const { t } = useLanguage()
  const copy = t?.rooms?.game?.drawGuess ?? {}

  return (
    <div
      role="status"
      data-testid="draw-guess-late-join-banner"
      className="mx-2 mt-2 flex shrink-0 items-center gap-3 rounded-2xl border border-amber-300 bg-gradient-to-r from-amber-50 via-white to-red-50/70 px-3.5 py-2.5 shadow-sm dark:border-amber-700/60 dark:from-amber-950/45 dark:via-[#1E1E1E] dark:to-red-950/30"
    >
      <img
        src={mascotWelcome}
        alt="CatSpeak Mascot"
        className="h-10 w-10 shrink-0 object-contain drop-shadow-2xs"
      />
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-1.5 text-xs font-black text-amber-800 dark:text-amber-300 sm:text-sm">
          <Clock size={14} className="shrink-0" />
          <span className="truncate">
            {copy.lateJoinBannerTitle || "Vòng chơi đang diễn ra"}
          </span>
        </div>
        <p className="mt-0.5 text-[11px] font-medium text-slate-700 dark:text-neutral-200 sm:text-xs">
          {copy.lateJoinBannerDesc ||
            "Bạn vào phòng khi vòng này đã bắt đầu. Vui lòng đợi vòng tiếp theo bắt đầu để tham gia chơi nhé!"}
        </p>
      </div>
    </div>
  )
}

export default DrawGuessLateJoinBanner

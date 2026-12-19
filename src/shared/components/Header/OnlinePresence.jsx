import React from "react"
import { useParams } from "react-router-dom"
import { useLanguage } from "@/shared/context/LanguageContext"
import { useGlobalPresence } from "@/shared/context/presenceContext"

const OnlinePresence = () => {
  const { t } = useLanguage()
  const { lang } = useParams()
  const { onlineCounts, activeLanguageCode } = useGlobalPresence()

  const getLanguageString = (code) => {
    switch (code) {
      case "en":
        return "english"
      case "vi":
        return "vietnamese"
      case "zh":
        return "chinese"
      case "ja":
        return "japanese"
      default:
        return "english"
    }
  }

  const currentLang = lang || activeLanguageCode || "zh"
  const currentOnlineCount = onlineCounts[getLanguageString(currentLang)] || 0

  return (
    <div className="hidden md:flex lg:hidden 2xl:flex items-center gap-2 min-w-0">
      <div className="relative flex h-3 w-3 items-center justify-center shrink-0">
        {/* <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-green-400 opacity-75"></span> */}
        <span className="relative inline-flex h-2 w-2 rounded-full bg-green-500"></span>
      </div>
      <span className="text-sm text-secondary dark:text-[#AAAAAA] whitespace-nowrap truncate">
        {currentOnlineCount}{" "}
        {t.welcomeSection?.presence?.onlineIn || "đang trực tuyến"}
      </span>
    </div>
  )
}

export default OnlinePresence

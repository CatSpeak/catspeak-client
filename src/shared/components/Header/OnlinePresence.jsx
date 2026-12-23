import React from "react"
import { useParams } from "react-router-dom"
import { useLanguage } from "@/shared/context/LanguageContext"
import { useGlobalPresence } from "@/shared/context/presenceContext"

const OnlinePresence = () => {
  const { t, language } = useLanguage()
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
  const onlineLabel =
    t.welcomeSection?.presence?.onlineIn ||
    (language === "vi" ? "đang trực tuyến" : "online")
  const onlineText = `${currentOnlineCount} ${onlineLabel}`

  return (
    <div
      className="hidden md:flex lg:hidden 2xl:flex items-center gap-1.5 min-w-0 shrink-0 ml-1"
      title={onlineText}
      aria-label={onlineText}
    >
      <div
        className="relative flex h-3 w-3 items-center justify-center shrink-0"
        aria-hidden="true"
      >
        {/* <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-green-400 opacity-75"></span> */}
        <span className="relative inline-flex h-2 w-2 rounded-full bg-green-500"></span>
      </div>
      <span className="whitespace-nowrap shrink-0 tabular-nums text-xs font-medium text-secondary dark:text-[#AAAAAA]">
        {currentOnlineCount}
      </span>
      <span className="hidden 2xl:inline whitespace-nowrap text-sm text-secondary dark:text-[#AAAAAA]">
        {onlineLabel}
      </span>
    </div>
  )
}

export default OnlinePresence

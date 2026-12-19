import React from "react"
import { useParams, useNavigate, useLocation } from "react-router-dom"
import { PhoneOff } from "lucide-react"
import PillButton from "@/shared/components/ui/buttons/PillButton"
import { useLanguage } from "@/shared/context/LanguageContext"
import { getCommunityPath } from "@/shared/utils/navigation"

const CallEndedScreen = () => {
  const { lang } = useParams()
  const navigate = useNavigate()
  const location = useLocation()
  const { t, language } = useLanguage()

  const reason = location.state?.reason
  const isExpired = reason === "expired"
  const isEnded = reason === "ended"

  const isLearningPath = Boolean(
    location.state?.isLearningPath ||
      new URLSearchParams(location.search).get("isLearningPath") === "true",
  )

  return (
    <div className="flex items-center justify-center h-screen bg-primaryBg animate-fadeIn">
      <div className="flex flex-col items-center gap-4 max-w-[420px] px-8 py-12 text-center bg-white dark:bg-[#1A1A1A] rounded-3xl border border-border dark:border-[#3F3F3F] shadow-xl">
        <div className="text-gray-600 dark:text-[#AAAAAA] mb-2 bg-gray-100 dark:bg-[#272727] p-5 rounded-full">
          <PhoneOff size={40} strokeWidth={1.5} />
        </div>
        <h1 className="text-2xl font-bold text-black dark:text-white leading-tight">
          {isExpired
            ? t.rooms.callEnded.titleExpired
            : isEnded
              ? (t.rooms.callEnded.titleEnded || t.rooms.callEnded.titleLeft)
              : t.rooms.callEnded.titleLeft}
        </h1>
        <p className="text-[15px] text-gray-500 dark:text-[#AAAAAA] leading-relaxed mb-6">
          {isExpired
            ? t.rooms.callEnded.descExpired
            : isEnded
              ? (t.rooms.callEnded.descEnded || t.rooms.callEnded.descLeft)
              : t.rooms.callEnded.descLeft}
        </p>
        <div className="flex flex-col gap-3 w-full sm:flex-row sm:justify-center">
          {!isExpired && (
            <PillButton
              onClick={() =>
                navigate(location.pathname, { replace: true, state: {} })
              }
              variant="secondary"
              className="h-11 px-6 min-w-[140px]"
            >
              {t.rooms.callEnded.rejoin}
            </PillButton>
          )}
          <PillButton
            onClick={() =>
              navigate(
                isLearningPath
                  ? `/${lang || language}/learning-path`
                  : getCommunityPath(lang || language),
              )
            }
            variant="primary"
            className="h-11 px-6 min-w-[140px]"
          >
            {isLearningPath
              ? t.rooms.callEnded.backToLearningPath || "Back to learning path"
              : t.rooms.callEnded.returnHome}
          </PillButton>
        </div>
      </div>
    </div>
  )
}

export default CallEndedScreen

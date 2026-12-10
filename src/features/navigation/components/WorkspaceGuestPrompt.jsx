import React from "react"
import { useLocation } from "react-router-dom"
import {
  BookOpen,
  Bookmark,
  CalendarDays,
  DoorOpen,
  Film,
  Gift,
  LockKeyhole,
  LogIn,
  Mic,
  UserRound,
  UserPlus,
  Ticket,
} from "lucide-react"
import { useLanguage } from "@/shared/context/LanguageContext"
import { useAuthModal } from "@/shared/context/AuthModalContext"

const FEATURE_ICONS = {
  profile: UserRound,
  learning: BookOpen,
  vocabulary: Bookmark,
  myCalendar: CalendarDays,
  myEvents: Ticket,
  rooms: DoorOpen,
  recordings: Mic,
  reels: Film,
  points: Gift,
}

const WorkspaceGuestPrompt = ({ feature = "default" }) => {
  const { t } = useLanguage()
  const { openAuthModal } = useAuthModal()
  const location = useLocation()

  const copy = t.workspaceGuest || {}
  const iconKey = feature === "points" ? "points" : feature
  const FeatureIcon = FEATURE_ICONS[iconKey] || LockKeyhole
  const featureCopy = copy[feature] || copy.default || {}

  const redirectTo = `${location.pathname}${location.search}`

  return (
    <div className="mx-auto w-full max-w-2xl py-6 sm:py-10">
      <div className="overflow-hidden rounded-3xl border border-gray-200/90 bg-white shadow-sm dark:border-[#3F3F3F] dark:bg-[#1A1A1A]">
        <div className="flex flex-col items-center px-6 py-10 text-center sm:px-10 sm:py-12">
          <div className="mb-5 flex h-16 w-16 items-center justify-center rounded-2xl bg-rose-50 text-[#990011] dark:bg-rose-950/40 dark:text-[#FF7A8A]">
            <FeatureIcon size={30} strokeWidth={1.8} />
          </div>

          <h2 className="text-xl font-extrabold tracking-tight text-gray-900 dark:text-white sm:text-2xl">
            {featureCopy.title || copy.default?.title || "Đăng nhập để tiếp tục"}
          </h2>
          <p className="mt-2 max-w-md text-sm leading-relaxed text-gray-500 dark:text-neutral-400">
            {featureCopy.description ||
              copy.default?.description ||
              "Tính năng này cần tài khoản CatSpeak."}
          </p>

          <div className="mt-7 flex w-full flex-col gap-3 sm:w-auto sm:flex-row">
            <button
              type="button"
              onClick={() => openAuthModal("login", redirectTo)}
              className="inline-flex h-11 items-center justify-center gap-2 rounded-full bg-[#990011] px-6 text-sm font-bold text-white shadow-sm transition-colors hover:bg-[#80000e] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#990011]/40 dark:bg-[#b20a1c] dark:hover:bg-[#c9182b]"
            >
              <LogIn size={17} />
              {copy.login || "Đăng nhập"}
            </button>
            <button
              type="button"
              onClick={() => openAuthModal("register", redirectTo)}
              className="inline-flex h-11 items-center justify-center gap-2 rounded-full border border-gray-300 bg-white px-6 text-sm font-bold text-gray-800 transition-colors hover:bg-gray-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#990011]/30 dark:border-[#3F3F3F] dark:bg-[#272727] dark:text-white dark:hover:bg-[#333]"
            >
              <UserPlus size={17} />
              {copy.register || "Đăng ký"}
            </button>
          </div>

          {copy.hint && (
            <p className="mt-5 text-xs text-gray-400 dark:text-neutral-500">
              {copy.hint}
            </p>
          )}
        </div>
      </div>
    </div>
  )
}

export default WorkspaceGuestPrompt

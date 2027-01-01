import React, { useEffect, useState } from "react"
import Modal from "@/shared/components/ui/Modal"
import Dropdown from "@/shared/components/ui/Dropdown"
import { useLanguage } from "@/shared/context/LanguageContext"
import { useGlobalVideoCall } from "@/features/video-call/context/videoCallContext"
import { useParams } from "react-router-dom"
import { Lock } from "lucide-react"
import mascotDrawer from "@/features/tour-guide/assets/mascot/mascot_step4_actions.png"

const GAME_LANGUAGE_BY_ROOM_TYPE = {
  chinese: "zh",
  vietnamese: "vi",
  english: "en",
}

const GameSetupModal = ({ open, onClose }) => {
  const { t } = useLanguage()
  const { lang } = useParams()
  const { room } = useGlobalVideoCall()
  const [selectedLevel, setSelectedLevel] = useState("easy")

  const [selectedGame, setSelectedGame] = useState("picture_it")

  // RC-09: opening the host setup modal warms the lazy `/hubs/game` connection
  // so clicking Start never waits on a cold SignalR handshake.
  useEffect(() => {
    if (!open) return
    window.dispatchEvent(new CustomEvent("catspeak:game-setup-opened"))
  }, [open])

  // ISS-87: game language follows the room language first (room?.languageType),
  // then falls back to the community URL :lang. The game question bank supports
  // en/zh/vi only, so a Japanese room temporarily falls back to English.
  const roomLanguageCode = GAME_LANGUAGE_BY_ROOM_TYPE[
    String(room?.languageType || "").toLowerCase()
  ]
  const urlLanguage = ["zh", "vi", "en"].includes(lang) ? lang : "en"
  const languageSource = roomLanguageCode || urlLanguage
  const communityLanguage = ["zh", "vi"].includes(languageSource)
    ? languageSource
    : "en"

  const languageLabel =
    communityLanguage === "zh"
      ? (t.rooms?.game?.setup?.langZh || "Tiếng Trung")
      : communityLanguage === "vi"
        ? (t.rooms?.game?.setup?.langVi || "Tiếng Việt")
        : (t.rooms?.game?.setup?.langEn || "Tiếng Anh")

  const handleStart = () => {
    const event = new CustomEvent("hostStartGame", {
      detail: { gameId: selectedGame, level: selectedLevel, language: communityLanguage },
    })
    window.dispatchEvent(event)
    onClose()
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={t.rooms?.game?.setup?.title || "Start a game"}
      closeLabel={t?.close || "Close"}
      className="bg-white dark:bg-[#1A1A1A] text-slate-900 dark:text-white w-full max-w-2xl md:rounded-3xl overflow-hidden md:border border-border dark:border-[#3F3F3F] shadow-2xl"
      headerClassName="flex items-center justify-between p-4 pl-6 border-b border-border dark:border-[#2E2E2E]"
      fullScreenOnMobile={true}
    >
      <div className="py-5 px-6 text-slate-600 dark:text-neutral-300 flex flex-col gap-5">

        {/* Read-only language chip + locked note */}
        <div className="flex items-center justify-between gap-3 px-4 py-2.5 bg-gray-50 dark:bg-[#242424] border border-border dark:border-[#3F3F3F] rounded-xl">
          <div className="flex items-center gap-2 min-w-0">
            <span className="text-xs uppercase tracking-wider text-slate-400 dark:text-neutral-400 font-bold shrink-0">
              {t.rooms?.game?.setup?.selectLanguage || "Language"}
            </span>
            <span className="text-sm font-semibold text-slate-800 dark:text-white truncate">
              {languageLabel}
            </span>
          </div>
          <div className="flex items-center gap-1 text-[10px] uppercase tracking-wider text-slate-400 dark:text-neutral-400 font-bold shrink-0">
            <Lock size={12} className="text-slate-400 dark:text-neutral-400" />
            <span>{t.rooms?.game?.setup?.lockedHint || "Locked"}</span>
          </div>
        </div>

        {/* Chọn Game */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <button
            onClick={() => setSelectedGame("picture_it")}
            className={`flex flex-col text-left p-4 rounded-2xl border-2 transition-all cursor-pointer ${selectedGame === "picture_it"
                ? "border-cath-red-600 dark:border-red-500 bg-red-50 dark:bg-rose-950/40"
                : "border-border dark:border-[#3F3F3F] bg-white dark:bg-[#242424] hover:border-gray-300 dark:hover:border-neutral-600"
              }`}
          >
            <div className="flex items-center gap-2 mb-2">
              <span className="font-bold text-slate-800 dark:text-white text-lg">Picture IT</span>
              {selectedGame === "picture_it" && (
                <svg className="w-5 h-5 text-cath-red-600 dark:text-red-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
              )}
            </div>
            <p className="text-sm text-slate-500 dark:text-neutral-400">
              {t.rooms?.game?.setup?.pictureItDesc || "Describe an image using the room language. Other players will rate your description."}
            </p>
          </button>

          <button
            onClick={() => setSelectedGame("crack_it")}
            className={`flex flex-col text-left p-4 rounded-2xl border-2 transition-all cursor-pointer ${selectedGame === "crack_it"
                ? "border-cath-red-600 dark:border-red-500 bg-red-50 dark:bg-rose-950/40"
                : "border-border dark:border-[#3F3F3F] bg-white dark:bg-[#242424] hover:border-gray-300 dark:hover:border-neutral-600"
              }`}
          >
            <div className="flex items-center gap-2 mb-2">
              <span className="font-bold text-slate-800 dark:text-white text-lg">Crack IT</span>
              {selectedGame === "crack_it" && (
                <svg className="w-5 h-5 text-cath-red-600 dark:text-red-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
              )}
            </div>
            <p className="text-sm text-slate-500 dark:text-neutral-400">
              {t.rooms?.game?.setup?.crackItDesc || "Guess hidden words from hints before everyone else."}
            </p>
          </button>

          <button
            onClick={() => setSelectedGame("draw_guess")}
            className={`flex flex-col text-left p-4 rounded-2xl border-2 transition-all cursor-pointer ${selectedGame === "draw_guess"
                ? "border-cath-red-600 dark:border-red-500 bg-red-50 dark:bg-rose-950/40"
                : "border-border dark:border-[#3F3F3F] bg-white dark:bg-[#242424] hover:border-gray-300 dark:hover:border-neutral-600"
              }`}
          >
            <div className="flex items-center justify-between gap-2 mb-2">
              <div className="flex items-center gap-1.5 min-w-0">
                <span className="font-bold text-slate-800 dark:text-white text-lg truncate">
                  {t.rooms?.game?.setup?.drawGuessTitle || "CatSketch"}
                </span>
                {selectedGame === "draw_guess" && (
                  <svg className="w-5 h-5 shrink-0 text-cath-red-600 dark:text-red-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                )}
              </div>
              <img src={mascotDrawer} alt="" className="h-9 w-9 shrink-0 object-contain" />
            </div>
            <p className="text-sm text-slate-500 dark:text-neutral-400">
              {t.rooms?.game?.setup?.drawGuessDesc || "Đuổi hình bắt chữ kiểu Gartic: chọn người ra đề, chọn/random người vẽ, cả phòng chat đoán từ khóa."}
            </p>
          </button>
        </div>

        {/* Chọn Cấp độ (ẩn cho CatSketch vì Host sẽ chọn vai & thời gian ở sảnh) */}
        {selectedGame === "draw_guess" ? (
          <div className="rounded-xl border border-amber-200/80 bg-amber-50/70 px-4 py-3 text-xs font-medium text-amber-900 dark:border-amber-800/40 dark:bg-amber-950/30 dark:text-amber-200">
            {t.rooms?.game?.setup?.drawGuessHint ||
              "Bước tiếp theo: chọn người đặt từ khóa, chọn/random người vẽ và thiết lập thời gian vẽ ngay trong phòng."}
          </div>
        ) : (
        <div className="flex flex-col gap-2">
          <div className="flex items-center gap-2">
            <svg className="w-5 h-5 text-cath-red-500 dark:text-red-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 3v4M3 5h4M6 17v4m-2-2h4m5-16l2.286 6.857L21 12l-5.714 2.143L13 21l-2.286-6.857L5 12l5.714-2.143L13 3z" />
            </svg>
            <label className="font-semibold text-slate-700 dark:text-neutral-200">
              {t.rooms?.game?.setup?.selectLevel || "Difficulty"}
            </label>
          </div>
          <p className="text-xs text-slate-500 dark:text-neutral-400">
            {t.rooms?.game?.setup?.difficultyDesc || "Adjust the challenge level for your room."}
          </p>
          <Dropdown
            options={[
              { label: t.rooms?.game?.setup?.levelEasy || "Easy", value: "easy" },
              { label: t.rooms?.game?.setup?.levelMedium || "Medium", value: "medium" },
              { label: t.rooms?.game?.setup?.levelHard || "Hard", value: "hard" },
            ]}
            value={selectedLevel}
            onChange={(val) => setSelectedLevel(val)}
            dropdownClassName="w-full max-w-full"
            trigger={(isOpen, selectedOption, toggle) => (
              <button
                type="button"
                onClick={toggle}
                className="w-full flex items-center justify-between bg-white dark:bg-[#242424] border border-border dark:border-[#3F3F3F] text-slate-800 dark:text-white rounded-xl px-4 h-12 outline-none hover:border-cath-red-400 dark:hover:border-red-400 transition-all shadow-sm font-medium cursor-pointer"
              >
                <span className="truncate text-sm">{selectedOption?.label || t.rooms?.game?.setup?.levelMedium || "Medium"}</span>
                <svg className={`w-4 h-4 text-slate-500 dark:text-neutral-400 shrink-0 transition-transform duration-200 ${isOpen ? "rotate-180" : ""}`} fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                </svg>
              </button>
            )}
          />
        </div>
        )}
      </div>

      <div className="flex gap-3 p-4 border-t border-border dark:border-[#2E2E2E] bg-gray-50 dark:bg-[#202020]">
        <button
          onClick={onClose}
          className="flex-1 py-3 px-4 rounded-xl font-bold bg-gray-200 dark:bg-[#333333] hover:bg-gray-300 dark:hover:bg-[#444444] text-slate-700 dark:text-neutral-200 transition-all cursor-pointer"
        >
          {t.rooms?.game?.setup?.cancel || "Hủy"}
        </button>
        <button
          onClick={handleStart}
          className="flex-1 py-3 px-4 rounded-xl font-bold bg-cath-red-600 hover:bg-cath-red-700 text-white shadow-lg shadow-cath-red-500/25 transition-all cursor-pointer"
        >
          {t.rooms?.game?.setup?.startNow || "Start"}
        </button>
      </div>
    </Modal>
  )
}

export default GameSetupModal
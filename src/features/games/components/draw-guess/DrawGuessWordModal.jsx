import React, { useMemo, useState } from "react"
import { Eye, EyeOff, RefreshCw, Send, SkipForward } from "lucide-react"

import { useLanguage } from "@/shared/context/LanguageContext"
import mascotWelcome from "@/features/tour-guide/assets/mascot/mascot_step1_welcome.png"
import {
  MAX_CATEGORY_HINT_LENGTH,
  MAX_KEYWORD_LENGTH,
  pickRandomSuggestions,
} from "../../utils/drawGuessMatcher"

const DrawGuessWordModal = ({ game, roomLanguage = "en" }) => {
  const { t } = useLanguage()
  const copy = t?.rooms?.game?.drawGuess ?? {}
  const {
    isLocalSetter,
    isLocalHost,
    wordSetterName,
    drawerName,
    submitSecretWord,
    skipOrEndRound,
  } = game

  const [word, setWord] = useState("")
  const [category, setCategory] = useState("")
  const [masked, setMasked] = useState(false)
  const [suggestionSeed, setSuggestionSeed] = useState(0)

  const suggestions = useMemo(
    () => pickRandomSuggestions(roomLanguage, 3),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [roomLanguage, suggestionSeed],
  )

  if (game.config?.wordSource === "vocab") {
    const choices = game.wordChoices ?? []
    const seconds = game.timeLeftSec ?? 0
    const timerPill = (
      <span className="shrink-0 rounded-full bg-amber-100 px-2.5 py-1 text-xs font-black tabular-nums text-amber-800 dark:bg-amber-950/60 dark:text-amber-300">
        {seconds}s
      </span>
    )

    if (game.isLocalDrawer && choices.length > 0) {
      return (
        <div className="flex flex-1 min-h-0 items-center justify-center overflow-y-auto p-4">
          <div className="w-full max-w-md rounded-3xl border border-border bg-white p-5 shadow-xl dark:border-[#3F3F3F] dark:bg-[#1E1E1E] sm:p-6">
            <div className="mb-4 flex items-center gap-3">
              <img
                src={mascotWelcome}
                alt="CatSpeak Mascot"
                className="h-16 w-16 shrink-0 object-contain"
              />
              <div className="min-w-0 flex-1">
                <h3 className="text-lg font-black text-cath-red-700 dark:text-red-400">
                  {copy.chooseWordTitle || "Chọn 1 từ để vẽ"}
                </h3>
                <p className="text-xs text-slate-500 dark:text-neutral-400">
                  {copy.chooseWordHint ||
                    "Hết giờ mà chưa chọn, hệ thống sẽ tự chọn ngẫu nhiên 1 từ."}
                </p>
              </div>
              {timerPill}
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {choices.map((choice, index) => (
                <button
                  key={choice}
                  type="button"
                  onClick={() => game.pickVocabWord(index)}
                  className="rounded-2xl border-2 border-cath-red-200 bg-red-50 px-4 py-6 text-lg font-black text-cath-red-700 transition-all hover:border-cath-red-600 hover:bg-red-100 active:scale-[0.98] dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-200 dark:hover:border-red-500 cursor-pointer"
                >
                  {choice}
                </button>
              ))}
            </div>
          </div>
        </div>
      )
    }

    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-4 p-6 text-center">
        <img
          src={mascotWelcome}
          alt="CatSpeak Mascot"
          className="h-32 w-32 object-contain drop-shadow-md"
        />
        <h3 className="text-lg font-black text-slate-900 dark:text-white">
          {(copy.drawerChoosingTitle || "{{name}} đang chọn 1 trong 2 từ...").replaceAll(
            "{{name}}",
            drawerName || "Player",
          )}
        </h3>
        {timerPill}
        {isLocalHost && !game.isLocalDrawer && (
          <button
            type="button"
            onClick={skipOrEndRound}
            className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-white px-4 py-2 text-xs font-bold text-slate-700 transition-colors hover:bg-slate-50 dark:border-[#3F3F3F] dark:bg-[#242424] dark:text-neutral-200 cursor-pointer"
          >
            <SkipForward size={14} />
            <span>{copy.hostOverrideWordBtn || "Tự chọn từ nhanh thay thế"}</span>
          </button>
        )}
      </div>
    )
  }

  if (!isLocalSetter) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-4 p-6 text-center">
        <img
          src={mascotWelcome}
          alt="CatSpeak Mascot"
          className="h-32 w-32 object-contain drop-shadow-md"
        />
        <div className="space-y-1">
          <h3 className="text-lg font-black text-slate-900 dark:text-white">
            {(copy.waitingSetterTitle || "{{name}} đang đặt từ khóa bí mật...").replaceAll(
              "{{name}}",
              wordSetterName || "Host",
            )}
          </h3>
          <p className="text-sm text-slate-500 dark:text-neutral-400">
            {(copy.assignedDrawerInfo || "Họa sĩ vòng này: {{drawer}}").replaceAll(
              "{{drawer}}",
              drawerName || "Player",
            )}
          </p>
        </div>

        {isLocalHost && (
          <button
            type="button"
            onClick={skipOrEndRound}
            className="mt-2 inline-flex items-center gap-1.5 rounded-xl border border-border bg-white px-4 py-2 text-xs font-bold text-slate-700 transition-colors hover:bg-slate-50 dark:border-[#3F3F3F] dark:bg-[#242424] dark:text-neutral-200 cursor-pointer"
          >
            <SkipForward size={14} />
            <span>{copy.hostOverrideWordBtn || "Tự chọn từ nhanh thay thế"}</span>
          </button>
        )}
      </div>
    )
  }

  const handleSubmit = (e) => {
    e.preventDefault()
    if (!word.trim()) return
    submitSecretWord(word, category)
  }

  return (
    <div className="flex flex-1 min-h-0 items-center justify-center overflow-y-auto p-4">
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-md rounded-3xl border border-border bg-white p-5 shadow-xl dark:border-[#3F3F3F] dark:bg-[#1E1E1E] sm:p-6"
      >
        <div className="mb-4 flex items-center gap-3">
          <img
            src={mascotWelcome}
            alt="CatSpeak Mascot"
            className="h-16 w-16 shrink-0 object-contain"
          />
          <div className="min-w-0 flex-1">
            <h3 className="text-lg font-black text-cath-red-700 dark:text-red-400">
              {copy.enterSecretWordTitle || "Đặt từ khóa bí mật"}
            </h3>
            <p className="text-xs text-slate-500 dark:text-neutral-400">
              {(copy.onlyDrawerSees || "Chỉ bạn và họa sĩ ({{drawer}}) thấy từ này!").replaceAll(
                "{{drawer}}",
                drawerName || "Drawer",
              )}
            </p>
          </div>
        </div>

        <label className="mb-1 block text-xs font-bold text-slate-700 dark:text-neutral-200">
          {copy.secretWordLabel || "Từ / cụm từ bí mật"}
        </label>
        <div className="relative mb-3">
          <input
            autoFocus
            type={masked ? "password" : "text"}
            maxLength={MAX_KEYWORD_LENGTH}
            value={word}
            onChange={(e) => setWord(e.target.value)}
            placeholder={copy.secretWordPlaceholder || "VD: con mèo, bánh mì, rainbow..."}
            className="w-full rounded-xl border-2 border-border bg-slate-50 px-3.5 py-2.5 pr-10 text-sm font-semibold text-slate-900 outline-none focus:border-cath-red-600 dark:border-[#3F3F3F] dark:bg-[#272727] dark:text-white"
          />
          <button
            type="button"
            onClick={() => setMasked((m) => !m)}
            aria-label={masked ? "Show word" : "Hide word"}
            className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-800 dark:text-neutral-400 dark:hover:text-white cursor-pointer"
          >
            {masked ? <EyeOff size={16} /> : <Eye size={16} />}
          </button>
        </div>

        <label className="mb-1 block text-xs font-bold text-slate-700 dark:text-neutral-200">
          {copy.categoryHintLabel || "Gợi ý chủ đề (tùy chọn)"}
        </label>
        <input
          type="text"
          maxLength={MAX_CATEGORY_HINT_LENGTH}
          value={category}
          onChange={(e) => setCategory(e.target.value)}
          placeholder={copy.categoryHintPlaceholder || "VD: Động vật, Đồ ăn..."}
          className="mb-4 w-full rounded-xl border border-border bg-slate-50 px-3.5 py-2 text-xs font-medium text-slate-900 outline-none focus:border-cath-red-500 dark:border-[#3F3F3F] dark:bg-[#272727] dark:text-white"
        />

        <div className="mb-4">
          <div className="mb-1.5 flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-neutral-400">
            <span>{copy.quickSuggestionsLabel || "Gợi ý nhanh"}</span>
            <button
              type="button"
              onClick={() => setSuggestionSeed((s) => s + 1)}
              className="inline-flex items-center gap-1 text-cath-red-700 hover:underline dark:text-red-400 cursor-pointer"
            >
              <RefreshCw size={12} />
              <span>{copy.shuffleSuggestions || "Đổi"}</span>
            </button>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {suggestions.map((sug) => (
              <button
                key={sug}
                type="button"
                onClick={() => setWord(sug)}
                className="rounded-full border border-red-200 bg-red-50 px-3 py-1 text-xs font-semibold text-cath-red-700 transition-colors hover:bg-red-100 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-300 cursor-pointer"
              >
                {sug}
              </button>
            ))}
          </div>
        </div>

        <button
          type="submit"
          disabled={!word.trim()}
          className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-cath-red-700 py-3 text-sm font-bold text-white shadow-md transition-all hover:bg-cath-red-800 disabled:cursor-not-allowed disabled:opacity-45 cursor-pointer"
        >
          <Send size={16} />
          <span>{copy.confirmSecretWordBtn || "Gửi từ khóa cho họa sĩ"}</span>
        </button>
      </form>
    </div>
  )
}

export default DrawGuessWordModal

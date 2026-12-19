import React, { useState, useEffect } from 'react'
import { ImageOff } from 'lucide-react'
import { useGame } from "@/features/games/context/GameContext"
import { useLanguage } from "@/shared/context/LanguageContext"

const PuzzleCenter = () => {
  const { puzzle, currentRound, gameLanguage } = useGame()
  const { t, language } = useLanguage()

  const [displayMask, setDisplayMask] = useState("")
  // RC-09: image loading/error fallback (CSP-blocked or slow pollinations.ai).
  // Adjust state during render (repo pattern) instead of a setState effect.
  const puzzleImageUrl = puzzle?.image_url
  const [imgSource, setImgSource] = useState({
    url: puzzleImageUrl,
    retryKey: 0,
  })
  const [imgLoading, setImgLoading] = useState(Boolean(puzzleImageUrl))
  const [imgError, setImgError] = useState(!puzzleImageUrl)

  if (imgSource.url !== puzzleImageUrl) {
    setImgSource({ url: puzzleImageUrl, retryKey: 0 })
    setImgLoading(Boolean(puzzleImageUrl))
    setImgError(!puzzleImageUrl)
  }

  const retryImage = () => {
    if (!puzzleImageUrl) {
      setImgLoading(false)
      setImgError(true)
      return
    }
    setImgSource((prev) => ({ ...prev, retryKey: prev.retryKey + 1 }))
    setImgLoading(true)
    setImgError(false)
  }

  useEffect(() => {
    if (!puzzle) return;

    const initialMask =
      puzzle.word_mask ||
      Array.from({ length: puzzle.word_count || 1 })
        .map(() => "-")
        .join("");

    const answer = puzzle.correct_answer;

    if (!answer || !currentRound?.started_at) {
      const resetTimeout = setTimeout(() => setDisplayMask(initialMask), 0);
      return () => clearTimeout(resetTimeout);
    }

    const nonSpaceIndices = [];
    for (let i = 0; i < answer.length; i++) {
      if (answer[i] !== " ") {
        nonSpaceIndices.push(i);
      }
    }

    if (nonSpaceIndices.length === 0) {
      const resetTimeout = setTimeout(() => setDisplayMask(initialMask), 0);
      return () => clearTimeout(resetTimeout);
    }

    // Deterministic random based on puzzle answer string so all clients get the same order
    let seed = 0;
    for (let i = 0; i < answer.length; i++) {
      seed += answer.charCodeAt(i) * (i + 1);
    }
    const random = () => {
      seed = (seed * 9301 + 49297) % 233280;
      return seed / 233280;
    };

    // Shuffle nonSpaceIndices deterministically
    for (let i = nonSpaceIndices.length - 1; i > 0; i--) {
      const j = Math.floor(random() * (i + 1));
      [nonSpaceIndices[i], nonSpaceIndices[j]] = [
        nonSpaceIndices[j],
        nonSpaceIndices[i],
      ];
    }

    const delayPerChar = 60000 / (nonSpaceIndices.length + 1);
    const startedAtTime = new Date(currentRound.started_at).getTime();

    let interval;
    let initialTimeout;
    const updateMask = () => {
      const elapsedMs = Math.max(0, Date.now() - startedAtTime);
      const stepsElapsed = Math.min(
        Math.floor(elapsedMs / delayPerChar),
        nonSpaceIndices.length,
      );

      let currentMaskArr = initialMask.split("");
      for (let i = 0; i < stepsElapsed; i++) {
        const idx = nonSpaceIndices[i];
        currentMaskArr[idx] = answer[idx];
      }
      setDisplayMask(currentMaskArr.join(""));

      if (stepsElapsed >= nonSpaceIndices.length) {
        if (interval) clearInterval(interval);
      }
    };

    // Defer the first update out of the effect body so the initial mask is
    // applied on a timer callback instead of triggering a cascading render.
    initialTimeout = setTimeout(updateMask, 0);
    interval = setInterval(updateMask, 200);

    return () => {
      if (initialTimeout) clearTimeout(initialTimeout);
      if (interval) clearInterval(interval);
    };
  }, [puzzle, currentRound]);

  if (!puzzle) {
    return (
      <div className="flex-1 bg-slate-50 dark:bg-[#272727] rounded-2xl flex flex-col items-center justify-center p-6 text-center text-slate-500 dark:text-[#AAAAAA] min-h-[180px] w-full">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-cath-red-600 mb-3" />
        <p className="font-semibold text-base">{t.rooms?.game?.crackIt?.waitingStart || "Đang đồng bộ ván đấu..."}</p>
      </div>
    )
  }

  const hintContent = (() => {
    if (gameLanguage === "vi") {
      return puzzle.hint_vi ? (
        <div className="text-2xl font-medium text-slate-800 dark:text-white">{puzzle.hint_vi}</div>
      ) : puzzle.hint_en
    }

    if (gameLanguage === "ja") {
      return puzzle.hint_ja ? (
        <div className="text-2xl font-medium text-slate-800 dark:text-white">{puzzle.hint_ja}</div>
      ) : puzzle.hint_en
    }

    if (language === "zh") {
      return puzzle.hint_zh ? (
        <div className="flex flex-col gap-2">
          <div className="text-2xl font-medium text-slate-800 dark:text-white">{puzzle.hint_zh}</div>
          <div className="text-lg text-slate-500 dark:text-neutral-400">{puzzle.hint_pinyin}</div>
        </div>
      ) : puzzle.hint_en
    }

    return puzzle.hint_en ? puzzle.hint_en : (
      <div className="flex flex-col gap-2">
        <div className="text-2xl font-medium text-slate-800 dark:text-white">{puzzle.hint_zh}</div>
        <div className="text-lg text-slate-500 dark:text-neutral-400">{puzzle.hint_pinyin}</div>
      </div>
    )
  })()

  return (
    <div className="flex-1 bg-white dark:bg-[#1A1A1A] rounded-2xl shadow-sm border border-border flex flex-col md:flex-row overflow-hidden min-h-0 w-full">
      {/* Trái: Ảnh full — object-cover, không thừa khoảng trống */}
      <div className="w-full md:w-1/2 flex-1 min-h-0 p-2 sm:p-3 md:p-4 flex items-center justify-center bg-slate-50/50 dark:bg-[#242424] overflow-hidden">
        <div className="relative h-full w-auto max-h-full aspect-square rounded-2xl overflow-hidden shadow-md border-2 md:border-4 border-white ring-1 ring-gray-100 bg-slate-100 dark:bg-[#272727]">
          {imgLoading && !imgError && (
            <div className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-2 bg-slate-100 dark:bg-[#272727]">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-cath-red-600" />
              <span className="text-xs font-semibold text-slate-500 dark:text-neutral-400">
                {t.rooms?.game?.crackIt?.imageLoading || "Loading image..."}
              </span>
            </div>
          )}
          {imgError && (
            <div className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-2 bg-slate-100 dark:bg-[#272727] px-3 text-center">
              <ImageOff size={32} strokeWidth={1.5} className="text-slate-400" />
              <span className="text-sm font-semibold text-slate-500 dark:text-neutral-400">
                {t.rooms?.game?.crackIt?.imageUnavailable || "Image unavailable"}
              </span>
              <button
                type="button"
                onClick={retryImage}
                className="mt-1 px-3 py-1.5 rounded-lg text-xs font-bold bg-white dark:bg-[#333333] border border-border dark:border-[#3F3F3F] text-cath-red-700 dark:text-red-400 hover:bg-red-50 dark:hover:bg-[#3A3A3A] transition-colors cursor-pointer"
              >
                {t.rooms?.game?.crackIt?.retryImage || "Retry"}
              </button>
            </div>
          )}
          <img
            key={`${puzzleImageUrl}-${imgSource.retryKey}`}
            src={puzzleImageUrl}
            alt="Puzzle"
            onLoad={() => setImgLoading(false)}
            onError={() => {
              setImgLoading(false)
              setImgError(true)
            }}
            className={`absolute inset-0 w-full h-full object-cover transition-opacity duration-300 ${
              imgLoading || imgError ? "opacity-0" : "opacity-100"
            }`}
          />
        </div>
      </div>

      {/* Phải: Hint + Word Mask — gọn, dễ đọc */}
      <div className="w-full md:w-1/2 shrink-0 md:flex-1 p-3 sm:p-4 md:p-6 flex flex-col items-center justify-center text-center gap-2 md:gap-4 bg-red-50/30 md:bg-red-50/50">
        <div className="flex flex-col items-center gap-1 md:gap-2">
          <div className="text-xs md:text-sm font-black tracking-[0.2em] md:tracking-[0.3em] text-cath-red-600 uppercase">
            {t.rooms?.game?.crackIt?.hint || "Gợi ý"}
          </div>
          <div className="text-base sm:text-lg md:text-2xl font-semibold text-slate-800 dark:text-white leading-snug md:leading-relaxed max-w-lg px-2 md:px-0">
            {hintContent}
          </div>
        </div>

        <div className="flex flex-col items-center gap-1 md:gap-2">
          <div className="text-2xl sm:text-3xl md:text-4xl font-black text-slate-500 dark:text-neutral-400 tracking-[0.1em]">
            {displayMask}
          </div>
        </div>
      </div>
    </div>
  )
}

export default PuzzleCenter
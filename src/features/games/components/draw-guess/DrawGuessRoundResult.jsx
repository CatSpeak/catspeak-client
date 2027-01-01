import React, { useEffect, useRef } from "react"
import Confetti from "react-confetti"
import { ArrowRight, Download, Trophy } from "lucide-react"

import { useLanguage } from "@/shared/context/LanguageContext"
import mascotCheer from "@/features/tour-guide/assets/mascot/mascot_step8_ready.png"
import mascotWelcome from "@/features/tour-guide/assets/mascot/mascot_step1_welcome.png"
import { renderDrawGuessCanvas } from "../../utils/drawGuessProtocol"
import { VOCAB_RESULT_AUTO_NEXT_SEC } from "../../utils/drawGuessVocab"

export const ArtworkThumb = ({ bgColor = "#ffffff", items = [], className = "" }) => {
  const ref = useRef(null)
  useEffect(() => {
    const canvas = ref.current
    if (!canvas) return
    const ctx = canvas.getContext("2d")
    if (!ctx) return
    renderDrawGuessCanvas(ctx, {
      bgColor,
      items,
      width: canvas.width,
      height: canvas.height,
    })
  }, [bgColor, items])
  return <canvas ref={ref} width={640} height={360} className={className} />
}

const DrawGuessRoundResult = ({ game }) => {
  const { t } = useLanguage()
  const copy = t?.rooms?.game?.drawGuess ?? {}
  const {
    roundNumber,
    totalRounds,
    secretWord,
    winnerId,
    winnerName,
    drawerName,
    correctGuessers,
    scoresDelta,
    canvasBg,
    canvasItems,
    isLocalHost,
    exportArtwork,
    startNextRound,
    finishGame,
    openLobby,
  } = game

  const hasWinner = Boolean(winnerId || correctGuessers?.length > 0)
  const isFinalRound = roundNumber >= totalRounds

  return (
    <div className="relative flex flex-1 min-h-0 flex-col gap-3 overflow-y-auto p-3 md:p-5">
      {hasWinner && (
        <div className="pointer-events-none absolute inset-0 overflow-hidden">
          <Confetti numberOfPieces={120} recycle={false} width={800} height={500} />
        </div>
      )}

      {/* Winner Celebration Banner */}
      <div
        className={`relative z-10 flex items-center gap-4 rounded-2xl border-2 p-4 shadow-sm ${
          hasWinner
            ? "border-emerald-500 bg-gradient-to-r from-emerald-50 via-white to-amber-50 dark:border-emerald-500/70 dark:from-emerald-950/50 dark:via-[#1E1E1E] dark:to-amber-950/25"
            : "border-border bg-white dark:border-[#3F3F3F] dark:bg-[#202020]"
        }`}
      >
        <img
          src={hasWinner ? mascotCheer : mascotWelcome}
          alt="CatSpeak Mascot"
          className="h-20 w-20 shrink-0 object-contain drop-shadow-sm"
        />
        <div className="min-w-0 flex-1">
          <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-neutral-400">
            {hasWinner
              ? copy.roundWinnerLabel || "Chiến thắng vòng này!"
              : copy.roundTimeoutLabel || "Hết giờ rồi!"}
          </div>
          {hasWinner && (
            <div className="mt-0.5 flex items-center gap-1.5 text-lg font-black text-emerald-700 dark:text-emerald-300">
              <Trophy size={18} className="text-amber-500" />
              <span className="truncate">{winnerName}</span>
            </div>
          )}
          <div className="mt-1 flex flex-wrap items-center gap-2 text-sm">
            <span className="text-slate-600 dark:text-neutral-300">
              {copy.answerWasLabel || "Đáp án:"}
            </span>
            <span className="rounded-lg bg-emerald-600 px-3 py-0.5 font-black text-white">
              {secretWord}
            </span>
          </div>
        </div>
      </div>

      {/* Framed Artwork Preview + Export */}
      <div className="relative z-10 overflow-hidden rounded-2xl border border-border bg-white shadow-sm dark:border-[#3F3F3F] dark:bg-[#202020]">
        <ArtworkThumb
          bgColor={canvasBg}
          items={canvasItems}
          className="aspect-video w-full object-contain bg-slate-100 dark:bg-[#111]"
        />
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border px-3 py-2 text-xs dark:border-[#333]">
          <span className="font-semibold text-slate-600 dark:text-neutral-300">
            {(copy.drawnByLabel || "Vẽ bởi: {{name}}").replaceAll(
              "{{name}}",
              drawerName || "Artist",
            )}
          </span>
          <button
            type="button"
            onClick={() => exportArtwork()}
            className="inline-flex items-center gap-1.5 rounded-lg bg-slate-100 px-3 py-1.5 font-bold text-slate-800 transition-colors hover:bg-slate-200 dark:bg-[#2D2D2D] dark:text-white dark:hover:bg-[#3A3A3A] cursor-pointer"
          >
            <Download size={14} />
            <span>{copy.downloadArtworkBtn || "Tải tranh (PNG)"}</span>
          </button>
        </div>
      </div>

      {/* Round Score Deltas */}
      {Object.keys(scoresDelta ?? {}).length > 0 && (
        <div className="relative z-10 flex flex-wrap gap-2">
          {Object.entries(scoresDelta).map(([pid, delta]) => (
            <div
              key={pid}
              className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-800 dark:border-emerald-900/50 dark:bg-emerald-950/40 dark:text-emerald-300"
            >
              <span>{game.playerNames?.[pid] || `Player ${pid}`}</span>
              <span>+{delta}</span>
            </div>
          ))}
        </div>
      )}

      {/* Host Next Round Controls */}
      {game.config?.wordSource === "vocab" && (
        <p className="relative z-10 text-center text-xs font-semibold text-slate-500 dark:text-neutral-400">
          {(copy.autoNextHint || "Tự động sang vòng tiếp theo sau {{sec}}s...").replaceAll(
            "{{sec}}",
            String(VOCAB_RESULT_AUTO_NEXT_SEC),
          )}
        </p>
      )}
      {isLocalHost && (
        <div className="relative z-10 mt-auto flex flex-wrap items-center justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={openLobby}
            className="rounded-xl border border-border bg-white px-4 py-2.5 text-xs font-bold text-slate-700 hover:bg-slate-50 dark:border-[#3F3F3F] dark:bg-[#242424] dark:text-neutral-200 cursor-pointer"
          >
            {copy.changeRolesBtn || "Đổi vai / Cài đặt"}
          </button>
          {isFinalRound ? (
            <button
              type="button"
              onClick={finishGame}
              className="inline-flex items-center gap-2 rounded-xl bg-cath-red-700 px-5 py-2.5 text-sm font-bold text-white shadow-md hover:bg-cath-red-800 cursor-pointer"
            >
              <Trophy size={16} />
              <span>{copy.showFinalResultsBtn || "Xem bảng vàng & Album"}</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => startNextRound()}
              className="inline-flex items-center gap-2 rounded-xl bg-cath-red-700 px-5 py-2.5 text-sm font-bold text-white shadow-md hover:bg-cath-red-800 cursor-pointer"
            >
              <span>
                {(copy.nextRoundBtn || "Vòng tiếp theo (#{{next}})").replaceAll(
                  "{{next}}",
                  String(roundNumber + 1),
                )}
              </span>
              <ArrowRight size={16} />
            </button>
          )}
        </div>
      )}
    </div>
  )
}

export default DrawGuessRoundResult

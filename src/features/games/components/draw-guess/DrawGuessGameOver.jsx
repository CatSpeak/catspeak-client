import React from "react"
import Confetti from "react-confetti"
import { Download, RotateCcw, X } from "lucide-react"

import { useLanguage } from "@/shared/context/LanguageContext"
import mascotCoin from "@/features/courses/assets/mascot_reward_coin.png"
import mascotCert from "@/features/courses/assets/mascot_completion_certificate.png"
import { ArtworkThumb } from "./DrawGuessRoundResult"

const DrawGuessGameOver = ({ game }) => {
  const { t } = useLanguage()
  const copy = t?.rooms?.game?.drawGuess ?? {}
  const {
    scores,
    playerNames,
    album,
    isLocalHost,
    exportArtwork,
    playAgain,
    closeSession,
  } = game

  const ranked = Object.entries(scores ?? {})
    .map(([id, score]) => ({
      id,
      name: playerNames?.[id] || `Player ${id}`,
      score: Number(score) || 0,
    }))
    .filter((p) => p.score > 0)
    .sort((a, b) => b.score - a.score)
  // Dense ranking: players with equal scores share the same medal (co-winners).
  const distinctScores = [...new Set(ranked.map((p) => p.score))]
  const podium = ranked
    .map((p) => ({ ...p, place: distinctScores.indexOf(p.score) }))
    .filter((p) => p.place < 3)

  return (
    <div className="relative flex flex-1 min-h-0 flex-col gap-4 overflow-y-auto p-3 md:p-5">
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        <Confetti numberOfPieces={160} recycle={false} width={900} height={600} />
      </div>

      {/* Podium Hero */}
      <div className="relative z-10 flex flex-col items-center gap-2 rounded-3xl border border-amber-300/70 bg-gradient-to-b from-amber-50 via-white to-red-50/40 p-5 text-center shadow-sm dark:border-amber-700/40 dark:from-amber-950/30 dark:via-[#1E1E1E] dark:to-red-950/20">
        <div className="flex items-center justify-center gap-4">
          <img src={mascotCoin} alt="" className="h-16 w-16 object-contain" />
          <img src={mascotCert} alt="CatSpeak Champion" className="h-24 w-24 object-contain drop-shadow-md" />
          <img src={mascotCoin} alt="" className="h-16 w-16 object-contain" />
        </div>
        <h3 className="text-2xl font-black uppercase tracking-wider text-cath-red-700 dark:text-red-400">
          {copy.gameOverTitle || "Tổng kết CatSketch!"}
        </h3>

        <div className="mt-2 grid w-full max-w-lg grid-cols-1 gap-2 sm:grid-cols-3">
          {podium.map((player) => (
            <div
              key={player.id}
              className={`rounded-2xl border-2 p-3 ${
                player.place === 0
                  ? "border-amber-400 bg-amber-50 dark:bg-amber-950/40"
                  : "border-border bg-white dark:border-[#3F3F3F] dark:bg-[#242424]"
              }`}
            >
              <div className="text-2xl">{player.place === 0 ? "🥇" : player.place === 1 ? "🥈" : "🥉"}</div>
              <div className="mt-1 truncate text-sm font-black text-slate-900 dark:text-white">
                {player.name}
              </div>
              <div className="text-xs font-bold text-cath-red-700 dark:text-red-400">
                {player.score} pts
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Gartic-style Art Album Gallery */}
      {album?.length > 0 && (
        <div className="relative z-10 space-y-2.5">
          <h4 className="text-sm font-black uppercase tracking-wider text-slate-700 dark:text-neutral-200">
            {copy.albumTitle || "Album triển lãm tranh"}
          </h4>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {album.map((entry) => (
              <div
                key={entry.roundNumber}
                className="overflow-hidden rounded-2xl border border-border bg-white shadow-2xs dark:border-[#3F3F3F] dark:bg-[#202020]"
              >
                <ArtworkThumb
                  bgColor={entry.bgColor}
                  items={entry.items}
                  className="aspect-video w-full object-contain bg-slate-100 dark:bg-[#111]"
                />
                <div className="flex items-center justify-between gap-2 p-2.5">
                  <div className="min-w-0">
                    <div className="truncate text-xs font-black text-slate-900 dark:text-white">
                      #{entry.roundNumber} · {entry.secretWord}
                    </div>
                    <div className="truncate text-[11px] text-slate-500 dark:text-neutral-400">
                      {entry.drawerName}
                      {entry.winnerName ? ` → 🏆 ${entry.winnerName}` : ""}
                    </div>
                  </div>
                  <button
                    type="button"
                    aria-label={copy.downloadArtworkBtn || "Download PNG"}
                    onClick={() => exportArtwork(entry)}
                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-[#2C2C2C] dark:text-neutral-200 cursor-pointer"
                  >
                    <Download size={14} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Actions */}
      <div className="relative z-10 mt-auto flex flex-wrap items-center justify-center gap-3 pt-2">
        {isLocalHost && (
          <button
            type="button"
            onClick={playAgain}
            className="inline-flex items-center gap-2 rounded-xl bg-cath-red-700 px-6 py-2.5 text-sm font-bold text-white shadow-md hover:bg-cath-red-800 cursor-pointer"
          >
            <RotateCcw size={16} />
            <span>{copy.playAgainBtn || "Chơi lại"}</span>
          </button>
        )}
        <button
          type="button"
          onClick={closeSession}
          className="inline-flex items-center gap-2 rounded-xl border border-border bg-white px-6 py-2.5 text-sm font-bold text-slate-700 hover:bg-slate-50 dark:border-[#3F3F3F] dark:bg-[#242424] dark:text-neutral-200 cursor-pointer"
        >
          <X size={16} />
          <span>{copy.closeGameBtn || "Đóng Game"}</span>
        </button>
      </div>
    </div>
  )
}

export default DrawGuessGameOver

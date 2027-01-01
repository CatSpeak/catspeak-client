import React, { useState, useEffect } from "react"
import { useGame } from "@/features/games/context/GameContext"
import { useLanguage } from "@/shared/context/LanguageContext"
import { Gamepad2, Trophy, LogOut, X } from "lucide-react"
import { playGlobalSound } from "@/features/video-call/hooks/useParticipantAudioEffect"
import ExitConfirmModal from "./ExitConfirmModal"

const TopBar = ({ onOpenMobileLeaderboard }) => {
  const { currentRound, timer: initialTimer, gameState, gameType, pictureIt, isSpectator } = useGame()
  const { t } = useLanguage()
  const [timeLeft, setTimeLeft] = useState(0)
  const [showExitConfirm, setShowExitConfirm] = useState(false)
  const roundKey = currentRound?.id ?? currentRound?.started_at ?? null
  const [timerSource, setTimerSource] = useState({
    value: initialTimer,
    roundKey,
  })

  // Reset the displayed timer when the round or the incoming timer changes,
  // adjusted during render instead of a cascading effect.
  if (timerSource.value !== initialTimer || timerSource.roundKey !== roundKey) {
    setTimerSource({ value: initialTimer, roundKey })
    setTimeLeft(initialTimer || 0)
  }

  useEffect(() => {
    let interval
    let resetTimeout
    if (gameState === "playing" && currentRound?.started_at && gameType === "crack_it") {
      const actualStartedAt = new Date(currentRound.started_at).getTime()
      const storageKey = `crackit_timer_${actualStartedAt}`

      let startedAt
      const storedStartedAt = sessionStorage.getItem(storageKey)

      if (storedStartedAt) {
        startedAt = parseInt(storedStartedAt, 10)
      } else {
        startedAt = Math.min(Date.now(), actualStartedAt)
        sessionStorage.setItem(storageKey, startedAt.toString())
      }

      interval = setInterval(() => {
        const elapsed = Math.floor((Date.now() - startedAt) / 1000)
        const remaining = Math.max(0, initialTimer - elapsed)

        setTimeLeft((prev) => {
          if (remaining === 10 && prev > 10) {
            playGlobalSound("ticking")
          }
          if (remaining <= 0) {
            clearInterval(interval)
          }
          return remaining
        })
      }, 200)
    } else if (gameState !== "playing" && gameType === "crack_it") {
      resetTimeout = setTimeout(
        () => setTimeLeft((prev) => (prev > 0 && prev <= 2 ? 0 : prev)),
        0,
      )
    }
    return () => {
      clearInterval(interval)
      if (resetTimeout) clearTimeout(resetTimeout)
    }
  }, [gameState, currentRound?.started_at, initialTimer, gameType])

  const isPictureIt = gameType === "picture_it" || gameType === "picture-it"
  const isDrawGuess = gameType === "draw_guess" || gameType === "draw-guess"
  const gameName = isPictureIt
    ? "Picture IT"
    : isDrawGuess
      ? (t.rooms?.game?.drawGuess?.shortTitle || "CatSketch")
      : (t.rooms?.game?.crackIt?.title || "Crack It")

  const topBar = isPictureIt ? (t.rooms?.game?.pictureIt?.topBar || {}) : {}

  const describeStartTimeMs = pictureIt?.describeStartTime
    ? new Date(pictureIt.describeStartTime).getTime()
    : null

  useEffect(() => {
    let interval
    let ratingTimeout
    if (isPictureIt && gameState === "playing") {
      if (pictureIt?.ratingOpen) {
        ratingTimeout = setTimeout(
          () => setTimeLeft(pictureIt?.ratingCountdownSec || 0),
          0,
        )
      } else if (describeStartTimeMs) {
        const storageKey = `pic_it_describe_${describeStartTimeMs}`
        let storedStart = sessionStorage.getItem(storageKey)
        if (!storedStart) {
          storedStart = Math.min(Date.now(), describeStartTimeMs).toString()
          sessionStorage.setItem(storageKey, storedStart)
        }
        const startedAtMs = parseInt(storedStart, 10)

        const updateTimer = () => {
          const elapsed = Math.floor((Date.now() - startedAtMs) / 1000)
          const remaining = Math.max(0, 30 - elapsed)
          setTimeLeft(remaining)
        }
        updateTimer()
        interval = setInterval(updateTimer, 300)
      }
    }
    return () => {
      clearInterval(interval)
      if (ratingTimeout) clearTimeout(ratingTimeout)
    }
  }, [isPictureIt, gameState, pictureIt?.ratingOpen, pictureIt?.ratingCountdownSec, describeStartTimeMs])

  const isLowTime = timeLeft <= 10

  return (
    <>
      <div className="flex items-center justify-between gap-2 px-3 py-2 md:px-4 md:py-2.5 bg-white dark:bg-[#1A1A1A] border-b border-slate-100 dark:border-[#3F3F3F] shrink-0">
        <div className="flex items-center gap-2 md:gap-3 flex-1 min-w-0">
          <Gamepad2 className="text-cath-red-700 dark:text-red-400 w-5 h-5 md:w-6 md:h-6 shrink-0" />
          <h2 className="text-cath-red-700 dark:text-red-400 font-bold text-sm md:text-base whitespace-nowrap uppercase tracking-tight truncate">
            {gameName}
          </h2>

          {currentRound && (
            <div className="flex items-center gap-1 font-bold border border-cath-red-700/70 dark:border-red-400/50 px-2.5 py-0.5 rounded-full text-xs md:text-sm whitespace-nowrap shrink-0">
              <span className="text-slate-500 dark:text-neutral-400 font-medium">{isPictureIt ? (topBar.round || 'Round') : (t.rooms?.game?.crackIt?.round || "Round")}: </span>
              <span className="font-semibold text-cath-red-700 dark:text-red-400">{currentRound.round}/{currentRound.total}</span>
            </div>
          )}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {currentRound && (
            <div className={`text-lg md:text-2xl font-black tabular-nums ${isLowTime ? "text-cath-red-600 dark:text-red-400" : "text-slate-800 dark:text-white"}`}>
              00:{timeLeft.toString().padStart(2, "0")}
            </div>
          )}

          {/* Nút mở BXH — chỉ hiện khi parent truyền callback (mobile trong embedded) */}
          {onOpenMobileLeaderboard && (
            <button
              onClick={onOpenMobileLeaderboard}
              className="sm:hidden ml-1 p-1.5 rounded-lg bg-white dark:bg-[#272727] text-cath-red-700 dark:text-red-400 transition-colors border border-cath-red-200 dark:border-[#3F3F3F]"
              title={t.rooms?.game?.crackIt?.openLeaderboard || "Leaderboard"}
              aria-label={
                t.rooms?.game?.crackIt?.openLeaderboard || "Open leaderboard"
              }
            >
              <Trophy size={16} />
            </button>
          )}

          {/* RC-09: spectators also get a close control — a player who left
              mid-game must not be stuck on the 00:00 spectator view. */}
          <button
            onClick={() => setShowExitConfirm(true)}
            className="ml-1 md:ml-2 flex items-center gap-1.5 px-2.5 py-1 md:px-3 md:py-1.5 rounded-xl bg-red-50 dark:bg-rose-950/40 hover:bg-red-100 dark:hover:bg-rose-950/60 active:scale-95 text-cath-red-700 dark:text-red-400 font-bold text-xs transition-all border border-red-200 dark:border-rose-900/50 shrink-0 cursor-pointer shadow-2xs"
            title={
              isSpectator
                ? (t.rooms?.game?.crackIt?.close || "Close")
                : (t.rooms?.game?.exitGame || "Exit game")
            }
            aria-label={
              isSpectator
                ? (t.rooms?.game?.crackIt?.close || "Close spectator view")
                : (t.rooms?.game?.exitGame || "Exit game")
            }
          >
            {isSpectator ? (
              <X size={15} className="shrink-0" />
            ) : (
              <LogOut size={15} className="shrink-0" />
            )}
            <span className="hidden sm:inline">
              {isSpectator
                ? (t.rooms?.game?.crackIt?.close || "Close")
                : (t.rooms?.game?.exitGame || "Exit")}
            </span>
          </button>
        </div>
      </div>

      {/* Modal xác nhận thoát trò chơi */}
      <ExitConfirmModal
        showExitConfirm={showExitConfirm}
        setShowExitConfirm={setShowExitConfirm}
      />
    </>
  )
}

export default TopBar

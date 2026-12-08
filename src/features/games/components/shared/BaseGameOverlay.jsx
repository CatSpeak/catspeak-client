import React from "react"
// eslint-disable-next-line no-unused-vars
import { AnimatePresence, motion } from "framer-motion"
import { X } from "lucide-react"
import { useGame } from "@/features/games/context/GameContext"
import { useLanguage } from "@/shared/context/LanguageContext"
import GameLayoutOverlay from "./GameLayoutOverlay"
import { FluentAnimation } from "@/shared/components/ui/animations"

const BaseGameOverlay = ({
  expectedGameType,
  title,
  waitingText,
  gameContent,
  overlays,
  useFluentAnimation = false,
  animationKey = "game-overlay",
  /**
   * "fullscreen" (mặc định): chiếm full viewport, dùng khi render độc lập ngoài VideoCallRoom.
   * "embedded": render gọn trong 1 container, dùng khi nhúng vào spotlight tile hoặc tile khác.
   */
  mode = "fullscreen",
}) => {
  const { gameState, gameType, countdown, isSpectator, exitGame } = useGame();
  const { t } = useLanguage();

  const normalizeType = (t) => t?.toLowerCase()?.replace(/-/g, "_")
  const normCurrent = normalizeType(gameType)

  const matchesGameType = Array.isArray(expectedGameType)
    ? expectedGameType.map(normalizeType).includes(normCurrent)
    : normalizeType(expectedGameType) === normCurrent;

  if (!matchesGameType) {
    return null
  }

  // Khi user đã từng out (`leftPlayers` chứa họ) nhưng game vẫn đang chơi,
  // nghĩa là user vừa reconnect vào phòng có ván đang diễn ra → vẫn cho xem overlay
  // (với tư cách spectator) thay vì màn hình đen.
  // Chỉ ẩn khi game thực sự kết thúc (idle / force_stopped).
  if (gameState === "idle" || gameState === "force_stopped") {
    return null;
  }

  const content = (
    <GameLayoutOverlay
      embedded={mode === "embedded"}
      gameContentComponent={gameContent}
      overlays={
        <>
          {/* GAME_SETUP & COUNTDOWN */}
          <AnimatePresence>
            {gameState === "setup" && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="absolute inset-0 z-50 flex flex-col items-center justify-center bg-white/95 dark:bg-[#1A1A1A]/95 text-slate-900 dark:text-white"
              >
                <h1 className="text-4xl font-bold mb-8 text-cath-red-700 dark:text-red-400">
                  {title}
                </h1>
                {countdown !== null && countdown !== undefined ? (
                  <motion.div
                    key={countdown}
                    initial={{ scale: 0.5, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    exit={{ scale: 1.5, opacity: 0 }}
                    transition={{ duration: 0.5 }}
                    className="text-8xl font-black text-cath-red-500 dark:text-red-400"
                  >
                    {countdown}
                  </motion.div>
                ) : (
                  <div className="text-xl text-slate-600 dark:text-neutral-300 font-medium">
                    {waitingText || "Đang chuẩn bị ván đấu..."}
                  </div>
                )}
              </motion.div>
            )}
          </AnimatePresence>

          {overlays}
        </>
      }
    />
  );

  // RC-09: spectators must always be able to leave the game view — even when a
  // result/game-over modal covers the in-game TopBar. Embedded tiles get the
  // icon in the corner; fullscreen gets a bottom pill above every modal layer.
  const spectatorClose = isSpectator ? (
    <button
      type="button"
      onClick={exitGame}
      className={
        mode === "embedded"
          ? "absolute top-2 right-2 z-[70] flex items-center justify-center w-8 h-8 rounded-full bg-black/55 hover:bg-black/70 text-white shadow-md transition-colors cursor-pointer"
          : "fixed bottom-4 left-1/2 -translate-x-1/2 z-[1500] flex items-center gap-2 px-4 py-2 rounded-full bg-black/70 hover:bg-black/85 text-white text-sm font-semibold shadow-lg transition-colors cursor-pointer"
      }
      title={t.rooms?.game?.crackIt?.close || "Close"}
      aria-label={t.rooms?.game?.crackIt?.close || "Close spectator view"}
    >
      <X size={16} />
      {mode !== "embedded" && (
        <span>{t.rooms?.game?.crackIt?.close || "Close"}</span>
      )}
    </button>
  ) : null;

  // Embedded mode: render gọn trong container của caller, không fixed, không fullscreen.
  if (mode === "embedded") {
    return (
      <div className="relative w-full h-full overflow-hidden rounded-2xl bg-gray-50 dark:bg-[#272727]">
        {content}
        {spectatorClose}
      </div>
    );
  }

  return (
    <>
      <AnimatePresence>
        {useFluentAnimation ? (
          <FluentAnimation
            key={animationKey}
            direction="up"
            exit
            className="fixed inset-0 z-[100] w-full h-[100dvh]"
          >
            {content}
          </FluentAnimation>
        ) : (
          content
        )}
      </AnimatePresence>
      {spectatorClose}
    </>
  )
}

export default BaseGameOverlay

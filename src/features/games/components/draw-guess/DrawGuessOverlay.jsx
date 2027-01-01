import React from "react"

import { useGame } from "@/features/games/context/GameContext"
import { useLanguage } from "@/shared/context/LanguageContext"
import BaseGameOverlay from "../shared/BaseGameOverlay"
import DrawGuessHostLobby from "./DrawGuessHostLobby"
import DrawGuessWordModal from "./DrawGuessWordModal"
import DrawGuessCanvasStage from "./DrawGuessCanvasStage"
import DrawGuessRoundResult from "./DrawGuessRoundResult"
import DrawGuessGameOver from "./DrawGuessGameOver"
import DrawGuessLateJoinBanner from "./DrawGuessLateJoinBanner"

const DrawGuessOverlay = ({ mode = "fullscreen", isMain = true }) => {
  const { drawGuess, roomLanguage } = useGame()
  const { t } = useLanguage()
  if (!drawGuess || !drawGuess.active) return null

  const { phase } = drawGuess
  let content = null
  if (phase === "lobby_setup") {
    content = <DrawGuessHostLobby game={drawGuess} />
  } else if (phase === "word_selection") {
    content = <DrawGuessWordModal game={drawGuess} roomLanguage={roomLanguage} />
  } else if (phase === "role_reveal" || phase === "drawing") {
    content = <DrawGuessCanvasStage game={drawGuess} isMain={isMain} />
  } else if (phase === "round_result") {
    content = <DrawGuessRoundResult game={drawGuess} />
  } else if (phase === "game_over") {
    content = <DrawGuessGameOver game={drawGuess} />
  }

  const wrappedContent = drawGuess.isWaitingNextRound ? (
    <div className="flex flex-1 min-h-0 flex-col overflow-hidden">
      <DrawGuessLateJoinBanner />
      <div className="flex flex-1 min-h-0 flex-col overflow-hidden">{content}</div>
    </div>
  ) : (
    content
  )

  return (
    <BaseGameOverlay
      expectedGameType="draw_guess"
      title={t?.rooms?.game?.drawGuess?.title || "CatSketch"}
      waitingText={
        t?.rooms?.game?.drawGuess?.waitingHostSetup || "Đang chuẩn bị ván đấu..."
      }
      mode={mode}
      gameContent={wrappedContent}
    />
  )
}

export default DrawGuessOverlay

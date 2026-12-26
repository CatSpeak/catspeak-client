import React from "react"
import useCatGameState from "../../context/useCatGameState"
import { isServerMode } from "../../utils/catGameServer"

/**
 * Chọn bản chơi của một minigame theo chế độ game: chế độ API chơi bản server (có lưu, có thưởng), chế độ tại chỗ
 * chơi bản không lưu. Không trộn hai bản: server không ra được đề thì bản server báo lỗi chứ không chuyển sang bản
 * tại chỗ.
 */
const MinigameSource = ({ server, local }) => {
  const Server = server
  const Local = local
  return isServerMode(useCatGameState()) ? <Server /> : <Local />
}

export default MinigameSource

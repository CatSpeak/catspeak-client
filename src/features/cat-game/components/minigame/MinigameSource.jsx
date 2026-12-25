import React, { useState } from "react"
import useCatGameState from "../../context/useCatGameState"

/**
 * Chọn bản chơi của một minigame: đã đăng nhập (state.source "server") thì chơi bản server, có lưu và có thưởng;
 * khách thì chơi bản không lưu. Bản server gọi `onLocal` khi server không ra được đề (thiếu từ cho ngôn ngữ, cấp
 * này) và người học chọn chơi không lưu.
 */
const MinigameSource = ({ server, local: localGame }) => {
  const Server = server
  const Local = localGame
  const source = useCatGameState().source
  const [local, setLocal] = useState(false)
  if (source !== "server" || local) return <Local />
  return <Server onLocal={() => setLocal(true)} />
}

export default MinigameSource

import { useCallback } from "react"
import useCatGameState from "../context/useCatGameState"
import { playSfx } from "../utils/sfx"

/** Hàm phát hiệu ứng âm thanh; tắt âm thanh trong game (nút loa ở HUD, `state.sound`) thì không phát gì. */
const useSfx = () => {
  const sound = useCatGameState().sound
  return useCallback((kind) => sound && playSfx(kind), [sound])
}

export default useSfx

import React from "react"
import { Navigate, useParams } from "react-router-dom"
import useCatGameState from "../context/useCatGameState"
import { isServerMode } from "../utils/catGameServer"
import { catGamePath } from "../utils/catGamePaths"

/**
 * Bọc route chỉ có ở một chế độ game: `mode="local"` (chạy bằng dữ liệu tại chỗ, chưa có API) hoặc `mode="server"`
 * (chỉ có bản API). Mở route ở chế độ kia thì chuyển về `to` (đường dẫn trong game, mặc định Trang chủ), để chế độ
 * API không hiện dữ liệu tại chỗ và chế độ tại chỗ không gọi API game.
 */
const GameModeRoute = ({ mode, to = "home", children }) => {
  const { lang } = useParams()
  const server = isServerMode(useCatGameState())
  return server === (mode === "server") ? children : <Navigate to={catGamePath(lang, to)} replace />
}

export default GameModeRoute

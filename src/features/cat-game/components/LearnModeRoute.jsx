import React from "react"
import { Navigate, useParams } from "react-router-dom"
import useLearnModes from "../hooks/useLearnModes"
import { learnPath } from "../utils/catGamePaths"

/**
 * Bọc route của một mục học (`mode`: key trong constants/learnModes.js). Ngôn ngữ không có mục này thì chuyển về trang
 * Học, để mở thẳng URL cũng như menu: chế độ API theo GET /v1/learn/modes và cờ Nói với AI (useLearnModes), chế độ
 * local theo danh sách khai báo. Chờ tải xong danh sách rồi mới quyết định; tải lỗi thì vẫn mở để trang tự báo lỗi.
 */
const LearnModeRoute = ({ mode, children }) => {
  const { lang } = useParams()
  const { modes, query, pending } = useLearnModes(lang)
  if (pending) return null
  if (query.isError || modes.some((m) => m.key === mode)) return children
  return <Navigate to={learnPath(lang)} replace />
}

export default LearnModeRoute

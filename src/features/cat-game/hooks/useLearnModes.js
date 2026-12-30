import { useGetLearnModesQuery } from "../api/catGameApi"
import useCatGameState from "../context/useCatGameState"
import { MODES, modesFor } from "../constants/learnModes"
import { isServerMode } from "../utils/catGameServer"

/** Mã mục học của server (GET /v1/learn/modes) → key mục học trên web. */
const SERVER_KEYS = Object.freeze({ textbook: "books", topics: "topics", ai: "ai", exam: "exam", write: "writing" })

/**
 * Các mục học của ngôn ngữ, theo thứ tự trên web. Chế độ API lấy danh sách từ server (Lộ trình học luôn có, server
 * không liệt kê); chưa tải xong thì chỉ có Lộ trình. Cờ `aiConversationEnabled` của config/runtime không dùng: mobile
 * không đọc cờ này và luôn hiện Nói với AI, web làm giống để hai bên khớp (server cũng không chặn /v1/speaking/*).
 * Chế độ tại chỗ dùng danh sách khai báo trong constants/learnModes.js.
 */
const useLearnModes = (lang) => {
  const server = isServerMode(useCatGameState())
  const query = useGetLearnModesQuery({ lang }, { skip: !server })
  const pending = query.isLoading
  if (!server) return { modes: modesFor(lang), query, pending }
  const keys = new Set((query.data?.items || []).map((item) => SERVER_KEYS[item.mode]))
  return { modes: MODES.filter((mode) => mode.key === "path" || keys.has(mode.key)), query, pending }
}

export default useLearnModes

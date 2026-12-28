import { useGetEscapeRoomsQuery, useGetProgressSummaryQuery } from "../api/catGameApi"
import useCatGameState from "../context/useCatGameState"
import { isServerMode } from "../utils/catGameServer"

/** Số liệu của một game, hoặc null nếu chưa chơi ván nào. */
const played = (stat, extra) => (stat?.played ? { played: stat.played, ...extra } : null)

/**
 * Đổi `minigameStats` của GET progress/summary sang dạng trang Minigame đọc. Server không đếm số ván và số ván thắng
 * cho mọi game: Ong chính tả và Nối từ chỉ có điểm cao nhất (`bestScore`). Phòng thoát hiểm lấy từ GET escape-room/rooms,
 * vì cần cả tổng số phòng.
 */
const fromServer = (stats, rooms) => {
  const escaped = rooms.filter((room) => room.escaped).length
  return {
    word: played(stats.wordle, { won: stats.wordle?.won }),
    spell: played(stats.spellingBee, { bestScore: stats.spellingBee?.bestScore }),
    chain: played(stats.wordChain, { bestScore: stats.wordChain?.bestLinks }),
    escape: escaped ? { escaped, total: rooms.length } : null,
    lost: played(stats.lostCat, { won: stats.lostCat?.won }),
  }
}

/**
 * Thống kê minigame theo id game (constants/minigames.js). Chế độ API lấy từ server, nên đổi máy hay xoá dữ liệu
 * trình duyệt vẫn còn; chưa tải xong thì rỗng. Server hiện đếm chung mọi ngôn ngữ (CatProgressService không lọc
 * theo `lang`), trừ phòng thoát hiểm. Chế độ local đọc `state.minigames` của ngôn ngữ đang học, lưu trên máy.
 */
const useMinigameStats = (lang) => {
  const state = useCatGameState()
  const server = isServerMode(state)
  const summary = useGetProgressSummaryQuery({ lang }, { skip: !server })
  const rooms = useGetEscapeRoomsQuery({ lang }, { skip: !server })
  if (!server) return Object.fromEntries(Object.entries(state.minigames).map(([id, byLang]) => [id, byLang[lang]]))
  const stats = summary.data?.minigameStats
  return stats ? fromServer(stats, rooms.data?.items || []) : {}
}

export default useMinigameStats

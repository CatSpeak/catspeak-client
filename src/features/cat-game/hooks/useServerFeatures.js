import { useGetCatGameRuntimeConfigQuery } from "../api/catGameApi"
import useCatGameState from "../context/useCatGameState"
import { isServerMode } from "../utils/catGameServer"

/**
 * Feature server cho bật hay tắt (GET /v1/games/config/runtime → `featureFlags`). Server chỉ báo cờ, không tự chặn,
 * nên web phải ẩn phần bị tắt. Chế độ local, đang tải hoặc tải lỗi thì coi như bật, để không giấu feature vì mạng chậm;
 * `pending` cho biết còn đang tải lần đầu, để route chờ trước khi mở.
 * `leagueEnabled` chưa dùng: web chưa có giải đấu.
 */
const useServerFeatures = () => {
  const server = isServerMode(useCatGameState())
  const config = useGetCatGameRuntimeConfigQuery(undefined, { skip: !server })
  const flags = server ? config.data?.featureFlags : null
  return { ai: flags?.aiConversationEnabled !== false, pending: config.isLoading }
}

export default useServerFeatures

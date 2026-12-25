import { useGetReviewBankQuery } from "../api/catGameApi"
import useCatGameState from "../context/useCatGameState"
import { isServerPath } from "../utils/catGameServer"

/**
 * Review Bank ở server (GET /v1/learn/review/bank) khi ngôn ngữ này học Lộ trình ở server; không thì `server` là
 * false và không gọi API (trang dùng `state.review` như cũ). `total` là số mục chưa thành thạo, undefined khi chưa tải.
 */
const useServerReviewBank = (lang) => {
  const server = isServerPath(useCatGameState(), lang)
  const query = useGetReviewBankQuery({ lang }, { skip: !server })
  return { server, query, total: query.data?.total }
}

export default useServerReviewBank

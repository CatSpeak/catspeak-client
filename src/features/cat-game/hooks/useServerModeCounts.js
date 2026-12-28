import {
  useGetExamsQuery,
  useGetLearnPathQuery,
  useGetSpeakingScenariosQuery,
  useGetTextbooksQuery,
  useGetTopicsQuery,
} from "../api/catGameApi"

/**
 * Số đếm ở chân thẻ mục học trong chế độ API, lấy từ chính các API mà trang của mục đó gọi (cùng tham số nên dùng
 * chung cache). Chỉ gọi cho mục có trong `keys`. Lộ trình đếm số unit của cấp `level`. Viết chữ chưa đếm.
 * Mục chưa tải xong hoặc lỗi thì không có số. Chế độ local (`enabled` false) không gọi gì.
 */
const useServerModeCounts = (lang, level, keys, enabled) => {
  const skip = (key) => ({ skip: !enabled || !keys.has(key) })
  const path = useGetLearnPathQuery({ lang, level }, skip("path"))
  const books = useGetTextbooksQuery({ lang }, skip("books"))
  const topics = useGetTopicsQuery({ lang }, skip("topics"))
  const scenarios = useGetSpeakingScenariosQuery({ lang }, skip("ai"))
  const exams = useGetExamsQuery({ lang }, skip("exam"))
  return {
    path: path.data?.unitsTotal,
    books: books.data?.items?.length,
    topics: topics.data?.items?.length,
    ai: scenarios.data?.items?.length,
    exam: exams.data?.items?.length,
  }
}

export default useServerModeCounts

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
 * Mục lỗi thì không có số. `loading`: còn API nào đang tải mà chưa có dữ liệu cho đúng tham số (kể cả khi đổi cấp),
 * để trang chờ đủ số rồi mới hiện thẻ, không hiện số của cấp cũ.
 * Chế độ local (`enabled` false) không gọi gì.
 */
const useServerModeCounts = (lang, level, keys, enabled) => {
  const skip = (key) => ({ skip: !enabled || !keys.has(key) })
  const path = useGetLearnPathQuery({ lang, level }, skip("path"))
  const books = useGetTextbooksQuery({ lang }, skip("books"))
  const topics = useGetTopicsQuery({ lang }, skip("topics"))
  const scenarios = useGetSpeakingScenariosQuery({ lang }, skip("ai"))
  const exams = useGetExamsQuery({ lang }, skip("exam"))
  return {
    counts: {
      path: path.currentData?.unitsTotal,
      books: books.currentData?.items?.length,
      topics: topics.currentData?.items?.length,
      ai: scenarios.currentData?.items?.length,
      exam: exams.currentData?.items?.length,
    },
    loading: [path, books, topics, scenarios, exams].some((query) => query.isFetching && !query.currentData),
  }
}

export default useServerModeCounts

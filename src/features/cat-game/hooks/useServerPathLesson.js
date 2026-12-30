import { useGetLearnPathQuery } from "../api/catGameApi"
import { SERVER_TEST_LESSON } from "../utils/catGameServer"

/**
 * Tìm unit và bài của Lộ trình server theo tham số URL của FE: `unit` đếm từ 0, `lesson` là 0–7 hoặc "test"
 * (bài 9 ở server). Dùng chung cache của GET /v1/learn/path với trang Lộ trình.
 */
const useServerPathLesson = (lang, level, unitIndex, lessonParam) => {
  const path = useGetLearnPathQuery({ lang, level })
  const unit = path.data?.units.find((u) => u.unitNumber === unitIndex + 1) || null
  const number = lessonParam === "test" ? SERVER_TEST_LESSON : Number(lessonParam) + 1
  const lesson = (lessonParam !== undefined && unit?.lessons.find((l) => l.lessonNumber === number)) || null
  return { path, unit, lesson }
}

export default useServerPathLesson

import { useMemo } from "react"
import { GAME_RULES } from "../constants/catGame"
import { DEFAULT_LEVEL, isLevel } from "../constants/learnModes"
import { buildUnitLessons } from "../utils/curriculum"
import useCurriculum from "./useCurriculum"

/**
 * Đọc `:level/:unit/:lesson` của Lộ trình thành dữ liệu bài. `lesson` là 0–7, "test" (bài tổng kết)
 * hoặc undefined (chỉ cần unit). Trả `valid = false` khi tham số sai để trang chuyển về Lộ trình.
 */
const usePathLesson = (lang, level, unitParam, lessonParam) => {
  const units = useCurriculum(lang, isLevel(level) ? level : DEFAULT_LEVEL)
  const unitIndex = Number(unitParam)
  const isTest = lessonParam === "test"
  const lessonIndex = Number(lessonParam)
  const unitValid = isLevel(level) && Number.isInteger(unitIndex) && unitIndex >= 0 && unitIndex < units.length
  const valid =
    unitValid &&
    (lessonParam === undefined ||
      isTest ||
      (Number.isInteger(lessonIndex) && lessonIndex >= 0 && lessonIndex < GAME_RULES.lessonsPerUnit))
  const lessons = useMemo(
    () => (unitValid ? buildUnitLessons(lang, level, units, unitIndex) : []),
    [unitValid, lang, level, units, unitIndex],
  )
  return {
    valid,
    units,
    unit: valid ? units[unitIndex] : null,
    unitIndex,
    isTest,
    lessonIndex,
    lessons,
    lesson: valid && !isTest && lessonParam !== undefined ? lessons[lessonIndex] : null,
  }
}

export default usePathLesson

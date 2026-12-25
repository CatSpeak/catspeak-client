import { useMemo } from "react"
import { shared, useLangData } from "../data"
import { buildUnitLessons, parseLevel } from "../utils/curriculum"

/**
 * Tra 8 bài của bất kỳ unit nào trong mọi cấp của một ngôn ngữ, đọc và dựng khi cần rồi nhớ lại.
 * Dùng cho thi nhảy unit (lấy câu từ nhiều unit, có thể khác cấp) và Challenge (cả một cấp).
 */
const useLessonLookup = (lang) => {
  const data = useLangData(lang)
  return useMemo(() => {
    const levels = new Map()
    const unitsOf = (level) => {
      if (!levels.has(level)) levels.set(level, parseLevel(lang, data.curriculum[level] || [], shared.unitNames[level]))
      return levels.get(level)
    }
    return {
      unitsOf,
      lessonsOf: (level, unit) => buildUnitLessons(lang, level, unitsOf(level), unit),
    }
  }, [data, lang])
}

export default useLessonLookup

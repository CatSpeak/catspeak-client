import { useMemo } from "react"
import { shared, useLangData } from "../data"
import { parseLevel } from "../utils/curriculum"

/** 20 unit đã đọc của một cấp. Treo trong Suspense tới khi dữ liệu ngôn ngữ tải xong. */
const useCurriculum = (lang, level) => {
  const data = useLangData(lang)
  return useMemo(
    () => (data.curriculum[level] ? parseLevel(lang, data.curriculum[level], shared.unitNames[level]) : null),
    [data, lang, level],
  )
}

export default useCurriculum

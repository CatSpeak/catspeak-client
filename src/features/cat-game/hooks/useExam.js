import { useMemo } from "react"
import { useLangData } from "../data"
import { buildExam } from "../utils/exam"

/** Đề theo id và danh sách câu đã đánh số. Treo trong Suspense tới khi dữ liệu ngôn ngữ tải xong. */
const useExam = (lang, examId) => {
  const data = useLangData(lang)
  const exam = data.exams.find((e) => e.id === examId) || null
  const built = useMemo(() => (exam ? buildExam(exam) : null), [exam])
  return { exams: data.exams, exam, built }
}

export default useExam

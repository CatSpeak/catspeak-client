import { useMemo } from "react"
import { useLangData } from "../data"
import { fmt } from "../i18n"
import { traditionalSet } from "../utils/writingSets"
import useLearnText from "./useLearnText"

/** Bộ chữ để luyện viết của một ngôn ngữ; với tiếng Trung thêm bộ phồn thể dựng từ bộ Hán tự (giản thể). */
const useWritingSets = (lang) => {
  const data = useLangData(lang)
  const w = useLearnText().writing
  return useMemo(() => {
    const sets = data.writingSets || []
    const simplified = lang === "zh" ? sets.find((s) => s.id === "hanzi") : null
    if (!simplified) return sets
    const count = simplified.chars.length
    return [
      ...sets.map((s) => (s === simplified ? { ...s, n: w.simplified.name } : s)),
      traditionalSet(simplified, { id: "hanzit", name: w.traditional.name, sub: fmt(w.traditional.sub, { count }) }),
    ]
  }, [data, lang, w])
}

export default useWritingSets

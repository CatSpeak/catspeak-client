import { useMemo } from "react"
import { shared, useLangData } from "../data"
import { parseTopicWords } from "../utils/curriculum"

/** 12 chủ đề của ngôn ngữ: [{ id, name, words }]. */
const useTopics = (lang) => {
  const data = useLangData(lang)
  return useMemo(
    () =>
      Object.entries(data.topics).map(([id, raw]) => ({
        id,
        name: shared.topicNames[id] || id,
        words: parseTopicWords(lang, raw),
      })),
    [data, lang],
  )
}

export default useTopics

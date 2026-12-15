import { GALAXY_STATE } from "../core/galaxyState"

const UNCATEGORIZED = "other"

const capitalize = (s) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : s)

/**
 * Item của GET /v1/system-vocabulary -> { words, clusters } cho Ngân hà.
 *  - Mỗi topic (19 topic IELTS) là một cụm, sắp theo tên để màu cụm (ổ)n định giữa các lần tải).
 *  - id có tiền tố "sv-" để không trùng card_id của sổ từ vựng; vị trí sao băm theo id nên phải cố định.
 *  - API chưa trả tiến độ học -> UNLEARNED.
 *  - meaningVi đang rỗng (BE-M9) -> tạm hiện câu ví dụ tiếng Anh. 
 *  - Không dùng exampleSentenceVi (đang là tiếng Trung).
 */
export function mapSystemVocabulary(items = []) {
  const words = items.map((item) => ({
    id: `sv-${item.id}`,
    word: item.word,
    pinyin: [item.reading, item.partOfSpeech, item.level].filter(Boolean).join(" · "),
    meaning: item.meaningVi || item.exampleSentence || "",
    clusterId: item.topic || UNCATEGORIZED,
    aState: GALAXY_STATE.UNLEARNED,
  }))

  const topics = [...new Set(words.map((w) => w.clusterId))].sort()
  const clusters = topics.map((topic) => ({ id: topic, label: capitalize(topic) }))

  return { words, clusters }
}

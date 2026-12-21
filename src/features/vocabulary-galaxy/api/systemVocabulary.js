import { GALAXY_STATE, toGalaxyState } from "../core/galaxyState"

const UNCATEGORIZED = "other"

const capitalize = (s) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : s)

/** VocabularyStateDto (state 0 New / 1 Learning / 2 Review / 3 Relearning) -> mức sáng 0..3. */
export const toGalaxyStateFromVocabState = (s) =>
  s
    ? toGalaxyState({ fsrs_state: s.state, stability: s.stability, reps: s.reps })
    : GALAXY_STATE.UNLEARNED

/**
 * Item của GET /v1/system-vocabulary -> { words, clusters } cho Ngân hà.
 *  - Mỗi topic (19 topic IELTS) là một cụm, sắp theo tên để màu cụm (ổ)n định giữa các lần tải).
 *  - id có tiền tố "sv-" để không trùng card_id của sổ từ vựng; vị trí sao băm theo id nên phải cố định.
 *  - Tiến độ học lấy riêng từ /vocabulary-state/all?source=system, ghép theo
 *    item.id (slug) === state.sourceWordKey; từ chưa có trạng thái là UNLEARNED.
 *  - `slug` giữ id gốc để gửi làm sourceWordKey cho learning path.
 *  - meaningVi đang rỗng (BE-M9) -> tạm hiện câu ví dụ tiếng Anh. 
 *  - Không dùng exampleSentenceVi (đang là tiếng Trung).
 */
export function mapSystemVocabulary(items = [], states = []) {
  const stateByKey = new Map(
    states
      .filter((s) => s?.sourceWordKey)
      .map((s) => [String(s.sourceWordKey).toLowerCase(), s]),
  )
  const words = items.map((item) => ({
    id: `sv-${item.id}`,
    slug: item.id,
    word: item.word,
    pinyin: [item.reading, item.partOfSpeech, item.level].filter(Boolean).join(" · "),
    meaning: item.meaningVi || item.exampleSentence || "",
    clusterId: item.topic || UNCATEGORIZED,
    aState: toGalaxyStateFromVocabState(stateByKey.get(String(item.id).toLowerCase())),
  }))

  const topics = [...new Set(words.map((w) => w.clusterId))].sort()
  const clusters = topics.map((topic) => ({ id: topic, label: capitalize(topic) }))

  return { words, clusters }
}

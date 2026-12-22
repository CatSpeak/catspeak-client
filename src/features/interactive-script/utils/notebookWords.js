import { GALAXY_STATE } from "@/features/vocabulary-galaxy/core/galaxyState"

/**
 * Hàm thuần cho Sổ từ vựng. Sổ dùng chung dữ liệu với Ngân hà (useGalaxyWords: catalog + trạng thái học)
 * và chỉ chứa từ đã học (trạng thái khác "Chưa học"), để ôn lại bằng màn ôn tập.
 */

const normalize = (text) => String(text ?? "").normalize("NFKC").trim().toLowerCase()

/** Loại từ dùng để phân biệt 2 bản cùng chữ (vd "light" n. và adj.). */
export const partOfSpeechOf = (w) => normalize(w?.partOfSpeech || w?.type || w?.pos)

/** Mỗi cặp (từ, loại từ) chỉ giữ 1 bản (bản đầu tiên); cùng từ khác loại từ thì giữ riêng. */
export const dedupeWords = (words = []) => {
  const seen = new Set()
  return words.filter((w) => {
    const key = `${normalize(w?.word)}|${partOfSpeechOf(w)}`
    if (seen.has(key)) return false
    seen.add(key)
    return true
  })
}

// Tên ngôn ngữ thẻ từ đang dùng để hiện nhãn và chọn giọng đọc.
const LANGUAGE_NAME = { en: "English", zh: "Chinese", ja: "Japanese", vi: "Vietnamese" }

/**
 * Từ trên Ngân hà -> từ trong Sổ: chỉ lấy từ đã học (aState > UNLEARNED), cụm (topic/deck) làm "kịch bản"
 * để bộ lọc có sẵn vẫn dùng được. `slug` (Word Atlas) dùng để ghi kết quả ôn qua /v1/system-review/review.
 */
export const learnedNotebookWords = (galaxyWords = [], clusters = [], community) => {
  const clusterLabel = new Map(clusters.map((c) => [c.id, c.label]))
  return dedupeWords(
    galaxyWords
      .filter((w) => (w.aState ?? GALAXY_STATE.UNLEARNED) > GALAXY_STATE.UNLEARNED)
      .map((w) => ({
        id: w.id,
        slug: w.slug,
        word: w.word,
        meaning: w.meaning,
        partOfSpeech: w.partOfSpeech,
        phonetic: w.reading || w.pinyin,
        scriptId: w.clusterId,
        scriptName: clusterLabel.get(w.clusterId) || w.clusterId,
        sourceLanguage: LANGUAGE_NAME[community] || community,
        learnState: w.aState,
        // Không có ngày lưu như sổ cũ: dùng lần ôn gần nhất cho sắp xếp "mới nhất / cũ nhất".
        createdAt: w.reviewedAt ?? null,
      })),
  )
}

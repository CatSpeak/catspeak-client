import { FEATURES } from "@/shared/config/featureFlags"

/**
 * Nguồn dữ liệu cho Ngân hà. Mỗi nguồn chỉ chứa từ của một ngôn ngữ:
 *  - SYSTEM:  kho Word Atlas (GET /v1/system-vocabulary), từ tiếng Anh.
 *  - COMPACT: payload gọn BE-05 (GET /v1/flashcards/galaxy), thẻ của Gia sư AI, tiếng Trung.
 *  - DECKS:   gom thẻ từ các deck của Gia sư AI, tiếng Trung.
 *  - NONE:    cộng đồng chưa có nguồn nào.
 */
export const GALAXY_SOURCE = Object.freeze({
  SYSTEM: "system",
  COMPACT: "compact",
  DECKS: "decks",
  NONE: "none",
})

export const isFlashcardSource = (source) =>
  source === GALAXY_SOURCE.COMPACT || source === GALAXY_SOURCE.DECKS

/**
 * @param {string} community mã cộng đồng (zh | en | ja | vi), từ getCommunityLang()
 */
export function resolveGalaxySource(community, flags = FEATURES) {
  if (community === "en") {
    return flags.galaxySystemVocab ? GALAXY_SOURCE.SYSTEM : GALAXY_SOURCE.NONE
  }
  if (community === "zh") {
    return flags.galaxyApi ? GALAXY_SOURCE.COMPACT : GALAXY_SOURCE.DECKS
  }
  return GALAXY_SOURCE.NONE
}

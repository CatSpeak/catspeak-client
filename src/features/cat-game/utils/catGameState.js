import { CAT_STAGES, GAME_LANGS, GAME_RULES, LEVELS } from "../constants/catGame"

/**
 * State của game, port từ `fresh()` trong prototype (029-helpers-state-luu-tru-log.js).
 * Chỉ giữ các trường đang có màn hình dùng tới. Chưa có API nên state nằm trong bộ nhớ:
 * tải lại trang là về trạng thái ban đầu.
 */
export const createInitialGameState = () => ({
  streak: 0,
  lives: GAME_RULES.maxLives,
  food: 0,
  coin: 0,
  /** Độ no của mèo, 0–100. */
  full: 60,
  catName: "Miu",
  personality: "cute",
  skin: "classic",
  room: "blush",
  wear: [],
  sound: true,
  /** Cấp độ và % bài đã xong trong cấp đó, theo từng ngôn ngữ đang học. */
  levels: Object.fromEntries(GAME_LANGS.map((lang) => [lang, "A1"])),
  levelProgress: Object.fromEntries(GAME_LANGS.map((lang) => [lang, 0])),
})

export const gameReducer = (state, action) => {
  switch (action.type) {
    case "toggleSound":
      return { ...state, sound: !state.sound }
    default:
      return state
  }
}

export const levelOf = (state, lang) => state.levels[lang] || LEVELS[0]

export const levelProgressOf = (state, lang) => state.levelProgress[lang] || 0

/** Giai đoạn của mèo theo cấp độ (prototype: stage()). */
export const catStageOf = (state, lang) =>
  CAT_STAGES[Math.max(0, LEVELS.indexOf(levelOf(state, lang)))]

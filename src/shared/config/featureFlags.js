/**
 * Feature flag bật/tắt theo biến môi trường lúc build (REL-01).
 *
 *   VITE_FF_VOCAB_PRACTICE=1   trang Luyện tập từ vựng (4 chế độ ôn)
 *   VITE_FF_PRACTICE_FSRS=1    gửi nhãn chấm FSRS lên server (cần API BE-02)
 *   VITE_FF_VOCAB_GALAXY=1     Ngân hà từ vựng + mini Galaxy
 *   VITE_FF_GALAXY_API=1       đọc Galaxy từ API gọn BE-05 thay vì gom từ các deck
 *   VITE_FF_GALAXY_SYSTEM_VOCAB=1  đọc Galaxy từ kho Word Atlas (GET /v1/system-vocabulary), ưu tiên hơn 2 nguồn trên
 *   VITE_FF_LANG_GAME=1        Cat Speak Game (/:lang/game), đang dựng
 *   VITE_FF_GAME_API=1         Cat Speak Game chỉ chạy bằng API (/v1/games, cần đăng nhập, ẩn phần chưa có API);
 *                              đặt 0 thì chỉ chạy dữ liệu tại chỗ, không gọi API game
 *
 * Không đặt biến: bật mặc định cho vocabPractice, vocabGalaxy, galaxySystemVocab, gameApi; tắt mặc định cho practiceFsrs, galaxyApi, langGame. Rollback = đặt biến về 0 rồi build lại.
 */
const flag = (value, fallback) => {
  if (value === undefined || value === "") return fallback
  return value === "1" || value === "true"
}

const env = import.meta.env

export const FEATURES = Object.freeze({
  vocabPractice: flag(env.VITE_FF_VOCAB_PRACTICE, true),
  practiceFsrs: flag(env.VITE_FF_PRACTICE_FSRS, false),
  vocabGalaxy: flag(env.VITE_FF_VOCAB_GALAXY, true),
  galaxyApi: flag(env.VITE_FF_GALAXY_API, false),
  galaxySystemVocab: flag(env.VITE_FF_GALAXY_SYSTEM_VOCAB, true),
  langGame: flag(env.VITE_FF_LANG_GAME, false),
  gameApi: flag(env.VITE_FF_GAME_API, true),
})

export const isFeatureEnabled = (name) => Boolean(FEATURES[name])

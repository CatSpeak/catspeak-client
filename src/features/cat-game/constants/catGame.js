/**
 * Cấu hình chung của Cat Speak Game.
 *
 * Game chỉ có nội dung cho 3 ngôn ngữ đang học (giống prototype). `vi` không có.
 */
export const GAME_LANGS = ["en", "zh", "ja"]

export const isGameLang = (lang) => GAME_LANGS.includes(lang)

/** Cấp độ và giai đoạn lớn của mèo (prototype: LV, STAGES trong 012-config.js). */
export const LEVELS = ["A1", "A2", "B1", "B2", "C1", "C2"]
export const CAT_STAGES = ["kitten", "youngCat", "growingCat", "adultCat", "expertCat", "masterCat"]

/** Luật chơi lấy từ CFG của prototype (BR-014: giá trị thưởng cấu hình được). */
export const GAME_RULES = Object.freeze({
  maxLives: 5,
})

/**
 * Các tab của game, theo NAV của prototype (039-khung-giao-dien-nav.js):
 * Home · Học · Luyện · Mèo · Shop · Tiến độ · Hồ sơ.
 * Chỉ khai báo tab đã có màn hình. Thêm tab ở đây và trong `features/navigation/config/navigation.js` khi làm tới.
 */
export const GAME_TABS = [{ key: "home", path: "home", navKey: "gameHome" }]

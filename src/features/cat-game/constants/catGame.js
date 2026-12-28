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

/** Luật chơi lấy từ CFG của prototype (main.js; BR-014: giá trị thưởng cấu hình được). */
export const GAME_RULES = Object.freeze({
  maxLives: 5,
  xpPerCorrect: 10,
  /** Câu đúng trong lượt ôn được 5 XP (053: addXP(5)). */
  xpPerReview: 5,
  /** 087-vi-catxu.js: 1 XP = 100 CatXu. */
  coinPerXp: 100,
  food: Object.freeze({ lesson: 3, perfect: 5, unitTest: 20, challenge: 20, daily: 10, perfectWeek: 15, mission: 5 }),
  /** Nhiệm vụ thực tế (mAnswer): đạt từ 60% là hoàn thành, được 15 XP. */
  mission: Object.freeze({ pass: 60, xp: 15 }),
  /** Cho mèo ăn (055-cho-meo-an.js): tốn 3 cá, thêm 25 độ no. Dưới 35 thì mèo đói. */
  feed: Object.freeze({ cost: 3, gain: 25, hungryBelow: 35 }),
  /** Sang ngày mới (031-reset-ngay-va-tinh-streak.js): mỗi ngày mèo bớt 25 độ no, không xuống dưới 10. */
  hunger: Object.freeze({ perDay: 25, min: 10 }),
  /** Daily Goal 10 phút = 40 XP (CFG.goalXp[S.dmin]); đạt thì nhận 10 cá, mỗi ngày một lần (BR-013). */
  dailyGoal: Object.freeze({ minutes: 10, xp: 40 }),
  /** Nhiệm vụ ngày trên Home (vHome0): số lần cần đạt; `review` mở khi có Review Bank. */
  missions: Object.freeze({ lessons: 2, review: 5, speak: 1, fed: 1, acc: 1 }),
  /** Độ chính xác của một bài để tính nhiệm vụ "≥ 80%". */
  missionAcc: 0.8,
  /** Bài tổng kết unit qua khi đúng từ 80%. */
  testPass: 0.8,
  unitsPerLevel: 20,
  lessonsPerUnit: 8,
  /** Thi nhảy unit (215-thi-nhay-unit.js): 25 câu, số câu theo kỹ năng Nghe · Nói · Đọc · Viết, sai quá 3 câu là dừng. */
  jump: Object.freeze({ questions: 25, perSkill: Object.freeze([6, 6, 6, 7]), maxWrong: 3 }),
  /**
   * Nhảy cấp (049-man-challenge.js, act "challenge"): 8 câu của cấp mục tiêu, đạt 80% thì mở cấp đó.
   * Từ 60% là "gần đạt" và phải chờ 1 ngày. Đúng hết mà trung bình dưới 1,5 giây mỗi câu thì coi là đáng ngờ.
   */
  challenge: Object.freeze({ questions: 8, pass: 0.8, border: 0.6, cooldownDays: 1, suspiciousMs: 1500 }),
})

/**
 * Các tab của game, theo NAV của prototype (039-khung-giao-dien-nav.js):
 * Home · Học · Luyện · Mèo · Shop · Tiến độ · Hồ sơ.
 * Giữ cùng thứ tự với `features/navigation/config/navigation.js`.
 */
export const GAME_TABS = [
  { key: "home", path: "home", navKey: "gameHome" },
  { key: "learn", path: "learn", navKey: "gameLearn" },
  { key: "practice", path: "practice", navKey: "gamePractice" },
  { key: "cat", path: "cat", navKey: "gameCat" },
  { key: "shop", path: "shop", navKey: "gameShop" },
  { key: "progress", path: "progress", navKey: "gameProgress" },
  { key: "profile", path: "profile", navKey: "gameProfile" },
]

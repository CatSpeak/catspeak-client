import { GAME_LANGS, LEVELS } from "../constants/catGame"
import { PERSONALITY_POSES } from "../constants/catPoses"
import { DAILY_GOALS } from "../constants/shop"

/** Số thứ tự bài tổng kết trong unit của server (CatLearnService.CompleteLessonAsync: LessonNumber == 9). */
export const SERVER_TEST_LESSON = 9

/** Ngôn ngữ có Lộ trình học lấy từ API. zh, ja chờ seed đủ unit (catspeak-game/ke-hoach-noi-api.md, mục 3.2). */
export const SERVER_PATH_LANGS = Object.freeze(["en"])

/**
 * Ngôn ngữ có hội thoại luyện nói có lưu ở server. zh, ja chưa bật: server chấm bằng cách tách từ theo dấu cách
 * (CatLearnService.ComputeKeywordOverlapScore), nên câu tiếng Trung, tiếng Nhật chỉ được 0 hoặc 100 điểm.
 */
export const SERVER_SPEAKING_LANGS = Object.freeze(["en"])

/** Số câu tối đa của một Review Challenge ở server (CatLearnService.StartReviewChallengeAsync: Take(5)). */
export const SERVER_REVIEW_SIZE = 5

/** Đúng liên tiếp bao nhiêu lần thì mục ôn thành thạo (BR-011, CompleteReviewChallengeAsync). */
export const SERVER_REVIEW_MASTERED = 2

/**
 * Lộ trình học của ngôn ngữ này đọc và chấm ở server. Review Bank cũng theo đó: mục ôn ở server chỉ sinh ra từ câu
 * sai trong bài Lộ trình của server.
 */
export const isServerPath = (state, lang) => state.source === "server" && SERVER_PATH_LANGS.includes(lang)

/** Mã gửi kèm mỗi lệnh ghi để server không ghi hai lần khi gửi lại (BR-012). Giữ nguyên mã khi thử lại. */
export const newRequestId = () => crypto.randomUUID()

const minutesForGoal = (xp) => Number(Object.keys(DAILY_GOALS).find((m) => DAILY_GOALS[m] === xp))

/**
 * Các trường của state mà server giữ, lấy từ GET /v1/games/bootstrap (CatGameBootstrapDto).
 * Server không trả ngày học gần nhất. Bootstrap đã cắt streak nếu lỡ hơn một ngày, nên streak > 0 nghĩa là hôm nay
 * hoặc hôm qua có học: có XP hôm nay thì là hôm nay, không thì là hôm qua. Lần học đầu tiên trong ngày vì vậy vẫn
 * tăng streak và hiện màn ăn mừng như ở chế độ không lưu.
 */
export const serverFields = ({ profile, catXu, seasonalEvent, nextLesson }, today, yesterday) => {
  const lang = GAME_LANGS.includes(profile.currentLang) ? profile.currentLang : null
  const minutes = minutesForGoal(profile.dailyGoalXp)
  const level = lang && LEVELS.includes(profile.currentLevel) ? profile.currentLevel : null
  return {
    xp: profile.totalXp,
    food: profile.food,
    lives: profile.hearts,
    streak: profile.streak,
    best: profile.bestStreak,
    lastActive: profile.dailyXp > 0 ? today : profile.streak > 0 ? yesterday : "",
    coin: catXu.balance,
    userName: profile.displayName || "",
    catName: profile.cat.name,
    personality: PERSONALITY_POSES[profile.cat.personality] ? profile.cat.personality : "cute",
    sound: profile.settings.soundEnabled,
    festive: profile.settings.snowEnabled,
    ...(minutes && { dailyMinutes: minutes }),
    lang,
    level,
    // Server tự cộng thưởng mục tiêu ngày ngay khi đạt (AwardAsync), nên đạt rồi thì coi như đã nhận.
    dailyXp: profile.dailyXp,
    dailyClaimed: profile.dailyXp >= profile.dailyGoalXp,
    event: seasonalEvent ? { code: seasonalEvent.code, endsAt: seasonalEvent.endsAtUtc } : null,
    // Bài 9 của unit ở server là bài tổng kết ("test" ở FE).
    next:
      nextLesson && level
        ? {
            lang,
            level,
            unit: nextLesson.unitNumber - 1,
            lesson: nextLesson.lessonNumber === SERVER_TEST_LESSON ? "test" : nextLesson.lessonNumber - 1,
          }
        : null,
  }
}

/** Múi giờ của trình duyệt theo cách server lưu: số phút cộng vào UTC (UTC+7 là 420). */
export const browserOffsetMinutes = () => -new Date().getTimezoneOffset()

/**
 * Phần cài đặt trong state khác với hồ sơ server (CatGameProfileDto), theo dạng PUT /v1/games/profile/preferences.
 * Rỗng nghĩa là đã khớp. Tên để trống ở FE nghĩa là "chưa đặt" nên không gửi (server không nhận tên rỗng).
 * `lang` là ngôn ngữ trên URL: đổi khoá học thì server đổi ngôn ngữ đang học (nextLesson, dueReviewCount theo đó).
 */
export const prefsPatch = (state, profile, lang, offsetMinutes) => {
  const patch = {}
  const goal = DAILY_GOALS[state.dailyMinutes]
  if (state.userName && state.userName !== (profile.displayName || "")) patch.displayName = state.userName
  if (state.catName && state.catName !== profile.cat.name) patch.catName = state.catName
  if (state.personality !== profile.cat.personality) patch.catPersonality = state.personality
  if (goal && goal !== profile.dailyGoalXp) patch.dailyGoalXp = goal
  if (state.sound !== profile.settings.soundEnabled) patch.soundEnabled = state.sound
  if (state.festive !== profile.settings.snowEnabled) patch.snowEnabled = state.festive
  if (GAME_LANGS.includes(lang) && lang !== profile.currentLang) patch.currentLang = lang
  if (offsetMinutes !== profile.settings.timezoneOffsetMinutes) patch.timezoneOffsetMinutes = offsetMinutes
  return patch
}

/** Loại lỗi để hiện thông báo: mất mạng hoặc hết giờ chờ, còn lại là lỗi server. */
export const serverErrorKind = (error) =>
  error?.status === "FETCH_ERROR" || error?.status === "TIMEOUT_ERROR" ? "offline" : "server"

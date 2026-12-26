/** Đường dẫn trong game, có tiền tố ngôn ngữ: catGamePath("zh", "home") → "/zh/game/home". */
export const catGamePath = (lang, sub = "") => `/${lang}/game${sub ? `/${String(sub).replace(/^\/+/, "")}` : ""}`

const join = (lang, area, segments) =>
  ["", lang, "game", area, ...segments.filter((s) => s !== undefined && s !== null && s !== "")].join("/")

/** Trang trong tab Học (có khung game): learnPath("zh", "exam") → "/zh/game/learn/exam". */
export const learnPath = (lang, ...segments) => join(lang, "learn", segments)

/** Màn toàn màn hình (làm bài, chat AI, phòng thi): playPath("zh", "exam", "hsk1") → "/zh/game/play/exam/hsk1". */
export const playPath = (lang, ...segments) => join(lang, "play", segments)

/** Trang trong tab Luyện (có khung game): practicePath("zh", "review") → "/zh/game/practice/review". */
export const practicePath = (lang, ...segments) => join(lang, "practice", segments)

/** Một bài Luyện kỹ năng của server: drillPath("en", 12) → "/en/game/play/practice/skill?drill=12". */
export const drillPath = (lang, drillId) => `${playPath(lang, "practice", "skill")}?drill=${drillId}`

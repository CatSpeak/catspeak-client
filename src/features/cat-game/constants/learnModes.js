/**
 * Mục học trong tab Học của game (Phần 1).
 *
 * Nguồn: prototype `phan-1-hoc/0-khung-hoc/060-menu-hoc.js` (MODES, MCOL: thứ tự và màu từng mục),
 * `1-giao-trinh/chung/042-…` (UC, màu unit).
 */
import { LEVELS } from "./catGame"

export const DEFAULT_LEVEL = LEVELS[0]

/**
 * Mục học theo thứ tự của prototype (MODES, 060-menu-hoc.js). Lộ trình học đứng đầu và là mục mặc định
 * (U.lmode = "path"), Giáo trình là mục "hsk". `langs`: ngôn ngữ có mục này ở chế độ tại chỗ (giáo trình tại chỗ chỉ có
 * tiếng Trung, xem constants/books.js; viết chữ chỉ có ở tiếng Trung và tiếng Nhật). Chế độ API lấy danh sách mục học
 * từ server (hooks/useLearnModes.js).
 */
export const MODES = Object.freeze([
  { key: "path", color: "#990011" },
  { key: "books", color: "#e3222f", langs: ["zh"] },
  { key: "topics", color: "#f0782a" },
  { key: "ai", color: "#3a7bd5" },
  { key: "exam", color: "#1f9d8a" },
  { key: "writing", color: "#d6336c", langs: ["zh", "ja"] },
])

/** Màu nhận diện unit và chủ đề (UC của prototype). */
export const UNIT_COLORS = Object.freeze(["#e3222f", "#f0782a", "#1f9d8a", "#d6336c", "#3a7bd5", "#b8860b"])

/** Màu của một unit trên Lộ trình (prototype: UC[(li(lvl) * 2 + ui) % UC.length]). */
export const unitColor = (level, unit) => UNIT_COLORS[(LEVELS.indexOf(level) * 2 + unit) % UNIT_COLORS.length]

/** Độ lệch ngang của 8 nút liên tiếp trên bản đồ zig-zag, tính bằng px (prototype: XS). */
export const PATH_OFFSETS = Object.freeze([0, 48, 72, 48, 0, -48, -72, -48])

/** Mã ngôn ngữ cho Web Speech API. */
export const SPEECH_LANG = Object.freeze({ en: "en-US", zh: "zh-CN", ja: "ja-JP" })

export const isLevel = (level) => LEVELS.includes(level)

/** Mục học của một ngôn ngữ ở chế độ tại chỗ. */
export const modesFor = (lang) => MODES.filter((mode) => !mode.langs || mode.langs.includes(lang))
export const isModeAvailable = (lang, modeKey) => modesFor(lang).some((mode) => mode.key === modeKey)

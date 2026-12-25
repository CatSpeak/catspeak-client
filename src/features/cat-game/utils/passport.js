import { GAME_RULES, LEVELS } from "../constants/catGame"
import { PASSPORT_CITIES } from "../constants/passportCities"
import { unitTestKey } from "./catGameState"

/** Nước trong từng cuốn hộ chiếu (PP_LANG) và màu bìa. Tên nước nằm trong i18n (`progress.passport.countries`). */
export const PASSPORT_BOOKS = Object.freeze({
  en: { countries: ["UK", "US", "AU", "NZ"], cover: "#14325c" },
  zh: { countries: ["CN", "HK", "MO"], cover: "#7a1420" },
  ja: { countries: ["JP"], cover: "#4a1630" },
})

const city = (country, i) => {
  const list = PASSPORT_CITIES[country]
  const [native, latin] = list[i % list.length]
  return { country, native, latin: latin || native }
}

/**
 * Thành phố của con dấu unit `unit` (0–19) cấp `level` (ppCity):
 * tiếng Anh xoay vòng 4 nước; tiếng Trung có Hồng Kông ở unit 5, 10, 15 và Ma Cao ở unit 20; tiếng Nhật toàn Nhật Bản.
 */
export const stampCity = (lang, level, unit) => {
  const li = LEVELS.indexOf(level)
  if (lang === "en") return city(PASSPORT_BOOKS.en.countries[unit % 4], li * 5 + Math.floor(unit / 4))
  if (lang === "zh") {
    if (unit === 19) return city("MO", li)
    const hk = [4, 9, 14].indexOf(unit)
    if (hk >= 0) return city("HK", li * 3 + hk)
    return city("CN", li * 16 + unit - [4, 9, 14].filter((x) => x < unit).length)
  }
  return city("JP", li * GAME_RULES.unitsPerLevel + unit)
}

/** Số con dấu đã có (ppCount): một con dấu cho mỗi bài tổng kết unit đã qua. */
export const stampCount = (state, lang, level) =>
  (level ? [level] : LEVELS).reduce(
    (n, lv) =>
      n +
      Array.from({ length: GAME_RULES.unitsPerLevel }, (_, u) => u).filter((u) => state.tests[lang][unitTestKey(lv, u)])
        .length,
    0,
  )

/** Ngày đóng dấu, nếu có (con dấu có từ bài nhảy unit thì không có ngày riêng). */
export const stampDate = (state, lang, level, unit) => state.stamps[`${lang}:${unitTestKey(level, unit)}`] || ""

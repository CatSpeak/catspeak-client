import { GAME_RULES, LEVELS } from "../constants/catGame"
import { lessonKey, levelOf, todayKey, unitTestKey } from "./catGameState"
import { isServerPath } from "./catGameServer"

/**
 * Luật khoá của Lộ trình học, port từ prototype (042-learning-map-va-gioi-thieu-bai.js: unitOpen, lessonOpen,
 * testOpen, nextTarget; 215-thi-nhay-unit.js: jumpRange; 049-man-challenge.js: danh sách Challenge).
 * Cấp thấp hơn cấp đang học mở hết. Trong cấp đang học: bài sau mở khi xong bài trước, bài tổng kết mở khi
 * xong 8 bài, unit sau mở khi qua bài tổng kết của unit trước.
 */
const below = (state, lang, level) => LEVELS.indexOf(level) < LEVELS.indexOf(levelOf(state, lang))

export const isLevelOpen = (state, lang, level) => below(state, lang, level) || state.open[lang].includes(level)

export const isUnitOpen = (state, lang, level, unit) => {
  if (below(state, lang, level)) return true
  if (!state.open[lang].includes(level)) return false
  return unit === 0 || Boolean(state.tests[lang][unitTestKey(level, unit - 1)])
}

export const isLessonOpen = (state, lang, level, unit, lesson) => {
  if (!isUnitOpen(state, lang, level, unit)) return false
  if (below(state, lang, level) || lesson === 0) return true
  return Boolean(state.done[lang][lessonKey(level, unit, lesson - 1)])
}

export const isTestOpen = (state, lang, level, unit) => {
  if (!isUnitOpen(state, lang, level, unit)) return false
  if (below(state, lang, level)) return true
  return Array.from({ length: GAME_RULES.lessonsPerUnit }, (_, l) => l).every(
    (l) => state.done[lang][lessonKey(level, unit, l)],
  )
}

/** Số bài đã xong của một unit, tính cả bài tổng kết (0–9). */
export const unitDoneCount = (state, lang, level, unit) =>
  Array.from({ length: GAME_RULES.lessonsPerUnit }, (_, l) => l).filter(
    (l) => state.done[lang][lessonKey(level, unit, l)],
  ).length + (state.tests[lang][unitTestKey(level, unit)] ? 1 : 0)

/**
 * Bài kế tiếp trong cấp đang học: { level, unit, lesson } với lesson = "test" cho bài tổng kết, hoặc null.
 * Lộ trình ở server thì lấy theo bootstrap.nextLesson.
 */
export const nextTarget = (state, lang) => {
  if (isServerPath(state, lang)) return state.next?.lang === lang ? state.next : null
  const level = levelOf(state, lang)
  for (let unit = 0; unit < GAME_RULES.unitsPerLevel; unit += 1) {
    for (let lesson = 0; lesson < GAME_RULES.lessonsPerUnit; lesson += 1) {
      if (!state.done[lang][lessonKey(level, unit, lesson)]) return { level, unit, lesson }
    }
    if (!state.tests[lang][unitTestKey(level, unit)]) return { level, unit, lesson: "test" }
  }
  return null
}

/**
 * Các unit chưa qua nằm trước unit đích, từ cấp đang học tới cấp của unit đích (jumpRange).
 * Rỗng nghĩa là unit đã mở, không cần thi nhảy.
 */
export const jumpRange = (state, lang, level, unit) => {
  const out = []
  for (const lv of LEVELS.slice(LEVELS.indexOf(levelOf(state, lang)), LEVELS.indexOf(level) + 1)) {
    const last = lv === level ? unit : GAME_RULES.unitsPerLevel
    for (let u = 0; u < last; u += 1) if (!state.tests[lang][unitTestKey(lv, u)]) out.push({ level: lv, unit: u })
  }
  return out
}

/** Cấp có thể làm Challenge: cao hơn cấp đang học. `until` là ngày hết chờ nếu lần trước gần đạt. */
export const challengeLevels = (state, lang) =>
  LEVELS.slice(LEVELS.indexOf(levelOf(state, lang)) + 1).map((level) => {
    const until = state.cooldown[lang][level]
    return { level, until: until && until > todayKey() ? until : null }
  })

import { GAME_RULES } from "../constants/catGame"
import { lessonKey, unitTestKey } from "./catGameState"

/** Số bài nhỏ đã xong và tổng số bài nhỏ của các cấp HSK (prototype: gtSetStat, gtUDone). */
export const bookProgress = (state, lang, levels) => {
  let done = 0
  let total = 0
  for (const row of levels) {
    for (let unit = row.from; unit < row.to; unit += 1) {
      done += unitLessonsDone(state, lang, row.level, unit)
      total += GAME_RULES.lessonsPerUnit
    }
  }
  return { done, total }
}

/** Số bài (0–8) đã xong của một unit, không tính bài tổng kết. */
export const unitLessonsDone = (state, lang, level, unit) =>
  Array.from({ length: GAME_RULES.lessonsPerUnit }, (_, l) => l).filter(
    (l) => state.done[lang][lessonKey(level, unit, l)],
  ).length

export const unitPassed = (state, lang, level, unit) => Boolean(state.tests[lang][unitTestKey(level, unit)])

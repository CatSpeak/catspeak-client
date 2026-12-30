import { GAME_LANGS, GAME_RULES } from "../constants/catGame"

/**
 * Thành tích một lần (prototype: ACH trong 014-danh-sach-thanh-tich.data.js, ach() rải trong các luật).
 * Mỗi thành tích là một điều kiện trên state, kiểm sau mỗi action; mở rồi thì giữ ngày mở.
 * "Nhiệm vụ thực tế đầu tiên" chưa có vì màn nhiệm vụ chưa được port. Tên nằm trong i18n (`progress.ach`).
 */
const anyLang = (fn) => GAME_LANGS.some(fn)

export const ACHIEVEMENTS = Object.freeze([
  { id: "firstLesson", check: (s) => s.stats.lessons >= 1 },
  { id: "perfect", check: (s) => s.stats.perfect >= 1 },
  { id: "streak3", check: (s) => s.best >= 3 },
  { id: "streak7", check: (s) => s.best >= 7 },
  { id: "unit", check: (s) => anyLang((l) => Object.keys(s.tests[l]).length > 0) },
  { id: "level", check: (s) => anyLang((l) => s.open[l].length > 1) },
  { id: "challenge", check: (s) => s.stats.challenges >= 1 },
  { id: "review10", check: (s) => s.stats.reviews >= 10 },
  { id: "fed5", check: (s) => s.stats.fed >= 5 },
  {
    id: "mastery",
    check: (s) =>
      anyLang((l) => Object.keys(s.tests[l]).filter((k) => k.startsWith("C2:")).length >= GAME_RULES.unitsPerLevel),
  },
])

/** Thêm các thành tích vừa đạt, ghi ngày mở. Không có gì mới thì trả lại đúng state cũ. */
export const withAchievements = (state, today) => {
  const fresh = ACHIEVEMENTS.filter((a) => !state.achievements[a.id] && a.check(state))
  if (!fresh.length) return state
  return { ...state, achievements: { ...state.achievements, ...Object.fromEntries(fresh.map((a) => [a.id, today])) } }
}

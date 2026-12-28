import { LEVELS } from "../constants/catGame"
import { levelOf } from "./catGameState"
import { questionId } from "./reviewBank"

/**
 * Bộ lọc câu theo mục luyện (prototype: PH_F trong 109-practice-hub.js), đổi theo dạng câu của client:
 * nghe là câu kỹ năng nghe hoặc dạng ls/lt; nói là dạng sr; từ vựng là câu kỹ năng từ vựng hoặc dạng nối.
 */
export const PRACTICE_FILTERS = Object.freeze({
  listen: (q) => q.sk === "listening" || q.t === "ls" || q.t === "lt",
  speak: (q) => q.t === "sr",
  words: (q) => q.sk === "vocab" || q.t === "match",
  /** Câu bổ sung cho "Luyện điểm yếu" khi Review Bank chưa đủ 5 câu (phweak). */
  mixed: (q) => ["mc", "fill", "ls", "tf", "order"].includes(q.t),
})

/**
 * Câu từ các bài đã học (phPool): bài đã xong của mọi cấp; chưa xong bài nào thì lấy unit đầu của cấp đang học.
 * Bỏ câu trùng nội dung. `lessonsOf(level, unit)` là của useLessonLookup.
 */
export const practicePool = (state, lang, lessonsOf, filter) => {
  const done = Object.keys(state.done[lang])
    .map((key) => key.split(":"))
    .sort((a, b) => LEVELS.indexOf(a[0]) - LEVELS.indexOf(b[0]) || a[1] - b[1] || a[2] - b[2])
  const questions = done.length
    ? done.flatMap(([level, unit, lesson]) => lessonsOf(level, Number(unit))[Number(lesson)]?.questions || [])
    : lessonsOf(levelOf(state, lang), 0).flatMap((lesson) => lesson.questions)
  const seen = new Set()
  return questions.filter((q) => {
    const id = questionId(q)
    if (seen.has(id) || !filter(q)) return false
    seen.add(id)
    return true
  })
}

/**
 * Radio Mèo (phRadio): mỗi unit đã học là một tập, ghép các câu ví dụ của unit thành một đoạn nghe.
 * Chưa học bài nào thì lấy các unit đầu của cấp đang học. Tối đa 8 tập. `unitsOf(level)` là của useLessonLookup.
 */
export const radioEpisodes = (state, lang, unitsOf, max = 8) => {
  const learned = [...new Set(Object.keys(state.done[lang]).map((key) => key.split(":").slice(0, 2).join(":")))]
    .map((key) => key.split(":"))
    .sort((a, b) => LEVELS.indexOf(a[0]) - LEVELS.indexOf(b[0]) || a[1] - b[1])
  const level = levelOf(state, lang)
  const pairs = learned.length ? learned : unitsOf(level).map((u) => [level, String(u.index)])
  const sep = lang === "en" ? " " : ""
  return pairs
    .map(([level, unit]) => ({ level, unit: unitsOf(level)[Number(unit)] }))
    .filter(({ unit }) => unit?.examples.length)
    .slice(0, max)
    .map(({ level, unit }) => ({ level, name: unit.name, text: unit.examples.map((e) => e.disp).join(sep) }))
}

import { GAME_LANGS, GAME_RULES, LEVELS } from "../constants/catGame"

/**
 * Huy chương nhiều bậc (prototype: MD, mdTier, mdSync trong 100-huy-chuong-nhieu-bac.js): Đồng → Bạc → Vàng → Kim cương.
 * Mỗi huy chương đếm một số liệu thật của state; vượt ngưỡng bậc nào thì ghi ngày đạt bậc đó.
 * Chưa có: "Thám hiểm đời thực" (màn nhiệm vụ thực tế), "Mèo về nhà", "Bậc thầy thoát hiểm", "Đại gia Phố Mèo"
 * (các minigame đó chưa làm), "Triệu phú CatXu" (Shop, Bước 6). Tên và mô tả nằm trong i18n (`progress.medals`).
 */
export const MEDAL_TIERS = Object.freeze([
  { k: "bronze", c: ["#f3b27a", "#c0753f", "#7a4520"], ribbon: "#c0392b" },
  { k: "silver", c: ["#ffffff", "#c3ccd6", "#7d8a98"], ribbon: "#1c7ed6" },
  { k: "gold", c: ["#fff3a8", "#f2b632", "#a8700a"], ribbon: "#e03131" },
  { k: "diamond", c: ["#ffffff", "#8fe3ff", "#3a7bd5"], ribbon: "#7048e8" },
])

const sumLangs = (fn) => GAME_LANGS.reduce((n, l) => n + fn(l), 0)
const passed = (s, l, level) => Object.keys(s.tests[l]).filter((k) => k.startsWith(`${level}:`)).length

export const MEDALS = Object.freeze([
  { id: "streak", steps: [3, 30, 300, 3000], value: (s) => Math.max(s.best, s.streak) },
  { id: "days", steps: [7, 70, 700, 7000], value: (s) => s.days.length },
  { id: "lessons", steps: [10, 100, 1000, 10000], value: (s) => s.stats.lessons },
  { id: "perfect", steps: [3, 30, 300, 3000], value: (s) => s.stats.perfect },
  { id: "xp", steps: [100, 1000, 10000, 100000], value: (s) => s.xp },
  // mdStamps: mỗi bài tổng kết unit đã qua là một con dấu, kể cả unit được mở bằng thi nhảy.
  { id: "stamps", steps: [3, 30, 120, 360], value: (s) => sumLangs((l) => Object.keys(s.tests[l]).length) },
  {
    id: "levels",
    steps: [1, 3, 6, 18],
    value: (s) => sumLangs((l) => LEVELS.filter((lv) => passed(s, l, lv) >= GAME_RULES.unitsPerLevel).length),
  },
  { id: "review", steps: [10, 100, 1000, 10000], value: (s) => s.stats.reviews },
  { id: "fed", steps: [5, 50, 500, 5000], value: (s) => s.stats.fed },
  { id: "games", steps: [3, 30, 300, 3000], value: (s) => s.stats.games },
])

/** Số liệu hiện tại và bậc cao nhất đã đạt (-1 là chưa đạt bậc nào). */
export const medalTier = (state, medal) => {
  const value = medal.value(state)
  return { value, tier: medal.steps.filter((x) => value >= x).length - 1 }
}

/** Tổng số bậc đã đạt của mọi huy chương, trên tổng số bậc có thể đạt. */
export const medalCount = (state) => ({
  got: MEDALS.reduce((n, m) => n + medalTier(state, m).tier + 1, 0),
  total: MEDALS.length * MEDAL_TIERS.length,
})

/**
 * Ghi ngày đạt các bậc mới (mdSync) và xếp màn "Huy chương mới" cho bậc cao nhất vừa đạt của mỗi huy chương.
 * Không có bậc mới thì trả lại đúng state cũ.
 */
export const withMedals = (state, today) => {
  let medals = state.medals
  const fresh = []
  MEDALS.forEach((m) => {
    const { tier } = medalTier(state, m)
    const rec = medals[m.id] || {}
    if (tier < 0 || rec[tier]) return
    const filled = { ...rec }
    for (let i = 0; i <= tier; i++) filled[i] = filled[i] || today
    medals = { ...medals, [m.id]: filled }
    fresh.push({ k: "medal", id: m.id, tier })
  })
  if (!fresh.length) return state
  return { ...state, medals, celebrate: [...state.celebrate, ...fresh] }
}

/** Số gọn cho nhãn huy chương (mdK): 1.200, 12k, 1,5tr theo kiểu prototype, nhưng theo ngôn ngữ giao diện. */
export const compactNumber = (n, locale) =>
  new Intl.NumberFormat(locale, { notation: n >= 10000 ? "compact" : "standard" }).format(n)

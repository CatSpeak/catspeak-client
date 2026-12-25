import useCatGameState from "../context/useCatGameState"
import { ACHIEVEMENTS } from "../utils/achievements"
import { MEDALS, MEDAL_TIERS, medalTier } from "../utils/medals"

const summary = (medals) => ({
  got: medals.reduce((n, m) => n + m.tier + 1, 0),
  total: medals.length * MEDAL_TIERS.length,
})

/**
 * Huy chương và thành tích một lần của tab Tiến độ, tính từ state (utils/medals.js, utils/achievements.js), có ngày
 * đạt từng bậc. Trả `{ loading, medals[{ id, steps, value, tier, dates }], milestones[{ id, date }], got, total }`.
 */
const useMedalBoard = () => {
  const state = useCatGameState()
  const medals = MEDALS.map((m) => ({
    id: m.id,
    steps: m.steps,
    ...medalTier(state, m),
    dates: state.medals[m.id] || {},
  }))
  const milestones = ACHIEVEMENTS.map((a) => ({ id: a.id, date: state.achievements[a.id] || "" }))
  return { loading: false, medals, milestones, ...summary(medals) }
}

export default useMedalBoard

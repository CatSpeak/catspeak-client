import { useGetAchievementsQuery } from "../api/catGameApi"
import useCatGameState from "../context/useCatGameState"
import { ACHIEVEMENTS } from "../utils/achievements"
import { MEDALS, MEDAL_TIERS, medalTier } from "../utils/medals"
import { todayKey } from "../utils/catGameState"

/** Mã thành tích của server (CatProgressService.AchievementCatalog) → mã của client có tên trong i18n (`progress.ach`). */
const SERVER_ACHIEVEMENTS = Object.freeze({
  first_lesson: "firstLesson",
  perfect_lesson: "perfect",
  unit_complete: "unit",
  streak3: "streak3",
  streak7: "streak7",
  challenge: "challenge",
  level: "level",
})

const KNOWN_MEDALS = new Set(MEDALS.map((m) => m.id))
const dayOf = (utc) => todayKey(new Date(utc))

const summary = (medals) => ({
  got: medals.reduce((n, m) => n + m.tier + 1, 0),
  total: medals.length * MEDAL_TIERS.length,
})

/**
 * Huy chương và thành tích một lần của tab Tiến độ.
 *   Không lưu: tính từ state (utils/medals.js, utils/achievements.js), có ngày đạt từng bậc.
 *   Có server: GET /v1/games/achievements. Server có 5 huy chương (streak, lessons, xp, stamps, levels) và không trả
 *   ngày đạt từng bậc. Thành tích server không có tên trong i18n của client (minigame, đa ngôn ngữ) thì không hiện.
 * Trả `{ loading, error, refetch, medals[{ id, steps, value, tier, dates }], milestones[{ id, date }], got, total }`.
 */
const useMedalBoard = () => {
  const state = useCatGameState()
  const server = state.source === "server"
  const query = useGetAchievementsQuery(undefined, { skip: !server })

  if (!server) {
    const medals = MEDALS.map((m) => ({
      id: m.id,
      steps: m.steps,
      ...medalTier(state, m),
      dates: state.medals[m.id] || {},
    }))
    const milestones = ACHIEVEMENTS.map((a) => ({ id: a.id, date: state.achievements[a.id] || "" }))
    return { loading: false, error: null, medals, milestones, ...summary(medals) }
  }

  const data = query.data
  const medals = (data?.medals || [])
    .filter((m) => KNOWN_MEDALS.has(m.id))
    .map((m) => ({ id: m.id, steps: m.thresholds, value: m.value, tier: m.tier, dates: {} }))
  const milestones = (data?.achievements || [])
    .filter((a) => SERVER_ACHIEVEMENTS[a.id])
    .map((a) => ({ id: SERVER_ACHIEVEMENTS[a.id], date: a.unlockedAtUtc ? dayOf(a.unlockedAtUtc) : "" }))
  return {
    loading: query.isLoading,
    error: query.isError ? query.error : null,
    refetch: query.refetch,
    medals,
    milestones,
    ...summary(medals),
  }
}

export default useMedalBoard

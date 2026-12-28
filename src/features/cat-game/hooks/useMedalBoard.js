import { useGetAchievementsQuery } from "../api/catGameApi"
import useCatGameState from "../context/useCatGameState"
import useCatGameText from "./useCatGameText"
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
  review10: "review10",
  mission1: "mission1",
  fed5: "fed5",
  mastery: "mastery",
})

const dayOf = (utc) => todayKey(new Date(utc))

const summary = (medals) => ({
  got: medals.reduce((n, m) => n + m.tier + 1, 0),
  total: medals.length * MEDAL_TIERS.length,
})

/**
 * Huy chương và thành tích một lần của tab Tiến độ.
 *   Không lưu: tính từ state (utils/medals.js, utils/achievements.js), có ngày đạt từng bậc.
 *   Có server: GET /v1/games/achievements. Danh sách huy chương lấy từ bảng CatGameMedalDefinitions, và server không
 *   trả ngày đạt từng bậc. Huy chương hay thành tích mà i18n của client chưa có tên thì dùng tên, đơn vị và icon của
 *   server (chỉ có tiếng Việt).
 * Trả `{ loading, error, refetch, medals[{ id, steps, value, tier, dates, text, icon }], milestones[{ id, date, name }],
 * got, total }`. `text` là `{ name, desc, unit }` để hiện; `icon` là emoji của server, dùng khi client không có icon.
 */
const useMedalBoard = () => {
  const g = useCatGameText().progress
  const state = useCatGameState()
  const server = state.source === "server"
  const query = useGetAchievementsQuery(undefined, { skip: !server })

  if (!server) {
    const medals = MEDALS.map((m) => ({
      id: m.id,
      steps: m.steps,
      ...medalTier(state, m),
      dates: state.medals[m.id] || {},
      text: g.medals.list[m.id],
    }))
    const milestones = ACHIEVEMENTS.map((a) => ({ id: a.id, date: state.achievements[a.id] || "", name: g.ach[a.id] }))
    return { loading: false, error: null, medals, milestones, ...summary(medals) }
  }

  const data = query.data
  const medals = (data?.medals || []).map((m) => ({
    id: m.id,
    steps: m.thresholds,
    value: m.value,
    tier: m.tier,
    dates: {},
    text: g.medals.list[m.id] || { name: m.titleVi, desc: m.titleVi, unit: m.unitVi },
    icon: m.icon,
  }))
  const milestones = (data?.achievements || []).map((a) => ({
    id: a.id,
    date: a.unlockedAtUtc ? dayOf(a.unlockedAtUtc) : "",
    name: g.ach[SERVER_ACHIEVEMENTS[a.id]] || a.titleVi,
  }))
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

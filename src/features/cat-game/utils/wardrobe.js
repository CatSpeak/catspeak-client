import { GAME_LANGS, LEVELS } from "../constants/catGame"
import { levelOf } from "./catGameState"

/**
 * Đồ cho mèo (prototype: SHOP trong 013-vat-pham.data.js, owned() trong 034-mo-khoa-bai-va-level.js).
 * Mỗi món mở bằng một cách: có sẵn, thành tích (`ach`), đạt cấp (`lvl`), hoặc mua bằng cá (`price`, ở Shop).
 * Tên món nằm trong i18n (`cat.items.<slot>.<id>`).
 */
export const WARDROBE = Object.freeze({
  wear: [
    { id: "scarf", ach: "firstLesson" },
    { id: "glasses", price: 15 },
    { id: "phones", ach: "mission" },
    { id: "cape", price: 40 },
    { id: "cap", lvl: "C1" },
    { id: "crown", lvl: "C2" },
  ],
  skin: [
    { id: "classic" },
    { id: "flat" },
    { id: "sticker", price: 20 },
    { id: "line", price: 25 },
    { id: "pastel", price: 30 },
    { id: "gold", lvl: "C2" },
  ],
  room: [
    { id: "blush" },
    { id: "mint", price: 15 },
    { id: "sky", price: 15 },
    { id: "night", price: 25 },
    { id: "gold", lvl: "C2" },
  ],
})

export const WARDROBE_SLOTS = Object.keys(WARDROBE)

/** Thành tích mở đồ: xong bài lộ trình đầu tiên, hoặc hoàn thành nhiệm vụ thực tế đầu tiên. */
const hasAchievement = (state, ach) => {
  if (ach === "mission") return state.stats.missions > 0
  return ach === "firstLesson" && GAME_LANGS.some((lang) => Object.keys(state.done[lang]).length > 0)
}

/** Đạt cấp ở bất kỳ ngôn ngữ nào; C2 cần Mastery, tức qua cả 20 bài tổng kết của C2. */
const reachedLevel = (state, lvl) =>
  GAME_LANGS.some((lang) => {
    if (LEVELS.indexOf(levelOf(state, lang)) < LEVELS.indexOf(lvl)) return false
    return lvl !== "C2" || Object.keys(state.tests[lang]).filter((k) => k.startsWith("C2:")).length >= 20
  })

/** Mastery: qua hết bài tổng kết của C2 (isMastery). */
export const hasMastery = (state) => reachedLevel(state, "C2")

export const isOwned = (state, slot, item) => {
  if (!item.ach && !item.lvl && !item.price) return true
  if (state.owned.includes(`${slot}:${item.id}`)) return true
  if (item.ach) return hasAchievement(state, item.ach)
  if (item.lvl) return reachedLevel(state, item.lvl)
  return false
}

export const isEquipped = (state, slot, id) => (slot === "wear" ? state.wear.includes(id) : state[slot] === id)

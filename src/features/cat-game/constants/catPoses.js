/**
 * Tư thế mặc định theo tính cách mèo (prototype: PERS trong 012-config.js).
 * Câu nói của từng tính cách nằm trong i18n (`catGame.personality`).
 */
export const PERSONALITY_POSES = {
  cute: { pose: "wave", eyes: "happy", props: ["hearts"] },
  lazy: { pose: "down", eyes: "sleep", mouth: "smile", props: ["zzz"] },
  energetic: { pose: "cheer", props: ["stars"] },
  smart: { pose: "hold", props: ["book"], mouth: "smile" },
  mischievous: { pose: "point", eyes: "wink", tilt: -8 },
  calm: { pose: "mic", props: ["cup"], eyes: "happy", mouth: "smile" },
}

/** Nền sân khấu mèo (prototype: .room-*). */
export const CAT_ROOMS = ["blush", "mint", "sky", "night", "gold"]

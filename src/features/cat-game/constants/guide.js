/** Các bước hướng dẫn (prototype: TOUR) và trang trong game mà mỗi bước dẫn tới. */
export const GUIDE_STEPS = Object.freeze([
  ["welcome", "home"],
  ["stats", "wallet"],
  ["home", "home"],
  ["learn", "learn"],
  ["levels", "learn"],
  ["modes", "learn"],
  ["lesson", "learn"],
  ["practice", "practice"],
  ["cat", "cat"],
  ["shop", "shop"],
  ["progress", "progress"],
  ["profile", "profile"],
])

/** Bước hướng dẫn của chế độ này: chế độ API bỏ bước Mèo, Cửa hàng (hai trang chỉ chạy bằng dữ liệu tại chỗ). */
export const guideSteps = (server) =>
  server ? GUIDE_STEPS.filter(([id]) => id !== "cat" && id !== "shop") : GUIDE_STEPS

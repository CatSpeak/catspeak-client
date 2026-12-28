import { useCallback } from "react"
import { usePostCatGameEventsMutation } from "../api/catGameApi"

/**
 * Gửi một sự kiện thống kê hành vi lên server (POST /v1/games/analytics/events), dùng cùng tên sự kiện với mobile
 * (onboarding_quickstart, placement_start, placement_complete). Chỉ gọi ở chế độ API. Gửi rồi bỏ qua: lỗi không ảnh
 * hưởng gì tới người học nên không báo, không gửi lại.
 */
const useCatGameTrack = () => {
  const [postEvents] = usePostCatGameEventsMutation()
  return useCallback(
    (name, props = {}) => {
      postEvents({ events: [{ name, occurredAtUtc: new Date().toISOString(), props }] }).catch(() => {})
    },
    [postEvents],
  )
}

export default useCatGameTrack

import { useEffect, useRef } from "react"

/**
 * Gọi onTick(Date.now()) mỗi `ms` mili-giây khi `active`. Callback luôn là bản mới nhất của lần render gần nhất,
 * nên có thể đọc state hiện tại và setState ngay trong tick (ví dụ: hết giờ thì kết thúc lượt).
 */
const useTicker = (active, ms, onTick) => {
  const cb = useRef(onTick)
  useEffect(() => {
    cb.current = onTick
  })
  useEffect(() => {
    if (!active) return undefined
    const id = setInterval(() => cb.current(Date.now()), ms)
    return () => clearInterval(id)
  }, [active, ms])
}

export default useTicker

import React from "react"
import { Lightbulb } from "lucide-react"
import useCatGameText from "../hooks/useCatGameText"
import useCatGameState from "../context/useCatGameState"
import useCatGameDispatch from "../context/useCatGameDispatch"

/**
 * Gợi ý ngắn ở đầu một mục (prototype: HINT71, hintMount trong 161-goi-y-tung-muc.js). Trên web gợi ý là một thẻ
 * trong trang, không phải bóng nổi che nội dung. "Đã hiểu" ẩn gợi ý của mục đó; "Tắt gợi ý" ẩn tất cả.
 * Bật lại trong Cài đặt hoặc trang Hướng dẫn.
 */
const TabHint = ({ id, className = "" }) => {
  const g = useCatGameText()
  const t = g.hints
  const state = useCatGameState()
  const dispatch = useCatGameDispatch()
  const hint = t.items[id]
  if (!hint || state.hintsOff || state.hints[id]) return null
  return (
    <aside
      aria-labelledby={`hint-${id}`}
      className={`g-card flex flex-col gap-3 border-[var(--g-gold)] p-4 sm:flex-row sm:items-center ${className}`}
    >
      <Lightbulb size={24} className="shrink-0 text-[var(--g-gold)]" aria-hidden="true" />
      <div className="min-w-0 flex-1">
        <p id={`hint-${id}`} className="font-bold">
          {hint.title}
        </p>
        <p className="text-sm text-[var(--g-muted)]">{hint.body}</p>
      </div>
      <div className="flex shrink-0 gap-2">
        <button
          type="button"
          className="g-btn is-ghost is-small"
          onClick={() => dispatch({ type: "setPref", key: "hintsOff", value: true })}
        >
          {t.off}
        </button>
        <button type="button" className="g-btn is-small" onClick={() => dispatch({ type: "seeHint", id })}>
          {t.ok}
        </button>
      </div>
    </aside>
  )
}

export default TabHint

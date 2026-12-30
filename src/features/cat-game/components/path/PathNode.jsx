import React, { useId } from "react"
import { Link } from "react-router-dom"
import { Check, Lock, Star, Trophy } from "lucide-react"

/**
 * Một nút trên bản đồ Lộ trình (prototype: node() trong vPath). Bấm để mở ô thông tin bên dưới;
 * nút đang tới lượt có vòng sáng và bong bóng "Bắt đầu". Bài khoá vẫn bấm được để xem vì sao bị khoá.
 * `x` là độ lệch zig-zag; `info` là { title, body, action: { to, label } } hoặc null khi khoá.
 */
const PathNode = ({
  x,
  kind,
  done,
  locked,
  current,
  tag,
  tagTone,
  label,
  open,
  onToggle,
  info,
  lockedText,
  startLabel,
}) => {
  const popId = useId()
  const Icon = kind === "test" ? Trophy : done ? Check : locked ? Lock : Star
  const state = done ? "is-done" : locked ? "is-locked" : current ? "is-current" : ""
  return (
    <li className={`g-pn ${current && !open ? "has-start" : ""}`} style={{ "--x": x }}>
      {current && !open && (
        <span className="g-startb" aria-hidden="true">
          {startLabel}
        </span>
      )}
      <button
        type="button"
        className={`g-node ${state}`}
        aria-label={label}
        aria-expanded={open}
        aria-controls={open ? popId : undefined}
        aria-current={current ? "step" : undefined}
        onClick={onToggle}
      >
        <Icon size={30} strokeWidth={2.6} aria-hidden="true" />
      </button>
      {tag && <span className={`g-nsk ${tagTone}`}>{tag}</span>}
      {open && (
        <div id={popId} className={`g-pop ${locked ? "is-locked" : ""}`}>
          <p className="g-display text-lg font-extrabold leading-tight">{info?.title || label}</p>
          {locked ? (
            <p className="mt-1 text-sm text-[var(--g-muted)]">{lockedText}</p>
          ) : (
            <>
              <p className="mb-3 mt-1 text-sm opacity-90">{info.body}</p>
              <Link to={info.action.to} className="g-btn w-full">
                {info.action.label}
              </Link>
            </>
          )}
        </div>
      )}
    </li>
  )
}

export default PathNode

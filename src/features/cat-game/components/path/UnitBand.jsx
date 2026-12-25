import React from "react"
import { Link } from "react-router-dom"
import { Check, ChevronDown, Lock, NotebookText } from "lucide-react"

/**
 * Băng tên unit (prototype: .unitband trong vPath): số unit hoặc dấu xong/khoá, tên, ngữ pháp, tiến độ 0–9.
 * Bấm băng để mở bản đồ của unit. Nút sổ tay chỉ hiện dưới `lg`, từ `lg` sổ tay nằm ở cột phải.
 */
const UnitBand = ({
  color,
  index,
  name,
  sub,
  done,
  total,
  passed,
  locked,
  open,
  onToggle,
  notebookTo,
  notebookLabel,
}) => (
  <div className="flex items-stretch gap-2" style={{ "--uc": color }}>
    <button
      type="button"
      onClick={onToggle}
      aria-expanded={open}
      className={`g-unitband is-row flex-1 ${locked ? "is-locked" : ""}`}
    >
      <span className="g-unum" aria-hidden="true">
        {passed ? <Check size={20} strokeWidth={3} /> : locked ? <Lock size={18} /> : index + 1}
      </span>
      <span className="min-w-0 flex-1">
        <small className="block truncate text-[13px] font-bold opacity-85">{sub}</small>
        <b className="g-display block truncate text-lg font-extrabold leading-tight">{name}</b>
        <span className="g-ubar" aria-hidden="true">
          <i style={{ width: `${(done / total) * 100}%` }} />
        </span>
      </span>
      <span className="g-uchip tabular-nums">
        {done}/{total}
      </span>
      <ChevronDown
        size={18}
        aria-hidden="true"
        className={`shrink-0 transition-transform motion-reduce:transition-none ${open ? "rotate-180" : ""}`}
      />
    </button>
    {notebookTo && (
      <Link
        to={notebookTo}
        aria-label={notebookLabel}
        title={notebookLabel}
        className="g-unitband w-14 shrink-0 justify-center !px-0 lg:hidden"
      >
        <NotebookText size={22} aria-hidden="true" />
      </Link>
    )}
  </div>
)

export default UnitBand

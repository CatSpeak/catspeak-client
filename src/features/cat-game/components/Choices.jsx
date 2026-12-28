import React from "react"
import { Check } from "lucide-react"

/** Một nhóm nút chọn một (radio) dạng ô, ví dụ mục tiêu ngày, tính cách mèo, tốc độ đọc. */
const Choices = ({ label, options, value, onChange, cols = "grid-cols-3" }) => (
  <div role="radiogroup" aria-label={label} className={`grid gap-2 ${cols}`}>
    {options.map(([v, text, sub]) => {
      const on = v === value
      return (
        <button
          key={v}
          type="button"
          role="radio"
          aria-checked={on}
          onClick={() => onChange(v)}
          className={`flex min-h-12 flex-col items-center justify-center rounded-xl border-2 px-2 py-2 text-sm font-bold ${
            on ? "border-[var(--g-red)] bg-[var(--g-chip)]" : "border-[var(--g-line)] hover:border-[var(--g-red)]"
          }`}
        >
          <span className="flex items-center gap-1">
            {on && <Check size={14} aria-hidden="true" />}
            {text}
          </span>
          {sub && <small className="font-normal text-[var(--g-muted)]">{sub}</small>}
        </button>
      )
    })}
  </div>
)

export default Choices

import React from "react"
import { Delete, Star } from "lucide-react"
import { fmt } from "../../i18n"
import { ESCAPE_GAME } from "../../utils/escapeGame"

/** Phần dùng chung của Minigame 7, bản không lưu (EscapeGamePage) và bản server (ServerEscapeGame). */
const KEYS = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "del", "0", "ok"]
export const MODAL = "cs-game max-w-lg rounded-2xl bg-[var(--g-card)] text-[var(--g-ink)]"

export const Stars = ({ n, label }) => (
  <div className="g-stars mb-3" role="img" aria-label={label}>
    {[0, 1, 2].map((i) => (
      <span key={i} className={i < n ? "is-on" : ""} style={{ "--i": i }}>
        <Star className="size-3/5" fill="currentColor" strokeWidth={0} aria-hidden="true" />
      </span>
    ))}
  </div>
)

/** Ô màu nhỏ đứng trước tên màu, để màu không phải là tín hiệu duy nhất. */
export const Swatch = ({ col }) => (
  <i
    className="inline-block size-3 shrink-0 rounded-sm"
    style={{ background: ESCAPE_GAME.colors[col].bg }}
    aria-hidden="true"
  />
)

/** Bàn phím mã cửa: 4 ô theo thứ tự màu. Gõ số, Backspace và Enter trên bàn phím cũng dùng được. */
export const DoorPad = ({ game, t, onKey }) => (
  <div
    className="flex flex-col gap-3"
    onKeyDown={(e) => {
      const k = /^[0-9]$/.test(e.key) ? e.key : e.key === "Backspace" ? "del" : e.key === "Enter" ? "ok" : null
      if (!k) return
      e.preventDefault()
      onKey(k)
    }}
  >
    <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-[var(--g-muted)]">
      {t.doorNote}
      {t.colorNames.map((c, i) => (
        <span key={c} className="inline-flex items-center gap-1 font-semibold">
          <Swatch col={i} />
          {c}
        </span>
      ))}
    </p>
    <div className="flex justify-center gap-2" aria-live="polite">
      {[0, 1, 2, 3].map((i) => (
        <span
          key={i}
          className="es-slot"
          style={{ "--c": ESCAPE_GAME.colors[i].bg }}
          aria-label={fmt(t.codeSlot, { n: i + 1, color: t.colorNames[i], d: game.code[i] || "–" })}
        >
          {game.code[i] || ""}
        </span>
      ))}
    </div>
    {game.msg && (
      <p role="alert" className="text-center font-bold text-[var(--g-red)]">
        {t[game.msg]}
      </p>
    )}
    <div className="grid grid-cols-3 gap-2">
      {KEYS.map((k, i) => (
        <button
          key={k}
          type="button"
          className={`g-btn ${k === "ok" ? "is-ok" : "is-ghost"} text-lg tabular-nums`}
          onClick={() => onKey(k)}
          aria-label={k === "del" ? t.del : k === "ok" ? t.open : undefined}
          data-autofocus={i === 0 ? true : undefined}
        >
          {k === "del" ? <Delete size={20} aria-hidden="true" /> : k === "ok" ? t.open : k}
        </button>
      ))}
    </div>
  </div>
)

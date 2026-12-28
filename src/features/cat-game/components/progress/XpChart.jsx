import React, { useState } from "react"
import { GAME_RULES } from "../../constants/catGame"
import { fmt } from "../../i18n"
import useCatGameText from "../../hooks/useCatGameText"

const DAYS = 14
const PLOT_H = 160

const shiftDay = (key, n) => {
  const [y, m, d] = key.split("-").map(Number)
  const date = new Date(y, m - 1, d + n)
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`
}
const dayMonth = (key) => `${Number(key.slice(8))}/${Number(key.slice(5, 7))}`

/**
 * XP 14 ngày gần nhất (một chuỗi, cột theo ngày). Cột dùng `--g-chart` (đã kiểm màu cho nền sáng và tối),
 * đường nét đứt là mục tiêu ngày. Rê chuột hoặc focus vào cột để xem số; bảng bên dưới có cùng số liệu.
 * Chỉ ghi số trực tiếp trên cột cao nhất và hôm nay.
 */
const XpChart = ({ xpLog, today, goal = GAME_RULES.dailyGoal.xp }) => {
  const t = useCatGameText().progress.chart
  const [active, setActive] = useState(null)
  const days = Array.from({ length: DAYS }, (_, i) => shiftDay(today, i - DAYS + 1))
  const values = days.map((d) => xpLog[d] || 0)
  const top = Math.max(goal, ...values) * 1.15
  const peak = values.indexOf(Math.max(...values))
  const total = values.reduce((a, b) => a + b, 0)

  return (
    <section className="g-card p-4" aria-labelledby="xp-chart">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="xp-chart" className="g-display font-extrabold">
          {t.title}
        </h2>
        <p className="text-sm text-[var(--g-muted)] tabular-nums">{fmt(t.total, { xp: total })}</p>
      </div>
      <div className="relative mt-4" style={{ height: PLOT_H }} onMouseLeave={() => setActive(null)}>
        <div
          className="pointer-events-none absolute inset-x-0 border-t-2 border-dashed border-[var(--g-line)]"
          style={{ bottom: (goal / top) * PLOT_H }}
          aria-hidden="true"
        >
          <span className="absolute -top-5 right-0 text-xs text-[var(--g-muted)]">{fmt(t.goal, { xp: goal })}</span>
        </div>
        <ol className="absolute inset-0 flex items-end gap-[2px] border-b border-[var(--g-line)]">
          {days.map((d, i) => {
            const v = values[i]
            const label = fmt(t.bar, { date: dayMonth(d), xp: v })
            const showValue = v > 0 && (i === peak || d === today)
            return (
              <li
                key={d}
                tabIndex={0}
                aria-label={label}
                onMouseEnter={() => setActive(i)}
                onFocus={() => setActive(i)}
                onBlur={() => setActive(null)}
                className="relative flex h-full flex-1 cursor-default items-end justify-center rounded-t outline-none focus-visible:bg-[var(--g-chip)]"
              >
                {showValue && (
                  <span
                    className="absolute text-xs font-bold tabular-nums text-[var(--g-ink)]"
                    style={{ bottom: (v / top) * PLOT_H + 2 }}
                    aria-hidden="true"
                  >
                    {v}
                  </span>
                )}
                <span
                  className="block w-3/5 max-w-6 rounded-t bg-[var(--g-chart)]"
                  style={{ height: v ? Math.max(2, (v / top) * PLOT_H) : 0 }}
                />
                {active === i && (
                  <span
                    role="tooltip"
                    className="absolute bottom-full z-10 mb-1 whitespace-nowrap rounded-lg border border-[var(--g-line)] bg-[var(--g-card)] px-2 py-1 text-xs shadow"
                  >
                    <b className="tabular-nums">{fmt(t.xp, { xp: v })}</b>{" "}
                    <span className="text-[var(--g-muted)]">{dayMonth(d)}</span>
                  </span>
                )}
              </li>
            )
          })}
        </ol>
      </div>
      <ol className="mt-1 flex gap-[2px] text-center text-[10px] text-[var(--g-muted)] tabular-nums" aria-hidden="true">
        {days.map((d, i) => (
          <li key={d} className="flex-1">
            {i % 2 === (DAYS - 1) % 2 ? Number(d.slice(8)) : ""}
          </li>
        ))}
      </ol>
      <details className="mt-3 text-sm">
        <summary className="cursor-pointer text-[var(--g-muted)]">{t.table}</summary>
        <table className="mt-2 w-full text-left">
          <thead>
            <tr className="text-[var(--g-muted)]">
              <th className="py-1 font-medium">{t.date}</th>
              <th className="py-1 text-right font-medium">XP</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--g-line)]">
            {days.map((d, i) => (
              <tr key={d}>
                <td className="py-1">{dayMonth(d)}</td>
                <td className="py-1 text-right tabular-nums">{values[i]}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </section>
  )
}

export default XpChart

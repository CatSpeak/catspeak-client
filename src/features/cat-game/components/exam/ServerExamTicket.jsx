import React, { useState } from "react"
import { fmt } from "../../i18n"
import useLearnText from "../../hooks/useLearnText"
import { BTN_PRIMARY, INPUT, PANEL, TEXT_MUTED, TEXT_STRONG } from "../ui"

const CHOICE =
  "flex cursor-pointer items-start gap-3 rounded-xl border-2 border-[var(--g-line)] p-4 has-[:checked]:border-[var(--g-red)] has-[:checked]:bg-[var(--g-chip)]"

/**
 * Phiếu dự thi của đề server (BA 9.1): tên thí sinh, chọn phần thi, chọn chế độ. Số báo danh do server cấp khi bắt
 * đầu, nên chỉ hiện ở đầu phòng thi. `onStart({ sectionIds, candidateName, mode })`; `starting` khoá nút khi đang mở đề.
 */
const ServerExamTicket = ({ exam, set, mode: preset, onStart, starting }) => {
  const g = useLearnText()
  const lb = g.exam.lobby
  const s = g.exam.server
  const [name, setName] = useState("")
  const [picked, setPicked] = useState(() => set.sections.map((x) => x.sectionId))
  const [mode, setMode] = useState(preset)
  const toggle = (id) => setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]))
  // Giữ thứ tự phần thi của đề, không theo thứ tự bấm chọn.
  const sectionIds = set.sections.map((x) => x.sectionId).filter((id) => picked.includes(id))
  const minutes = Math.round(
    set.sections.filter((x) => picked.includes(x.sectionId)).reduce((t, x) => t + x.durationSec, 0) / 60,
  )

  return (
    <form
      className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px] lg:items-start"
      onSubmit={(e) => {
        e.preventDefault()
        if (sectionIds.length) onStart({ sectionIds, candidateName: name.trim(), mode })
      }}
    >
      <div className="flex flex-col gap-6">
        <section className={`${PANEL} overflow-hidden`}>
          <h2 className="bg-[var(--g-red)] px-6 py-3 text-sm font-bold uppercase tracking-wider text-white">
            {lb.ticket} · {set.titleVi}
          </h2>
          <div className="flex flex-col gap-2 p-6">
            <label htmlFor="sx-name" className={`text-sm font-semibold ${TEXT_STRONG}`}>
              {s.candidateName}
            </label>
            <input
              id="sx-name"
              value={name}
              maxLength={80}
              autoComplete="name"
              onChange={(e) => setName(e.target.value)}
              className={`${INPUT} sm:max-w-sm`}
            />
            <p className={`text-sm ${TEXT_MUTED}`}>{s.candidateNote}</p>
          </div>
        </section>

        <fieldset className={`${PANEL} p-6`}>
          <legend className={`px-1 text-sm font-bold ${TEXT_STRONG}`}>{lb.sections}</legend>
          <div className="mt-2 grid gap-3 sm:grid-cols-2">
            {set.sections.map((x) => (
              <label key={x.sectionId} className={CHOICE}>
                <input
                  type="checkbox"
                  checked={picked.includes(x.sectionId)}
                  onChange={() => toggle(x.sectionId)}
                  className="mt-1 size-4 accent-[var(--g-red)]"
                />
                <span>
                  <span className={`block font-semibold ${TEXT_STRONG}`}>{x.titleVi}</span>
                  <span className={`text-sm ${TEXT_MUTED}`}>
                    {fmt(s.meta, { n: x.questionCount, min: Math.round(x.durationSec / 60) })}
                  </span>
                </span>
              </label>
            ))}
          </div>
        </fieldset>

        <fieldset className={`${PANEL} p-6`}>
          <legend className={`px-1 text-sm font-bold ${TEXT_STRONG}`}>{lb.mode}</legend>
          <div className="mt-2 grid gap-3 sm:grid-cols-2">
            {[
              ["real", lb.real, s.realDesc],
              ["practice", lb.practice, s.practiceDesc],
            ].map(([key, label, desc]) => (
              <label key={key} className={CHOICE}>
                <input
                  type="radio"
                  name="sx-mode"
                  checked={mode === key}
                  onChange={() => setMode(key)}
                  className="mt-1 size-4 accent-[var(--g-red)]"
                />
                <span>
                  <span className={`block font-semibold ${TEXT_STRONG}`}>{label}</span>
                  <span className={`text-sm ${TEXT_MUTED}`}>{desc}</span>
                </span>
              </label>
            ))}
          </div>
        </fieldset>
      </div>

      <aside className={`${PANEL} flex flex-col gap-3 p-6 lg:sticky lg:top-24`}>
        <h2 className={`font-bold ${TEXT_STRONG}`}>{exam.titleVi}</h2>
        <p className={`text-sm ${TEXT_MUTED}`}>
          {mode === "real" ? fmt(s.realTime, { min: minutes }) : s.practiceTime}
        </p>
        <button type="submit" disabled={!sectionIds.length || starting} aria-busy={starting} className={BTN_PRIMARY}>
          {lb.start}
        </button>
        {!sectionIds.length && <p className="text-sm text-rose-600 dark:text-rose-300">{lb.pickOne}</p>}
      </aside>
    </form>
  )
}

export default ServerExamTicket

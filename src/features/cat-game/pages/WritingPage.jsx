import React from "react"
import { Link, Navigate, useParams, useSearchParams } from "react-router-dom"
import { Check } from "lucide-react"
import { isModeAvailable } from "../constants/learnModes"
import { learnPath } from "../utils/catGamePaths"
import { writtenCount } from "../utils/writingSets"
import { fmt } from "../i18n"
import useLearnText from "../hooks/useLearnText"
import useWritingSets from "../hooks/useWritingSets"
import useCatGameState from "../context/useCatGameState"
import SectionHeader from "../components/SectionHeader"
import { PANEL, TEXT_MUTED, TEXT_STRONG } from "../components/ui"
import TabHint from "../components/TabHint"
import ServerWriting from "../components/writing/ServerWriting"

const FILTERS = ["all", "todo", "done"]

/**
 * Chọn bộ chữ và chữ cần luyện (prototype: vWriteHome): tab bộ chữ có tiến độ, lọc Tất cả / Chưa viết / Đã viết,
 * lưới 5 → 12 cột. `?set=` giữ bộ đang xem, `?f=` giữ bộ lọc. Đã đăng nhập thì bộ chữ, nét và tiến độ lấy từ server
 * (ServerWriting); chưa đăng nhập thì dùng bộ chữ tại chỗ, đánh dấu đã viết bằng tay.
 */
const WritingPage = () => {
  const { lang } = useParams()
  const g = useLearnText()
  const w = g.writing
  const sets = useWritingSets(lang)
  const state = useCatGameState()
  const written = state.written[lang]
  const [params, setParams] = useSearchParams()
  if (!isModeAvailable(lang, "writing")) return <Navigate to={learnPath(lang)} replace />
  const header = (
    <>
      <SectionHeader
        title={g.modes.writing.name}
        subtitle={state.source === "server" ? w.server.subtitle : w.subtitle}
        backTo={learnPath(lang)}
        backLabel={fmt(g.title, { lang: g.langNames[lang] })}
      />
      <TabHint id="writing" />
    </>
  )
  if (state.source === "server")
    return (
      <div className="flex flex-col gap-5">
        {header}
        <ServerWriting />
      </div>
    )

  const set = sets.find((s) => s.id === params.get("set")) || sets[0]
  const filter = FILTERS.includes(params.get("f")) ? params.get("f") : "all"
  const done = writtenCount(written, set.chars)
  const list = set.chars
    .map((ch, i) => [ch, i])
    .filter(([ch]) => filter === "all" || (filter === "done") === Boolean(written[ch.c]))
  const setFilter = (f) => setParams(f === "all" ? { set: set.id } : { set: set.id, f })

  return (
    <div className="flex flex-col gap-5">
      {header}
      <div role="tablist" aria-label={w.sets} className="flex flex-wrap gap-2">
        {sets.map((s) => (
          <button
            key={s.id}
            type="button"
            role="tab"
            aria-selected={s.id === set.id}
            onClick={() => setParams({ set: s.id })}
            className={`rounded-xl border px-4 py-2 text-left cursor-pointer ${
              s.id === set.id
                ? "border-[var(--g-red)] bg-[var(--g-chip)]"
                : "border-[var(--g-line)] bg-[var(--g-card)] hover:border-[var(--g-muted)]"
            }`}
          >
            <span className={`block text-sm font-semibold ${TEXT_STRONG}`}>{s.n}</span>
            <span className={`text-xs tabular-nums ${TEXT_MUTED}`}>
              {fmt(w.setProgress, { done: writtenCount(written, s.chars), total: s.chars.length })}
            </span>
          </button>
        ))}
      </div>
      <section className={`${PANEL} flex flex-col gap-4 p-4`}>
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="min-w-0 flex-1 lg:max-w-md">
            <p className={`text-sm ${TEXT_MUTED}`}>
              {set.sub} · {fmt(w.written, { done, total: set.chars.length })}
            </p>
            <div
              className="g-bar mt-2"
              role="progressbar"
              aria-label={w.progressLabel}
              aria-valuemin={0}
              aria-valuemax={set.chars.length}
              aria-valuenow={done}
            >
              <i style={{ width: `${(done / set.chars.length) * 100}%` }} />
            </div>
          </div>
          <div role="group" aria-label={w.filterLabel} className="flex gap-1.5">
            {FILTERS.map((f) => (
              <button
                key={f}
                type="button"
                aria-pressed={f === filter}
                onClick={() => setFilter(f)}
                className={`min-h-9 rounded-full px-4 text-sm font-semibold cursor-pointer ${
                  f === filter ? "bg-[var(--g-red)] text-white" : "bg-[var(--g-chip)] text-[var(--g-ink)]"
                }`}
              >
                {w.filters[f]}
              </button>
            ))}
          </div>
        </div>
        {list.length ? (
          <ul className="grid grid-cols-5 gap-2 sm:grid-cols-8 lg:grid-cols-10 xl:grid-cols-12">
            {list.map(([ch, i]) => {
              const ok = Boolean(written[ch.c])
              return (
                <li key={`${ch.c}-${i}`}>
                  <Link
                    to={learnPath(lang, "writing", set.id, i)}
                    title={[ch.r, ch.m].filter(Boolean).join(" · ")}
                    aria-label={ok ? fmt(w.writtenChar, { char: ch.c }) : undefined}
                    className={`relative flex aspect-square flex-col items-center justify-center rounded-xl border hover:border-[var(--g-red)] ${
                      ok
                        ? "border-emerald-500 bg-emerald-50 dark:border-emerald-400 dark:bg-emerald-950/40"
                        : "border-[var(--g-line)]"
                    }`}
                  >
                    {ok && (
                      <Check
                        size={14}
                        className="absolute right-1 top-1 text-emerald-600 dark:text-emerald-400"
                        aria-hidden="true"
                      />
                    )}
                    <span className={`text-2xl ${TEXT_STRONG}`} lang={lang}>
                      {ch.c}
                    </span>
                    <span className={`max-w-full truncate px-1 text-[11px] ${TEXT_MUTED}`}>{ch.r}</span>
                  </Link>
                </li>
              )
            })}
          </ul>
        ) : (
          <p className={`py-8 text-center text-sm ${TEXT_MUTED}`}>{w.empty[filter]}</p>
        )}
      </section>
    </div>
  )
}

export default WritingPage

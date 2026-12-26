import React from "react"
import { Link, useParams, useSearchParams } from "react-router-dom"
import { Check } from "lucide-react"
import { useGetWriteSetQuery, useGetWriteSetsQuery } from "../../api/catGameApi"
import { fmt } from "../../i18n"
import useLearnText from "../../hooks/useLearnText"
import { learnPath } from "../../utils/catGamePaths"
import { charOf } from "../../utils/strokes"
import { PANEL, TEXT_MUTED, TEXT_STRONG } from "../ui"
import LoadState from "../LoadState"
import ServerErrorCard from "../ServerErrorCard"

const FILTERS = ["all", "todo", "done"]

/**
 * Viết chữ có lưu tiến độ (GET /v1/write/sets, /sets/{id}): tab bộ chữ, giản thể / phồn thể khi bộ có, lọc Tất cả /
 * Chưa viết / Đã viết và lưới chữ. `?set=` giữ bộ đang xem, `?v=traditional` giữ dạng chữ, `?f=` giữ bộ lọc.
 */
const ServerWriting = () => {
  const { lang } = useParams()
  const w = useLearnText().writing
  const t = w.server
  const [params, setParams] = useSearchParams()
  const sets = useGetWriteSetsQuery({ lang })
  const items = sets.data?.items || []
  const set = items.find((s) => s.setId === params.get("set")) || items[0]
  const detail = useGetWriteSetQuery({ setId: set?.setId }, { skip: !set })

  if (sets.isError) return <ServerErrorCard error={sets.error} onRetry={sets.refetch} />
  if (sets.isLoading) return <LoadState />
  if (!set) return <p className={TEXT_MUTED}>{t.noSets}</p>

  const variant = set.hasTraditional && params.get("v") === "traditional" ? "traditional" : "simplified"
  const filter = FILTERS.includes(params.get("f")) ? params.get("f") : "all"
  const go = (next) => {
    const merged = { set: set.setId, v: variant, f: filter, ...next }
    setParams(
      Object.fromEntries(
        Object.entries(merged).filter(([k, v]) => !(k === "v" && v === "simplified") && !(k === "f" && v === "all")),
      ),
    )
  }
  const chars = detail.data?.characters || []
  const done = chars.filter((c) => c.done).length
  const list = chars.map((c, i) => [c, i]).filter(([c]) => filter === "all" || (filter === "done") === c.done)
  const query = variant === "traditional" ? "?v=traditional" : ""

  return (
    <>
      <div role="tablist" aria-label={w.sets} className="flex flex-wrap gap-2">
        {items.map((s) => (
          <button
            key={s.setId}
            type="button"
            role="tab"
            aria-selected={s.setId === set.setId}
            onClick={() => setParams({ set: s.setId })}
            className={`rounded-xl border px-4 py-2 text-left cursor-pointer ${
              s.setId === set.setId
                ? "border-[var(--g-red)] bg-[var(--g-chip)]"
                : "border-[var(--g-line)] bg-[var(--g-card)] hover:border-[var(--g-muted)]"
            }`}
          >
            <span className={`block text-sm font-semibold ${TEXT_STRONG}`}>{s.titleVi}</span>
            <span className={`text-xs tabular-nums ${TEXT_MUTED}`}>
              {fmt(w.setProgress, { done: s.doneCount, total: s.charCount })}
            </span>
          </button>
        ))}
      </div>
      <section className={`${PANEL} flex flex-col gap-4 p-4`}>
        {detail.isError ? (
          <ServerErrorCard error={detail.error} onRetry={detail.refetch} />
        ) : detail.isFetching && !detail.data ? (
          <LoadState />
        ) : (
          <>
            <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
              <div className="min-w-0 flex-1 lg:max-w-md">
                <p className={`text-sm ${TEXT_MUTED}`}>{fmt(w.written, { done, total: chars.length })}</p>
                <div
                  className="g-bar mt-2"
                  role="progressbar"
                  aria-label={w.progressLabel}
                  aria-valuemin={0}
                  aria-valuemax={chars.length}
                  aria-valuenow={done}
                >
                  <i style={{ width: `${chars.length ? (done / chars.length) * 100 : 0}%` }} />
                </div>
              </div>
              <div className="flex flex-wrap gap-3">
                {set.hasTraditional && (
                  <div role="group" aria-label={t.variantLabel} className="flex gap-1.5">
                    {["simplified", "traditional"].map((v) => (
                      <button
                        key={v}
                        type="button"
                        aria-pressed={v === variant}
                        onClick={() => go({ v })}
                        className={`min-h-9 rounded-full px-4 text-sm font-semibold cursor-pointer ${
                          v === variant
                            ? "bg-[var(--g-ink)] text-[var(--g-bg)]"
                            : "bg-[var(--g-chip)] text-[var(--g-ink)]"
                        }`}
                      >
                        {w[v].label}
                      </button>
                    ))}
                  </div>
                )}
                <div role="group" aria-label={w.filterLabel} className="flex gap-1.5">
                  {FILTERS.map((f) => (
                    <button
                      key={f}
                      type="button"
                      aria-pressed={f === filter}
                      onClick={() => go({ f })}
                      className={`min-h-9 rounded-full px-4 text-sm font-semibold cursor-pointer ${
                        f === filter ? "bg-[var(--g-red)] text-white" : "bg-[var(--g-chip)] text-[var(--g-ink)]"
                      }`}
                    >
                      {w.filters[f]}
                    </button>
                  ))}
                </div>
              </div>
            </div>
            {list.length ? (
              <ul className="grid grid-cols-5 gap-2 sm:grid-cols-8 lg:grid-cols-10 xl:grid-cols-12">
                {list.map(([c, i]) => (
                  <li key={c.character}>
                    <Link
                      to={`${learnPath(lang, "writing", set.setId, i)}${query}`}
                      title={[c.reading, c.meaningVi].filter(Boolean).join(" · ") || undefined}
                      aria-label={c.done ? fmt(w.writtenChar, { char: charOf(c, variant) }) : undefined}
                      className={`relative flex aspect-square flex-col items-center justify-center rounded-xl border hover:border-[var(--g-red)] ${
                        c.done
                          ? "border-emerald-500 bg-emerald-50 dark:border-emerald-400 dark:bg-emerald-950/40"
                          : "border-[var(--g-line)]"
                      }`}
                    >
                      {c.done && (
                        <Check
                          size={14}
                          className="absolute right-1 top-1 text-emerald-600 dark:text-emerald-400"
                          aria-hidden="true"
                        />
                      )}
                      <span className={`text-2xl ${TEXT_STRONG}`} lang={lang}>
                        {charOf(c, variant)}
                      </span>
                      <span className={`max-w-full truncate px-1 text-[11px] ${TEXT_MUTED}`}>
                        {c.reading || fmt(t.strokes, { n: c.strokeCount })}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            ) : (
              <p className={`py-8 text-center text-sm ${TEXT_MUTED}`}>{w.empty[filter]}</p>
            )}
          </>
        )}
      </section>
    </>
  )
}

export default ServerWriting

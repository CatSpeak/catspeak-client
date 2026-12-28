import React, { useState } from "react"
import Modal from "@/shared/components/ui/Modal"
import { useLanguage } from "@/shared/context/LanguageContext"
import { fmt } from "../../i18n"
import useCatGameText from "../../hooks/useCatGameText"
import useMedalBoard from "../../hooks/useMedalBoard"
import { MEDAL_TIERS, compactNumber } from "../../utils/medals"
import ServerErrorCard from "../ServerErrorCard"
import Medal from "./Medal"

/** Viền thẻ theo bậc (mdc.t0–t3). */
const CARD = [
  "border-[#d9a47a]",
  "border-[#b9c3cd]",
  "border-[#f2b632] bg-gradient-to-b from-[#fffbea] to-[var(--g-card)] dark:from-[#3a2f0a]",
  "border-[#74c0fc] bg-gradient-to-b from-[#eef8ff] to-[var(--g-card)] shadow-[0_0_12px_#74c0fc66] dark:from-[#0b3150]",
]

const shortDate = (d) => d.split("-").reverse().join("/")

/**
 * Chi tiết một huy chương (mdModal): 4 bậc, ngưỡng từng bậc, ngày đạt hoặc % tới bậc kế tiếp.
 * Server không trả ngày đạt từng bậc, nên bậc đã đạt mà không có ngày thì chỉ đánh dấu.
 */
const MedalDialog = ({ medal, onClose }) => {
  const t = useCatGameText().progress.medals
  const { language } = useLanguage()
  const { value, tier, dates: rec } = medal
  const n = (x) => compactNumber(x, language)
  return (
    <Modal
      open
      onClose={onClose}
      title={medal.text.name}
      className="cs-game max-w-md rounded-2xl bg-[var(--g-card)] text-[var(--g-ink)]"
      bodyClassName="px-6"
      fullScreenOnMobile={false}
      footer={
        <button type="button" onClick={onClose} className="g-btn w-full" data-autofocus>
          {t.close}
        </button>
      }
    >
      <div className="flex flex-col items-center text-center">
        <Medal id={medal.id} tier={tier} emoji={medal.icon} className="g-float w-28" />
        <p className="mt-2 text-sm text-[var(--g-muted)]">
          {fmt(t.now, { desc: medal.text.desc, n: n(value), unit: medal.text.unit })}
        </p>
        <ol className="mt-4 grid w-full grid-cols-4 gap-2">
          {MEDAL_TIERS.map((T, i) => {
            const got = i <= tier
            const status = rec[i]
              ? shortDate(rec[i])
              : got
                ? "✓"
                : i === tier + 1
                  ? `${Math.round((value / medal.steps[i]) * 100)}%`
                  : "—"
            return (
              <li
                key={T.k}
                className={`flex flex-col items-center rounded-xl border-2 px-1 py-2 ${
                  got ? "border-[var(--g-gold)]" : "border-[var(--g-line)] opacity-70"
                }`}
              >
                <Medal id={medal.id} tier={got ? i : -1} emoji={medal.icon} className="w-12" />
                <b className="text-xs">{t.tiers[i]}</b>
                <small className="text-[11px] text-[var(--g-muted)] tabular-nums">{n(medal.steps[i])}</small>
                <em className="text-[11px] not-italic tabular-nums">{status}</em>
              </li>
            )
          })}
        </ol>
      </div>
    </Modal>
  )
}

/**
 * Khu Thành tích của tab Tiến độ (prototype: medalSec): huy chương 4 bậc, số huy chương theo bậc,
 * bấm vào huy chương để xem chi tiết. Các thành tích một lần cũ nằm trong phần "Cột mốc một lần".
 */
const MedalSection = () => {
  const p = useCatGameText().progress
  const t = p.medals
  const { language } = useLanguage()
  const [open, setOpen] = useState(null)
  const board = useMedalBoard()
  const { got, total, medals } = board
  const byTier = MEDAL_TIERS.map((_, i) => medals.filter((m) => m.tier >= i).length)
  const milestones = board.milestones.filter((a) => a.date).length
  const n = (x) => compactNumber(x, language)

  if (board.error) return <ServerErrorCard error={board.error} onRetry={board.refetch} />

  return (
    <section className="g-card p-4" aria-labelledby="pg-ach" aria-busy={board.loading}>
      <div className="flex items-baseline justify-between gap-2">
        <h2 id="pg-ach" className="g-display font-extrabold">
          {p.achTitle}
        </h2>
        {!board.loading && (
          <span className="text-sm font-bold text-[var(--g-muted)] tabular-nums">{fmt(t.count, { got, total })}</span>
        )}
      </div>
      <ul className="mt-2 flex flex-wrap gap-1.5" aria-label={t.byTier}>
        {MEDAL_TIERS.map((T, i) => (
          <li
            key={T.k}
            className="flex items-center gap-1.5 rounded-lg bg-[var(--g-chip)] px-2 py-0.5 text-xs font-bold"
          >
            <i
              className="size-3 rounded-full"
              style={{ background: `radial-gradient(circle at 35% 30%, #fff, ${T.c[1]} 55%, ${T.c[2]})` }}
              aria-hidden="true"
            />
            {fmt(t.tierCount, { n: byTier[i], tier: t.tiers[i] })}
          </li>
        ))}
      </ul>

      <ul className="mt-3 grid grid-cols-3 gap-2 sm:grid-cols-5 lg:grid-cols-3 xl:grid-cols-4">
        {medals.map((m) => {
          const { value, tier } = m
          const next = m.steps[tier + 1]
          const pct = next ? Math.min(100, (value / next) * 100) : 100
          const { name } = m.text
          return (
            <li key={m.id}>
              <button
                type="button"
                onClick={() => setOpen(m)}
                className={`flex h-full w-full flex-col items-center gap-0.5 rounded-xl border-2 bg-[var(--g-card)] px-1 pb-2 pt-1.5 text-center transition-transform hover:-translate-y-0.5 ${
                  tier < 0 ? "border-[var(--g-line)]" : CARD[tier]
                }`}
                aria-label={`${name}: ${tier < 0 ? t.none : t.tiers[tier]}`}
              >
                <Medal id={m.id} tier={tier} emoji={m.icon} className="w-14" />
                <b className="flex min-h-8 items-center text-xs leading-tight">{name}</b>
                <small className="text-[11px] font-bold text-[var(--g-muted)]">
                  {tier < 0 ? t.none : t.tiers[tier]}
                  {tier === MEDAL_TIERS.length - 1 && ` · ${t.max}`}
                </small>
                <span className="mt-0.5 h-1.5 w-[84%] overflow-hidden rounded bg-[var(--g-chip)]" aria-hidden="true">
                  <i
                    className="block h-full bg-gradient-to-r from-[#f2b632] to-[var(--g-red)]"
                    style={{ width: `${pct}%` }}
                  />
                </span>
                <em className="text-[10px] not-italic text-[var(--g-muted)] tabular-nums">
                  {next
                    ? fmt(t.next, { n: n(value), next: n(next), tier: t.tiers[tier + 1] })
                    : `${n(value)} ${m.text.unit}`}
                </em>
              </button>
            </li>
          )
        })}
      </ul>

      <details className="mt-3">
        <summary className="cursor-pointer text-sm font-bold">
          {fmt(t.milestones, { n: milestones, total: board.milestones.length })}
        </summary>
        <ul className="mt-2 grid grid-cols-2 gap-2">
          {board.milestones.map((a) => {
            const { date } = a
            return (
              <li
                key={a.id}
                className={`rounded-xl border-2 p-2 text-sm ${
                  date ? "border-[var(--g-gold)]" : "border-[var(--g-line)] opacity-60"
                }`}
              >
                <span className="block font-bold leading-tight">{a.name}</span>
                <span className="text-xs text-[var(--g-muted)]">{date ? shortDate(date) : p.locked}</span>
              </li>
            )
          })}
        </ul>
      </details>

      {open && <MedalDialog medal={open} onClose={() => setOpen(null)} />}
    </section>
  )
}

export default MedalSection

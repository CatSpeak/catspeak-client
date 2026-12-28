import React from "react"
import { Link, useParams } from "react-router-dom"
import { Stamp } from "lucide-react"
import { GAME_RULES } from "../../constants/catGame"
import { fmt } from "../../i18n"
import useCatGameText from "../../hooks/useCatGameText"
import useCatGameState from "../../context/useCatGameState"
import { stampCity } from "../../utils/passport"
import Cat from "../Cat"

const FW_COLORS = ["#ffd34d", "#ff6aa8", "#7ad7ff", "#8dff8a", "#ffb347", "#d59bff", "#ffffff"]

/** Pháo hoa trang trí (fwHTML); tắt khi người dùng chọn giảm chuyển động. */
const Fireworks = () => (
  <div className="g-fw" aria-hidden="true">
    {FW_COLORS.map((c, i) => (
      <span key={c} style={{ left: `${10 + i * 13}%`, "--c": c, "--d": `${(i * 0.45).toFixed(2)}s` }}>
        {Array.from({ length: 12 }, (_, j) => (
          <i key={j} style={{ "--a": `${j * 30}deg` }} />
        ))}
      </span>
    ))}
  </div>
)

/** Cúp có số unit (trophySVG). */
const Trophy = ({ n }) => (
  <svg viewBox="0 0 120 120" className="g-trophy" aria-hidden="true">
    <defs>
      <linearGradient id="g-trophy-fill" x1="0" x2="0" y1="0" y2="1">
        <stop offset="0" stopColor="#ffe66b" />
        <stop offset="1" stopColor="#f2a900" />
      </linearGradient>
    </defs>
    <path d="M30 22h60v18c0 22-13 36-30 36S30 62 30 40z" fill="url(#g-trophy-fill)" stroke="#b57d00" strokeWidth="3" />
    <path
      d="M30 28H16c0 16 8 24 18 26M90 28h14c0 16-8 24-18 26"
      fill="none"
      stroke="#f2a900"
      strokeWidth="6"
      strokeLinecap="round"
    />
    <rect x="52" y="74" width="16" height="16" fill="#f2a900" />
    <rect x="36" y="90" width="48" height="12" rx="4" fill="#b57d00" />
    <text x="60" y="56" textAnchor="middle" fontWeight="800" fontSize="26" fill="#8a5a00" className="g-display">
      {n}
    </text>
    <path d="M44 30c-2 10 0 20 6 26" stroke="#ffffff88" strokeWidth="5" fill="none" strokeLinecap="round" />
  </svg>
)

/**
 * Màn Xong Unit (prototype: vUnitDone trong 216-an-mung-va-hoan-thanh-unit.js, ppUdone): cúp, mèo cổ vũ,
 * số liệu của unit, tiến độ cấp, con dấu Passport mới (khi qua lần đầu) và nút học unit kế tiếp.
 * `info` do trang bài tổng kết dựng: { label, name, words, grammar, next: { href, label } | null, notebook }.
 */
const UnitDoneHero = ({ progress, reward, accuracy }) => {
  const { lang } = useParams()
  const t = useCatGameText()
  const u = t.rewards.unitDone
  const state = useCatGameState()
  const { level, info } = progress
  const unit = Number(progress.key.split(":")[1])
  const passed = Object.keys(state.tests[lang]).filter((k) => k.startsWith(`${level}:`)).length
  const city = stampCity(lang, level, unit)
  const stats = [
    { label: u.words, value: info.words },
    { label: u.accuracy, value: `${accuracy}%` },
    { label: u.xp, value: `+${reward.xp}` },
    { label: u.food, value: `+${reward.food}` },
  ]

  return (
    <section
      className="relative overflow-hidden rounded-3xl bg-[#9b0f1a] px-6 pb-8 pt-6 text-center text-white lg:col-span-2"
      aria-labelledby="unit-done"
    >
      <Fireworks />
      <div className="relative mx-auto flex max-w-xl flex-col items-center">
        <p className="text-xs font-extrabold uppercase tracking-widest opacity-90">{u.kicker}</p>
        <Trophy n={unit + 1} />
        <Cat
          pose="cheer"
          eyes="happy"
          skin={state.skin}
          props={["stars", "crown", ...state.wear]}
          className="-mt-4 w-28"
        />
        <h1 id="unit-done" className="g-display mt-1 text-2xl font-extrabold sm:text-3xl">
          {fmt(u.title, { n: unit + 1 })}
        </h1>
        <p className="text-sm opacity-90">
          {info.label} · {info.name}
        </p>
        <dl className="mt-4 grid w-full grid-cols-2 gap-2 sm:grid-cols-4">
          {stats.map((s) => (
            <div key={s.label} className="rounded-2xl border border-white/25 bg-white/15 px-2 py-2">
              <dt className="text-xs opacity-90">{s.label}</dt>
              <dd className="g-display text-xl font-extrabold tabular-nums">{s.value}</dd>
            </div>
          ))}
        </dl>
        {info.grammar && (
          <p className="mt-3 text-sm">
            <span className="opacity-90">{u.grammar}: </span>
            <b lang={lang}>{info.grammar}</b>
          </p>
        )}
        <div className="mt-3 w-full">
          <p className="flex justify-between text-xs font-bold">
            <span>{fmt(u.level, { level, done: passed, total: GAME_RULES.unitsPerLevel })}</span>
          </p>
          <div
            className="mt-1 h-2.5 overflow-hidden rounded-full bg-white/25"
            role="progressbar"
            aria-label={fmt(u.level, { level, done: passed, total: GAME_RULES.unitsPerLevel })}
            aria-valuenow={passed}
            aria-valuemin={0}
            aria-valuemax={GAME_RULES.unitsPerLevel}
          >
            <i
              className="block h-full rounded-full bg-[#ffd34d]"
              style={{ width: `${(passed / GAME_RULES.unitsPerLevel) * 100}%` }}
            />
          </div>
        </div>
        <p className="mt-3 text-sm">{u.messages[unit % u.messages.length]}</p>
        {reward.stamp && (
          <p className="mt-3 flex items-center gap-1.5 rounded-full bg-white px-3 py-1 text-sm font-bold text-[#9b0f1a]">
            <Stamp size={16} aria-hidden="true" />
            {fmt(u.stamp, { city: city.native, country: t.progress.passport.countries[city.country] })}
          </p>
        )}
        <div className="mt-5 flex w-full flex-col gap-2 sm:flex-row sm:justify-center">
          {info.next && (
            <Link to={info.next.href} className="g-btn is-gold">
              {fmt(u.next, { unit: info.next.label })}
            </Link>
          )}
          <Link
            to={info.notebook}
            className="inline-flex items-center justify-center rounded-2xl border-2 border-white/60 px-4 py-2 font-bold hover:bg-white/10"
          >
            {u.notebook}
          </Link>
        </div>
      </div>
    </section>
  )
}

export default UnitDoneHero

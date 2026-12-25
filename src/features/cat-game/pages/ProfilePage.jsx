import React from "react"
import { Link, useParams } from "react-router-dom"
import { Award, BookOpenCheck, ChevronRight, Settings, Stamp, Wallet, Zap } from "lucide-react"
import { fmt } from "../i18n"
import useCatGameText from "../hooks/useCatGameText"
import useCatGameState from "../context/useCatGameState"
import { GAME_LANGS } from "../constants/catGame"
import { levelOf } from "../utils/catGameState"
import useMedalBoard from "../hooks/useMedalBoard"
import { catGamePath } from "../utils/catGamePaths"
import { CoinIcon, FireIcon } from "../components/GameIcons"
import CatStage from "../components/CatStage"
import Medal from "../components/progress/Medal"
import TabHint from "../components/TabHint"

/** Mã ngôn ngữ trên huy hiệu khóa học (PF_LC). */
const LANG_BADGE = { en: ["EN", "#2f6fde"], zh: ["中", "#e3222f"], ja: ["日", "#c2185b"] }

/**
 * /:lang/game/profile — tab Hồ sơ (prototype: vProfile trong 134-man-ho-so.js): mèo, tên, các khóa học, tổng quan,
 * huy chương cao nhất và lối vào Cài đặt, ví CatXu, Hướng dẫn. Từ `lg` chia 2 cột.
 * Không port: bạn bè, người đang online, giải đấu (cần BE). Hồ sơ tài khoản dùng trang hồ sơ sẵn có của client.
 */
const ProfilePage = () => {
  const { lang } = useParams()
  const g = useCatGameText()
  const t = g.profile
  const state = useCatGameState()
  const num = (n) => n.toLocaleString(g.numberLocale)
  const count = useMedalBoard()
  const medals = count.medals
    .filter((m) => m.tier >= 0)
    .sort((a, b) => b.tier - a.tier)
    .slice(0, 4)
  const stats = [
    [<FireIcon key="i" className="size-7" />, fmt(t.days, { n: state.streak }), t.streak],
    [<Zap key="i" size={26} className="text-[var(--g-gold)]" aria-hidden="true" />, `${num(state.xp)} XP`, t.xp],
    [<CoinIcon key="i" className="size-7" />, num(state.coin), "CatXu"],
    [
      <Award key="i" size={26} className="text-[#d99a00]" aria-hidden="true" />,
      count.loading ? "…" : `${count.got}/${count.total}`,
      t.medals,
    ],
  ]

  return (
    <div className="flex flex-col gap-5">
      <TabHint id="profile" />
      <div className="grid gap-5 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] lg:items-start">
        <section aria-labelledby="profile-name" className="g-card flex flex-col gap-3 p-4 sm:p-5">
          <CatStage lang={lang} />
          <div className="text-center">
            <h1 id="profile-name" className="g-display text-2xl font-extrabold">
              {state.userName || t.you}
            </h1>
            <p className="text-sm text-[var(--g-muted)]">
              {fmt(t.sub, { cat: state.catName, lang: g.langNames[lang], level: levelOf(state, lang) })}
            </p>
          </div>
          <div className="grid gap-2 sm:grid-cols-3 lg:grid-cols-1 xl:grid-cols-3">
            <Link to={catGamePath(lang, "settings")} className="g-btn is-ghost">
              <Settings size={18} aria-hidden="true" />
              {t.settings}
            </Link>
            <Link to={catGamePath(lang, "wallet")} className="g-btn is-ghost">
              <Wallet size={18} aria-hidden="true" />
              {t.wallet}
            </Link>
            <Link to={catGamePath(lang, "guide")} className="g-btn is-ghost">
              <BookOpenCheck size={18} aria-hidden="true" />
              {t.guide}
            </Link>
          </div>
        </section>

        <div className="flex flex-col gap-5">
          <section aria-labelledby="profile-courses">
            <h2 id="profile-courses" className="g-display mb-3 text-lg font-extrabold">
              {t.courses}
            </h2>
            <ul className="grid gap-2 sm:grid-cols-3">
              {GAME_LANGS.map((l) => {
                const [code, color] = LANG_BADGE[l]
                const on = l === lang
                return (
                  <li key={l}>
                    <Link
                      to={catGamePath(l, "profile")}
                      aria-current={on ? "page" : undefined}
                      className={`g-card flex items-center gap-3 p-3 hover:border-[var(--g-red)] ${
                        on ? "border-[var(--g-red)]" : ""
                      }`}
                    >
                      <span
                        className="flex size-10 shrink-0 items-center justify-center rounded-xl font-extrabold text-white"
                        style={{ background: color }}
                        aria-hidden="true"
                      >
                        {code}
                      </span>
                      <span className="min-w-0">
                        <b className="block">{g.langNames[l]}</b>
                        <small className="text-[var(--g-muted)]">
                          {fmt(t.level, { level: levelOf(state, l) })}
                          {on ? ` · ${t.current}` : ""}
                        </small>
                      </span>
                    </Link>
                  </li>
                )
              })}
            </ul>
          </section>

          <section aria-labelledby="profile-overview">
            <h2 id="profile-overview" className="g-display mb-3 text-lg font-extrabold">
              {t.overview}
            </h2>
            <dl className="grid grid-cols-2 gap-3">
              {stats.map(([icon, value, label]) => (
                <div key={label} className="g-card flex items-center gap-3 p-3">
                  <span className="flex size-8 shrink-0 items-center justify-center" aria-hidden="true">
                    {icon}
                  </span>
                  <div className="flex min-w-0 flex-col-reverse">
                    <dt className="text-xs text-[var(--g-muted)]">{label}</dt>
                    <dd className="g-display text-lg font-extrabold leading-tight tabular-nums">{value}</dd>
                  </div>
                </div>
              ))}
            </dl>
          </section>

          <section aria-labelledby="profile-medals" className="g-card p-4">
            <div className="mb-3 flex items-center justify-between gap-2">
              <h2 id="profile-medals" className="g-display text-lg font-extrabold">
                {t.achievements}
              </h2>
              <Link
                to={catGamePath(lang, "progress")}
                className="inline-flex items-center text-sm font-bold text-[var(--g-red)] hover:underline"
              >
                {t.seeAll}
                <ChevronRight size={16} aria-hidden="true" />
              </Link>
            </div>
            {medals.length ? (
              <ul className="grid grid-cols-4 gap-2">
                {medals.map((m) => (
                  <li key={m.id} className="flex flex-col items-center gap-1 text-center">
                    <Medal id={m.id} tier={m.tier} className="w-14" />
                    <small className="text-xs leading-tight">{g.progress.medals.list[m.id].name}</small>
                    <small className="text-[11px] text-[var(--g-muted)]">{g.progress.medals.tiers[m.tier]}</small>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-[var(--g-muted)]">{t.noMedals}</p>
            )}
          </section>

          <Link
            to={catGamePath(lang, "passport")}
            className="g-card flex items-center gap-3 p-4 hover:border-[var(--g-red)]"
          >
            <Stamp size={24} className="shrink-0 text-[var(--g-red)]" aria-hidden="true" />
            <span className="min-w-0 flex-1">
              <b className="block">{t.passport}</b>
              <small className="text-[var(--g-muted)]">{t.passportSub}</small>
            </span>
            <ChevronRight size={18} aria-hidden="true" />
          </Link>
        </div>
      </div>
    </div>
  )
}

export default ProfilePage

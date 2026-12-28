import React from "react"
import { useParams } from "react-router-dom"
import { BookOpen, Gamepad2, MessageCircle, PenLine, Target } from "lucide-react"
import { fmt } from "../i18n"
import useCatGameText from "../hooks/useCatGameText"
import useCatGameState from "../context/useCatGameState"
import { GAME_RULES } from "../constants/catGame"
import { todayKey } from "../utils/catGameState"
import { catGamePath } from "../utils/catGamePaths"
import { isServerMode } from "../utils/catGameServer"
import { CoinIcon } from "../components/GameIcons"
import SectionHeader from "../components/SectionHeader"
import ExchangePacks from "../components/shop/ExchangePacks"
import LoadState from "../components/LoadState"
import ServerErrorCard from "../components/ServerErrorCard"
import CatXuHistory from "../components/wallet/CatXuHistory"
import RewardLimits from "../components/wallet/RewardLimits"
import { useGetCatGameRuntimeConfigQuery, useGetCatXuWalletQuery } from "../api/catGameApi"

const shiftDay = (key, n) => {
  const d = new Date(key)
  d.setDate(d.getDate() + n)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`
}

const WAYS = [
  ["lessons", BookOpen],
  ["games", Gamepad2],
  ["exams", Target],
  ["writing", PenLine],
  ["daily", MessageCircle],
]

/** Số liệu ví khi chơi không lưu: CatXu 7 ngày tính từ XP theo ngày (1 XP = 100 CatXu). */
const localWallet = (state, t) => {
  const today = todayKey()
  return {
    balance: state.coin,
    earned: state.xp * GAME_RULES.coinPerXp,
    rate: GAME_RULES.coinPerXp,
    days: Array.from({ length: 7 }, (_, i) => {
      const key = shiftDay(today, i - 6)
      return {
        key,
        n: (state.xpLog[key] || 0) * GAME_RULES.coinPerXp,
        label: i === 6 ? t.today : t.weekdays[new Date(key).getDay()],
      }
    }),
  }
}

/** Số liệu ví từ GET /v1/games/catxu/wallet; tỉ lệ XP → CatXu từ config/runtime (chưa tải thì chưa hiện). */
const serverWallet = (wallet, config, t) => ({
  balance: wallet.balance,
  earned: wallet.totalEarned,
  rate: config?.economy?.catXuPerXp,
  days: wallet.chart7Days.map((d, i, all) => ({
    key: d.date,
    n: d.earnedCatXu,
    label: i === all.length - 1 ? t.today : t.weekdays[new Date(`${d.date}T00:00:00`).getDay()],
  })),
})

/**
 * /:lang/game/wallet — ví CatXu (prototype: vCoin trong 087-vi-catxu.js). Số dư, CatXu kiếm được 7 ngày qua,
 * đổi CatXu lấy cá và cách kiếm CatXu. Đã đăng nhập thì số liệu và lịch sử giao dịch lấy từ server, kèm mức thưởng
 * và giới hạn mỗi ngày của config/runtime (RewardLimits).
 * Không port: giá trị quy ra tiền, các mốc giảm giá và link đổi trên website. Server đã có (vndValue, milestones,
 * webRedeemUrl) nhưng PO chưa chốt câu 4 (catspeak-game/ke-hoach-noi-api.md, mục 3).
 */
const WalletPage = () => {
  const { lang } = useParams()
  const g = useCatGameText()
  const t = g.wallet
  const state = useCatGameState()
  const server = state.source === "server"
  const walletQuery = useGetCatXuWalletQuery(undefined, { skip: !server })
  const config = useGetCatGameRuntimeConfigQuery(undefined, { skip: !server })
  const num = (n) => n.toLocaleString(g.numberLocale)
  const data = server ? walletQuery.data && serverWallet(walletQuery.data, config.data, t) : localWallet(state, t)
  const header = <SectionHeader title={t.title} backTo={catGamePath(lang, "profile")} backLabel={g.tabs.profile} />

  if (!data) {
    return (
      <div className="flex flex-col gap-5">
        {header}
        {walletQuery.error ? (
          <ServerErrorCard error={walletQuery.error} onRetry={walletQuery.refetch} retrying={walletQuery.isFetching} />
        ) : (
          <LoadState />
        )}
      </div>
    )
  }

  const { days, earned } = data
  const top = Math.max(1, ...days.map((d) => d.n))
  const week = days.reduce((a, d) => a + d.n, 0)

  return (
    <div className="flex flex-col gap-5">
      {header}

      <section aria-labelledby="wallet-balance" className="g-card flex flex-col items-center gap-1 p-6 text-center">
        <CoinIcon className="size-14" />
        <h2 id="wallet-balance" className="text-sm text-[var(--g-muted)]">
          {t.balance}
        </h2>
        <p className="g-display text-4xl font-extrabold tabular-nums">{num(data.balance)}</p>
        <p className="font-bold">CatXu</p>
        <p className="mt-2 max-w-md text-sm text-[var(--g-muted)]">{t.note}</p>
      </section>

      {/* API chưa có route đổi CatXu lấy cá: đổi chỉ đổi state local, nên ẩn ở chế độ API. */}
      {!isServerMode(state) && <ExchangePacks headingId="wallet-packs" />}

      <section aria-labelledby="wallet-week" className="g-card p-4">
        <h2 id="wallet-week" className="g-display font-extrabold">
          {t.week}
        </h2>
        <p className="text-sm text-[var(--g-muted)]">{fmt(t.weekTotal, { n: num(week) })}</p>
        <div className="mt-3 flex h-40 items-end gap-2" aria-hidden="true">
          {days.map((d) => (
            <div key={d.key} className="flex h-full flex-1 flex-col items-center justify-end gap-1">
              {d.n > 0 && <span className="text-[11px] tabular-nums text-[var(--g-muted)]">{num(d.n)}</span>}
              <span
                className="w-full max-w-10 rounded-t bg-[#f5b014]"
                style={{ height: `${Math.max(3, (d.n / top) * 100)}%`, opacity: d.n ? 1 : 0.25 }}
              />
              <span className="text-xs text-[var(--g-muted)]">{d.label}</span>
            </div>
          ))}
        </div>
        <table className="sr-only">
          <caption>{t.week}</caption>
          <tbody>
            {days.map((d) => (
              <tr key={d.key}>
                <th scope="row">{d.label}</th>
                <td>{fmt(t.amount, { n: num(d.n) })}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <dl className="mt-4 grid grid-cols-3 gap-2 text-center">
          {[
            [t.earned, num(earned)],
            [t.todayEarned, `+${num(days[6].n)}`],
            [t.spent, num(Math.max(0, earned - data.balance))],
          ].map(([k, v]) => (
            <div key={k} className="rounded-xl bg-[var(--g-chip)] p-2">
              <dt className="text-xs text-[var(--g-muted)]">{k}</dt>
              <dd className="g-display text-lg font-extrabold tabular-nums">{v}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section aria-labelledby="wallet-ways" className="g-card p-4">
        <h2 id="wallet-ways" className="g-display mb-2 font-extrabold">
          {t.waysTitle}
        </h2>
        <ul className="divide-y divide-[var(--g-line)]">
          {WAYS.map(([k, icon]) => {
            const Icon = icon
            return (
              <li key={k} className="flex items-center gap-3 py-2">
                <Icon size={20} className="shrink-0 text-[var(--g-red)]" aria-hidden="true" />
                <b className="flex-1">{t.ways[k].name}</b>
                <small className="text-[var(--g-muted)]">{t.ways[k].when}</small>
              </li>
            )
          })}
        </ul>
        {data.rate !== undefined && (
          <p className="mt-2 text-sm text-[var(--g-muted)]">{fmt(t.rate, { n: num(data.rate) })}</p>
        )}
      </section>

      {server && config.data && <RewardLimits config={config.data} todayCatXu={days[days.length - 1].n} num={num} />}

      {server && <CatXuHistory num={num} />}
    </div>
  )
}

export default WalletPage

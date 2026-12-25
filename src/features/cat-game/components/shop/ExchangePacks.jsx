import React from "react"
import { fmt } from "../../i18n"
import useCatGameText from "../../hooks/useCatGameText"
import useCatGameState from "../../context/useCatGameState"
import useCatGameDispatch from "../../context/useCatGameDispatch"
import { SHOP_RULES } from "../../constants/shop"
import { packsToday } from "../../utils/catGameState"
import { CoinIcon, FishIcon } from "../GameIcons"

/** Đổi CatXu lấy cá (prototype: vPacks trong 091-bang-gia.js), dùng ở Shop và ví CatXu. Đổi một chiều. */
const ExchangePacks = ({ headingId }) => {
  const g = useCatGameText()
  const t = g.shop.packs
  const state = useCatGameState()
  const dispatch = useCatGameDispatch()
  const counts = packsToday(state)
  const num = (n) => n.toLocaleString(g.numberLocale)
  return (
    <section aria-labelledby={headingId}>
      <h2 id={headingId} className="g-display mb-3 text-lg font-extrabold">
        {t.title}
      </h2>
      <ul className="grid gap-3 sm:grid-cols-3">
        {SHOP_RULES.packs.map((p) => {
          const left = p.limit ? p.limit - (counts[p.id] || 0) : null
          const ok = state.coin >= p.price && (left === null || left > 0)
          return (
            <li key={p.id}>
              <button
                type="button"
                disabled={!ok}
                onClick={() => dispatch({ type: "exchangePack", id: p.id })}
                aria-label={fmt(t.label, { fish: p.fish, price: num(p.price) })}
                className="g-card flex h-full w-full flex-col items-center gap-1 p-4 text-center enabled:cursor-pointer enabled:hover:border-[var(--g-red)] disabled:opacity-60"
              >
                <FishIcon className="size-7" />
                <b className="g-display text-xl">{fmt(t.fish, { n: p.fish })}</b>
                <small className="text-[var(--g-muted)]">{t.names[p.id]}</small>
                <span className="mt-1 flex items-center gap-1 font-bold tabular-nums">
                  <CoinIcon className="size-4" />
                  {num(p.price)}
                </span>
                {left !== null && (
                  <small className="text-xs text-[var(--g-muted)]">
                    {left > 0 ? fmt(t.left, { n: left, max: p.limit }) : t.none}
                  </small>
                )}
              </button>
            </li>
          )
        })}
      </ul>
      <p className="mt-2 text-xs text-[var(--g-muted)]">{fmt(t.note, { n: state.food })}</p>
    </section>
  )
}

export default ExchangePacks

import React from "react"
import { Link, useParams } from "react-router-dom"
import { Shirt, Snowflake, Wallet } from "lucide-react"
import { fmt } from "../i18n"
import useCatGameText from "../hooks/useCatGameText"
import useCatGameState from "../context/useCatGameState"
import useCatGameDispatch from "../context/useCatGameDispatch"
import { GAME_RULES } from "../constants/catGame"
import { SHOP_RULES, TET_EVENT } from "../constants/shop"
import { chestOf, todayKey } from "../utils/catGameState"
import { catGamePath } from "../utils/catGamePaths"
import { CoinIcon, FishIcon, HeartIcon } from "../components/GameIcons"
import SectionHeader from "../components/SectionHeader"
import TabHint from "../components/TabHint"
import ExchangePacks from "../components/shop/ExchangePacks"
import TetPicture from "../components/shop/TetPicture"

/** Số cá ngẫu nhiên trong rương, gồm cả hai đầu. */
const randomInt = (min, max) => min + Math.floor(Math.random() * (max - min + 1))

const dayGap = (from, to) => Math.round((new Date(to) - new Date(from)) / 864e5)

/** Rương vẽ riêng (prototype: chest2): nắp bật lên khi đã nhận. */
const Chest = ({ color, open }) => (
  <svg viewBox="0 0 64 56" className="h-12 w-14 shrink-0" aria-hidden="true">
    <rect x="6" y="20" width="52" height="30" rx="4" fill={color} />
    <path
      d="M6 24a26 14 0 0 1 52 0v4H6Z"
      fill={color}
      transform={open ? "translate(0,-8) rotate(-8 32 24)" : undefined}
    />
    <rect x="6" y="26" width="52" height="5" fill="rgba(0,0,0,.18)" />
    <rect x="4" y="18" width="6" height="34" rx="2" fill="#ffc800" />
    <rect x="54" y="18" width="6" height="34" rx="2" fill="#ffc800" />
    <circle cx="32" cy="34" r="6" fill="#ffc800" />
    <rect x="30.5" y="33" width="3" height="6" rx="1.2" fill="#8a5a00" />
  </svg>
)

/** Một dòng trong Shop: hình, tên, mô tả và nút (hoặc nhãn trạng thái) bên phải. */
const ShopRow = ({ art, title, desc, children }) => (
  <li className="g-card flex flex-wrap items-center gap-3 p-4">
    <span className="flex size-14 shrink-0 items-center justify-center">{art}</span>
    <div className="min-w-0 flex-1">
      <b className="block">{title}</b>
      <p className="text-sm text-[var(--g-muted)]">{desc}</p>
    </div>
    <div className="shrink-0">{children}</div>
  </li>
)

const Status = ({ children }) => <span className="g-tag">{children}</span>

/**
 * /:lang/game/shop — tab Shop (prototype: vStore trong 111-cua-hang.js). Rương theo giờ học, Băng giữ chuỗi, hồi Tim
 * bằng cá, đổi CatXu lấy cá, và tranh ghép Tết trong thời gian sự kiện. Đồ cho mèo bán trong tủ đồ ở tab Mèo.
 * Không port: gói Plus và Tim không giới hạn, rương xem quảng cáo, mã khuyến mãi (cần BE thanh toán và quảng cáo).
 */
const ShopPage = () => {
  const { lang } = useParams()
  const g = useCatGameText()
  const t = g.shop
  const state = useCatGameState()
  const dispatch = useCatGameDispatch()
  const today = todayKey()
  const chest = chestOf(state, today)
  const missing = GAME_RULES.maxLives - state.lives
  const fullCost = Math.min(SHOP_RULES.hearts.full, SHOP_RULES.hearts.one * missing)
  const eventDays = dayGap(today, TET_EVENT.end)
  const { freeze } = SHOP_RULES
  const num = (n) => n.toLocaleString(g.numberLocale)

  const claim = (k) => {
    const { min, max } = SHOP_RULES.chests
    dispatch({ type: "claimChest", k, fish: randomInt(min, max) })
  }

  return (
    <div className="flex flex-col gap-5">
      <SectionHeader
        title={t.title}
        subtitle={t.subtitle}
        actions={
          <>
            <span className="g-tag text-base tabular-nums" aria-label={fmt(t.fishBalance, { n: state.food })}>
              <FishIcon className="size-5" />
              {state.food}
            </span>
            <Link
              to={catGamePath(lang, "wallet")}
              className="g-tag text-base tabular-nums hover:border-[var(--g-red)]"
              aria-label={fmt(t.coinBalance, { n: num(state.coin) })}
            >
              <CoinIcon className="size-5" />
              {num(state.coin)}
            </Link>
          </>
        }
      />
      <TabHint id="shop" />

      {eventDays >= 0 && (
        <section aria-labelledby="shop-event" className="g-card flex flex-col gap-4 p-4 sm:flex-row sm:items-center">
          <TetPicture
            pieces={state.puzzle}
            total={TET_EVENT.pieces}
            label={fmt(t.event.progress, { n: state.puzzle, total: TET_EVENT.pieces })}
          />
          <div className="min-w-0 flex-1">
            <h2 id="shop-event" className="g-display text-lg font-extrabold">
              {t.event.title}
            </h2>
            <p className="text-sm text-[var(--g-muted)]">
              {fmt(t.event.sub, { n: state.puzzle, total: TET_EVENT.pieces, days: eventDays })}
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              {[
                [1, TET_EVENT.piece],
                [5, TET_EVENT.pack5],
              ].map(([n, cost]) => (
                <button
                  key={n}
                  type="button"
                  className="g-btn is-ghost is-small"
                  disabled={state.puzzle >= TET_EVENT.pieces || state.food < cost}
                  onClick={() => dispatch({ type: "buyPieces", n, cost, pieces: TET_EVENT.pieces })}
                >
                  {fmt(t.event.buy, { n })}
                  <FishIcon className="size-4" />
                  {cost}
                </button>
              ))}
            </div>
            {state.puzzle >= TET_EVENT.pieces && <p className="mt-2 font-bold text-[var(--g-ok)]">{t.event.done}</p>}
          </div>
        </section>
      )}

      <section aria-labelledby="shop-chests">
        <h2 id="shop-chests" className="g-display mb-3 text-lg font-extrabold">
          {t.chests.title}
        </h2>
        <ul className="grid gap-3 lg:grid-cols-2">
          {["am", "pm"].map((k) => {
            const c = SHOP_RULES.chests[k]
            return (
              <ShopRow
                key={k}
                art={<Chest color={c.color} open={chest[k] === 2} />}
                title={t.chests[k].name}
                desc={fmt(t.chests.window, { from: c.from, to: c.to })}
              >
                {chest[k] === 2 ? (
                  <Status>{t.chests.claimed}</Status>
                ) : chest[k] === 1 ? (
                  <button type="button" className="g-btn is-gold is-small" onClick={() => claim(k)}>
                    {t.chests.open}
                  </button>
                ) : (
                  <Status>{t.chests.locked}</Status>
                )}
              </ShopRow>
            )
          })}
        </ul>
      </section>

      <section aria-labelledby="shop-streak">
        <h2 id="shop-streak" className="g-display mb-3 text-lg font-extrabold">
          {t.streakTitle}
        </h2>
        <ul className="grid gap-3 lg:grid-cols-2">
          <ShopRow
            art={<Snowflake size={36} className="text-[#38bdf8]" aria-hidden="true" />}
            title={t.freeze.name}
            desc={fmt(t.freeze.desc, { max: freeze.max })}
          >
            {state.freeze >= freeze.max ? (
              <Status>{fmt(t.freeze.full, { n: state.freeze, max: freeze.max })}</Status>
            ) : (
              <button
                type="button"
                className="g-btn is-small"
                disabled={state.food < freeze.price}
                onClick={() => dispatch({ type: "buyFreeze" })}
              >
                {fmt(t.freeze.buy, { n: state.freeze, max: freeze.max })}
                <FishIcon className="size-4" />
                {freeze.price}
              </button>
            )}
          </ShopRow>
        </ul>
      </section>

      <section aria-labelledby="shop-hearts">
        <h2 id="shop-hearts" className="g-display mb-3 text-lg font-extrabold">
          {t.hearts.title}
        </h2>
        <ul className="grid gap-3 lg:grid-cols-2">
          <ShopRow
            art={<HeartIcon className="size-10" />}
            title={fmt(t.hearts.status, { n: state.lives, max: GAME_RULES.maxLives })}
            desc={t.hearts.desc}
          >
            {missing <= 0 ? (
              <Status>{t.hearts.full}</Status>
            ) : (
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  className="g-btn is-ghost is-small"
                  disabled={state.food < SHOP_RULES.hearts.one}
                  onClick={() => dispatch({ type: "refillHearts", full: false })}
                >
                  {t.hearts.one}
                  <FishIcon className="size-4" />
                  {SHOP_RULES.hearts.one}
                </button>
                {missing > 1 && (
                  <button
                    type="button"
                    className="g-btn is-small"
                    disabled={state.food < fullCost}
                    onClick={() => dispatch({ type: "refillHearts", full: true })}
                  >
                    {t.hearts.all}
                    <FishIcon className="size-4" />
                    {fullCost}
                  </button>
                )}
              </div>
            )}
          </ShopRow>
        </ul>
      </section>

      <ExchangePacks headingId="shop-packs" />

      <div className="grid gap-3 sm:grid-cols-2">
        <Link to={catGamePath(lang, "cat")} className="g-btn is-ghost">
          <Shirt size={18} aria-hidden="true" />
          {t.wardrobe}
        </Link>
        <Link to={catGamePath(lang, "wallet")} className="g-btn is-ghost">
          <Wallet size={18} aria-hidden="true" />
          {t.wallet}
        </Link>
      </div>
      <p className="text-center text-xs text-[var(--g-muted)]">{t.note}</p>
    </div>
  )
}

export default ShopPage

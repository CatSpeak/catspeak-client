import React, { useState } from "react"
import { useParams } from "react-router-dom"
import { Check, Fish, Hand, Lock } from "lucide-react"
import { CAT_STAGES, GAME_RULES, LEVELS } from "../constants/catGame"
import { fmt } from "../i18n"
import useCatGameText from "../hooks/useCatGameText"
import useFeedCat from "../hooks/useFeedCat"
import useCatGameState from "../context/useCatGameState"
import useCatGameDispatch from "../context/useCatGameDispatch"
import { catStageOf } from "../utils/catGameState"
import { WARDROBE, WARDROBE_SLOTS, hasMastery, isEquipped, isOwned } from "../utils/wardrobe"
import Cat from "../components/Cat"
import CatStage from "../components/CatStage"
import TabHint from "../components/TabHint"

/** Bảy "thế giới" mở theo giai đoạn mèo (prototype: WORLD trong 012-config.js); thế giới cuối cần Mastery. */
const WORLDS = ["room", "house", "garden", "street", "city", "airport", "world"]

/** Độ no thành tâm trạng (vCat): từ 60 là vui, từ 35 là bình thường, dưới nữa là đói. */
const moodKey = (full) => (full >= 60 ? "happy" : full >= GAME_RULES.feed.hungryBelow ? "normal" : "hungry")

/** Ô xem trước một món: phong cách là mèo có skin đó, phòng là mảng màu phòng, phụ kiện là mèo đeo món đó. */
const ItemPreview = ({ slot, id }) =>
  slot === "room" ? (
    <span className={`room-${id} block h-16 w-full rounded-xl`} />
  ) : (
    <span className="mx-auto block w-16">
      <Cat
        pose="down"
        mouth="smile"
        skin={slot === "skin" ? id : "flat"}
        props={slot === "wear" ? [id] : []}
        animated={false}
      />
    </span>
  )

/** Điều kiện mở của món chưa có (vShop: cond). */
const conditionOf = (item, t) =>
  item.ach
    ? t.locked.ach[item.ach]
    : item.lvl
      ? fmt(t.locked.level, { level: item.lvl })
      : fmt(t.locked.price, { n: item.price })

/**
 * /:lang/game/cat — tab Mèo (prototype: vCat trong 045-man-meo.js; tủ đồ theo vShop, phần đồ đã có).
 * Bố cục plan 1.5.3: từ `lg` chia 2 cột, mèo lớn (phòng, đồ đang mặc), thanh no, nút và các giai đoạn bên trái;
 * tủ đồ và thế giới bên phải. Dưới `lg` mèo ở trên, tủ đồ ở dưới (lưới 4 cột từ `sm`).
 * Món bán bằng cá mua ngay trong tủ đồ; món mở bằng thành tích hoặc cấp thì ghi điều kiện mở.
 */
const CatPage = () => {
  const { lang } = useParams()
  const g = useCatGameText()
  const t = g.catTab
  const state = useCatGameState()
  const dispatch = useCatGameDispatch()
  const { feed, pet, mood, status } = useFeedCat()
  const [slot, setSlot] = useState("wear")
  const stage = CAT_STAGES.indexOf(catStageOf(state, lang))

  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:items-start">
      <div className="flex flex-col gap-4">
        <section aria-labelledby="cat-title" className="g-card flex flex-col gap-3 p-4 sm:p-5">
          <h1 id="cat-title" className="g-display text-2xl font-extrabold">
            {fmt(t.title, { name: state.catName })}
          </h1>
          <CatStage lang={lang} mood={mood} />
          <div className="flex items-end gap-4">
            <div className="min-w-0 flex-1">
              <div className="mb-1 flex justify-between text-[13px] text-[var(--g-muted)]">
                <span>{g.cat.fullness}</span>
                <span className="font-bold tabular-nums">{state.full}%</span>
              </div>
              <div
                className="g-bar is-food"
                role="progressbar"
                aria-label={g.cat.fullness}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={state.full}
              >
                <i style={{ width: `${state.full}%` }} />
              </div>
            </div>
            <div className="shrink-0 text-right">
              <div className="text-[13px] text-[var(--g-muted)]">{t.moodLabel}</div>
              <div className="font-bold">{t.moods[moodKey(state.full)]}</div>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <button type="button" className="g-btn is-gold is-small" onClick={feed}>
              <Fish size={16} aria-hidden="true" />
              {fmt(t.feed, { n: GAME_RULES.feed.cost })}
            </button>
            <button type="button" className="g-btn is-ghost is-small" onClick={pet}>
              <Hand size={16} aria-hidden="true" />
              {t.pet}
            </button>
          </div>
          <p role="status" className="min-h-5 text-sm text-[var(--g-muted)]">
            {status}
          </p>
        </section>
        <TabHint id="cat" />

        <section aria-labelledby="cat-growth" className="g-card p-4">
          <h2 id="cat-growth" className="g-display mb-3 font-extrabold">
            {t.growth}
          </h2>
          <ol className="flex items-end gap-1">
            {CAT_STAGES.map((key, i) => (
              <li key={key} className="flex-1 text-center" aria-current={i === stage ? "step" : undefined}>
                <span
                  className={`mx-auto block ${i <= stage ? "" : "opacity-40"}`}
                  style={{ width: `${50 + i * 10}%` }}
                >
                  <Cat
                    pose="down"
                    mouth="smile"
                    skin={i <= stage ? state.skin : "line"}
                    props={i === CAT_STAGES.length - 1 ? ["crown"] : []}
                    animated={false}
                  />
                </span>
                <span className="mt-1 block text-[11.5px] leading-tight">
                  <span className="block font-bold">{LEVELS[i]}</span>
                  <span className="text-[var(--g-muted)]">{g.stages[key]}</span>
                </span>
              </li>
            ))}
          </ol>
        </section>
      </div>

      <div className="flex flex-col gap-4">
        <section aria-labelledby="cat-wardrobe" className="g-card p-4">
          <h2 id="cat-wardrobe" className="g-display mb-3 font-extrabold">
            {t.wardrobe}
          </h2>
          <div role="tablist" aria-label={t.wardrobe} className="grid grid-cols-3 gap-2">
            {WARDROBE_SLOTS.map((s) => (
              <button
                key={s}
                type="button"
                role="tab"
                aria-selected={s === slot}
                onClick={() => setSlot(s)}
                className={`min-h-10 rounded-xl border-2 text-sm font-bold cursor-pointer ${
                  s === slot ? "border-[var(--g-red)] bg-[var(--g-chip)]" : "border-[var(--g-line)]"
                }`}
              >
                {t.slots[s]}
              </button>
            ))}
          </div>
          <ul
            role="tabpanel"
            aria-label={t.slots[slot]}
            className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-3"
          >
            {WARDROBE[slot].map((item) => {
              const owned = isOwned(state, slot, item)
              const on = isEquipped(state, slot, item.id)
              const name = t.items[slot][item.id]
              // Món bán bằng cá (chưa có, không cần thành tích hay cấp): bấm để mua, đủ cá mới bấm được.
              const forSale = !owned && item.price && !item.ach && !item.lvl
              const canBuy = forSale && state.food >= item.price
              return (
                <li key={item.id}>
                  <button
                    type="button"
                    disabled={!owned && !canBuy}
                    aria-pressed={owned ? on : undefined}
                    aria-label={forSale ? fmt(t.buyLabel, { name, n: item.price }) : undefined}
                    onClick={() =>
                      dispatch(
                        owned
                          ? { type: "equip", slot, id: item.id }
                          : { type: "buyItem", slot, id: item.id, price: item.price },
                      )
                    }
                    className={`flex h-full w-full flex-col items-center gap-1 rounded-xl border-2 p-2 text-center ${
                      on ? "border-[var(--g-red)] bg-[var(--g-chip)]" : "border-[var(--g-line)]"
                    } ${owned || canBuy ? "cursor-pointer hover:border-[var(--g-red)]" : "opacity-60"}`}
                  >
                    <ItemPreview slot={slot} id={item.id} />
                    <span className="text-sm font-bold">{name}</span>
                    <span className="flex items-center gap-1 text-xs text-[var(--g-muted)]">
                      {on ? (
                        <Check size={12} aria-hidden="true" />
                      ) : forSale ? (
                        <Fish size={12} aria-hidden="true" />
                      ) : (
                        !owned && <Lock size={12} aria-hidden="true" />
                      )}
                      {on
                        ? t.equipped
                        : owned
                          ? t.owned
                          : forSale
                            ? fmt(t.buy, { n: item.price })
                            : conditionOf(item, t)}
                    </span>
                  </button>
                </li>
              )
            })}
          </ul>
          <p className="mt-3 text-xs text-[var(--g-muted)]">{t.shopNote}</p>
        </section>

        <section aria-labelledby="cat-worlds" className="g-card p-4">
          <h2 id="cat-worlds" className="g-display mb-3 font-extrabold">
            {t.worlds}
          </h2>
          <ul className="grid grid-cols-3 gap-2 sm:grid-cols-4 lg:grid-cols-3">
            {WORLDS.map((w, i) => {
              const open = i < WORLDS.length - 1 ? i <= stage : hasMastery(state)
              return (
                <li
                  key={w}
                  className={`rounded-xl border-2 border-[var(--g-line)] p-2 text-center ${open ? "" : "opacity-50"}`}
                >
                  <span className="block text-sm font-bold">{t.worldNames[w]}</span>
                  <span className="text-xs text-[var(--g-muted)]">{i < LEVELS.length ? LEVELS[i] : t.mastery}</span>
                </li>
              )
            })}
          </ul>
        </section>
      </div>
    </div>
  )
}

export default CatPage

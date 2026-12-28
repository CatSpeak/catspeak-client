import React, { useState } from "react"
import { Snowflake, X } from "lucide-react"
import Modal from "@/shared/components/ui/Modal"
import { fmt } from "../../i18n"
import useCatGameText from "../../hooks/useCatGameText"
import useCatGameState from "../../context/useCatGameState"
import useCatGameDispatch from "../../context/useCatGameDispatch"
import { TET_EVENT } from "../../constants/shop"
import { dailyOf, todayKey } from "../../utils/catGameState"
import { isServerMode } from "../../utils/catGameServer"
import { FishIcon } from "../GameIcons"
import { Blossom, Goat, Lantern } from "../shop/TetPicture"

const dayGap = (from, to) => Math.round((new Date(to) - new Date(from)) / 864e5)
const pick = (list) => list[Math.floor(Math.random() * list.length)]

/** Lời chúc bằng ngôn ngữ đang học (TET_WL). */
const GREETING = {
  en: "Happy New Year! Wishing you health and happiness.",
  zh: "新年快乐，万事如意！",
  ja: "あけまして おめでとう ございます！",
}

/** Đèn lồng và hoa mai, hoa đào rơi trong banner (tetMount), chỉ để trang trí. */
const Decor = () => (
  <div className="tet-decor" aria-hidden="true">
    <svg viewBox="0 0 120 40" className="tet-lanterns">
      <Lantern x={6} y={0} color="#e3222f" s={0.9} />
      <Lantern x={48} y={-4} color="#c8102e" s={0.8} />
      <Lantern x={90} y={0} color="#e3222f" s={0.9} />
    </svg>
    {Array.from({ length: 8 }, (_, i) => (
      <svg
        key={i}
        viewBox="-8 -8 16 16"
        className="tet-petal"
        style={{ left: `${(i * 13 + 6) % 100}%`, "--d": `${7 + (i % 4)}s`, "--dl": `-${(i * 1.3).toFixed(1)}s` }}
      >
        {i % 3 === 2 ? (
          <Blossom x={0} y={0} r={0.9} petal="#ffb3c7" core="#e0577f" />
        ) : (
          <Blossom x={0} y={0} r={0.9} petal="#ffcf33" core="#e08a00" />
        )}
      </svg>
    ))}
  </div>
)

/** Thông báo khi Băng giữ chuỗi vừa giữ streak lúc sang ngày (U.frzUsed của prototype). */
export const FreezeNote = () => {
  const t = useCatGameText().home.freezeUsed
  const state = useCatGameState()
  const dispatch = useCatGameDispatch()
  if (!state.freezeUsed || state.freezeUsed.date !== todayKey()) return null
  return (
    <aside role="status" className="g-card flex items-center gap-3 border-[#38bdf8] p-4">
      <Snowflake size={26} className="shrink-0 text-[#38bdf8]" aria-hidden="true" />
      <p className="min-w-0 flex-1 text-sm">{fmt(t.text, { n: state.freezeUsed.n, streak: state.streak })}</p>
      <button type="button" className="g-btn is-ghost is-small" onClick={() => dispatch({ type: "dismissFreezeNote" })}>
        {t.ok}
      </button>
    </aside>
  )
}

/**
 * Banner Tết Đinh Mùi (prototype: tetBanner, tetAct, tetLixiShow trong 120-tet.js): đếm ngày tới Tết, bao lì xì mỗi
 * ngày sau khi đã học, và nút tắt hiệu ứng. Chỉ hiện khi sự kiện đang chạy và khi bật hiệu ứng trong Cài đặt.
 */
const FestiveBanner = ({ lang }) => {
  const g = useCatGameText()
  const t = g.home.tet
  const state = useCatGameState()
  const dispatch = useCatGameDispatch()
  const [gift, setGift] = useState(null)
  const today = todayKey()
  // Đã nối server thì sự kiện do server bật (bootstrap.seasonalEvent, mã bắt đầu bằng "tet"); không lưu thì theo lịch.
  const running = state.source === "server" ? state.event?.code.startsWith("tet") : today <= TET_EVENT.end
  if (!state.festive || !running) return null
  const d = dayGap(today, TET_EVENT.day)
  const when =
    d > 1
      ? fmt(t.daysLeft, { n: d })
      : d === 1
        ? t.tomorrow
        : d === 0
          ? t.today
          : d > -7
            ? fmt(t.day, { n: 1 - d })
            : ""
  const got = state.lixi === today
  // Bao lì xì chỉ cộng cá vào state local (API chưa có route nhận lì xì): ẩn ở chế độ API.
  const lixi = !isServerMode(state)
  const ready = dailyOf(state).xp > 0

  const open = () => {
    const fish = pick(TET_EVENT.lixi)
    dispatch({ type: "claimLixi", fish })
    setGift({ fish, wish: pick(t.wishes) })
  }

  return (
    <section aria-labelledby="tet-title" className="tet-banner relative overflow-hidden rounded-2xl p-4 text-white">
      <Decor />
      <div className="relative flex items-center gap-3">
        <Goat className="size-12 shrink-0" />
        <div className="min-w-0 flex-1">
          <h2 id="tet-title" className="g-display font-extrabold">
            {t.title}
          </h2>
          <p className="text-xs opacity-90">{t.greetings}</p>
          <p className="mt-1 text-sm">
            {when} {lixi && (got ? t.got : ready ? t.ready : t.learnFirst)}
          </p>
        </div>
        {lixi && !got && (
          <button type="button" className="g-btn is-gold is-small shrink-0" disabled={!ready} onClick={open}>
            {t.open}
          </button>
        )}
        <button
          type="button"
          onClick={() => dispatch({ type: "setPref", key: "festive", value: false })}
          aria-label={t.hide}
          title={t.hide}
          className="flex size-9 shrink-0 items-center justify-center rounded-full hover:bg-white/20"
        >
          <X size={18} aria-hidden="true" />
        </button>
      </div>

      {gift && (
        <Modal
          open
          onClose={() => setGift(null)}
          title={t.giftTitle}
          className="cs-game max-w-sm rounded-2xl bg-[var(--g-card)] text-[var(--g-ink)]"
          bodyClassName="px-5 pb-5"
          fullScreenOnMobile={false}
        >
          <div className="flex flex-col items-center gap-2 text-center">
            <span className="tet-envelope" aria-hidden="true">
              福
            </span>
            <p className="g-display flex items-center gap-1 text-3xl font-extrabold">
              +{gift.fish}
              <FishIcon className="size-8" />
            </p>
            <b>{gift.wish[0]}</b>
            <p className="text-sm text-[var(--g-muted)]">{gift.wish[1]}</p>
            <p className="font-semibold" lang={lang}>
              {GREETING[lang]}
            </p>
            <button type="button" className="g-btn mt-2 w-full" onClick={() => setGift(null)} data-autofocus>
              {t.thanks}
            </button>
          </div>
        </Modal>
      )}
    </section>
  )
}

export default FestiveBanner

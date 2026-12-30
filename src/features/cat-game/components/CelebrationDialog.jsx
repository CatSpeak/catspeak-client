import React from "react"
import { useMatch, useParams } from "react-router-dom"
import { Check, Flame, Gift } from "lucide-react"
import Modal from "@/shared/components/ui/Modal"
import { useLanguage } from "@/shared/context/LanguageContext"
import { GAME_RULES } from "../constants/catGame"
import { fmt } from "../i18n"
import useCatGameText from "../hooks/useCatGameText"
import useCatGameState from "../context/useCatGameState"
import useCatGameDispatch from "../context/useCatGameDispatch"
import { perfectWeekReady, todayKey, weekOf } from "../utils/catGameState"
import { MEDALS, compactNumber } from "../utils/medals"
import Cat from "./Cat"
import Medal from "./progress/Medal"

/** Chuỗi ngày, 7 ngày của tuần này và rương "Tuần hoàn hảo" (vCel, phần "streak"). */
const StreakBody = ({ item, t }) => {
  const state = useCatGameState()
  const today = todayKey()
  const week = weekOf(today)
  const chest = perfectWeekReady(state, today)
  const claimed = Boolean(state.perfectWeeks[week[0]])
  return (
    <>
      <Flame size={72} className="g-pop-in text-[var(--g-red)]" fill="currentColor" aria-hidden="true" />
      <p className="g-display text-5xl font-extrabold leading-none text-[var(--g-red)] tabular-nums">{item.n}</p>
      <p className="font-bold text-[var(--g-red)]">{t.days}</p>
      <ol className="mt-2 grid w-full grid-cols-8 gap-1.5" aria-label={t.weekLabel}>
        {week.map((d, i) => {
          const done = state.days.includes(d)
          return (
            <li key={d} className="flex flex-col items-center gap-1">
              <span className="text-xs text-[var(--g-muted)]">{t.weekdays[i]}</span>
              <span
                className={`flex size-8 items-center justify-center rounded-full ${
                  done ? "bg-[var(--g-red)] text-white" : "bg-[var(--g-chip)]"
                } ${d === today ? "ring-2 ring-[var(--g-gold)]" : ""}`}
                aria-label={done ? fmt(t.dayDone, { day: t.weekdays[i] }) : t.weekdays[i]}
              >
                {done && <Check size={16} strokeWidth={3} aria-hidden="true" />}
              </span>
            </li>
          )
        })}
        <li className="flex flex-col items-center gap-1">
          <span className="text-xs text-[var(--g-muted)]">{t.chest}</span>
          <span
            className={`flex size-8 items-center justify-center rounded-full ${
              chest || claimed ? "bg-[var(--g-gold)] text-[#3a2300]" : "bg-[var(--g-chip)] text-[var(--g-muted)]"
            }`}
          >
            <Gift size={16} aria-hidden="true" />
          </span>
        </li>
      </ol>
      <p className="text-sm text-[var(--g-muted)]">{claimed ? t.claimed : chest ? t.ready : t.keepGoing}</p>
    </>
  )
}

/** Mốc số từ đã nói (vCel, phần "spoken"). */
const SpokenBody = ({ item, t, langName, n }) => {
  const state = useCatGameState()
  return (
    <>
      <Cat pose="mic" eyes="happy" mouth="smile" skin={state.skin} props={["mic", ...state.wear]} className="w-36" />
      <p className="g-display text-5xl font-extrabold leading-none text-[var(--g-acc)] tabular-nums">{n(item.n)}</p>
      <p className="font-bold">{fmt(t.spoken.caption, { lang: langName })}</p>
      <p className="text-sm text-[var(--g-muted)]">{t.spoken.body}</p>
    </>
  )
}

/** Huy chương vừa lên bậc (mdModal, phần "Huy chương mới"). */
const MedalBody = ({ item, medals, n }) => {
  const medal = MEDALS.find((m) => m.id === item.id)
  const info = medals.list[item.id]
  return (
    <>
      <Medal id={item.id} tier={item.tier} className="g-pop-in w-36" />
      <p className="text-xs font-extrabold uppercase tracking-wider text-[var(--g-red)]">{medals.newTitle}</p>
      <p className="g-display text-xl font-extrabold">
        {info.name} · {medals.tiers[item.tier]}
      </p>
      <p className="text-sm text-[var(--g-muted)]">
        {fmt(medals.reached, { desc: info.desc, n: n(medal.steps[item.tier]), unit: info.unit })}
      </p>
    </>
  )
}

/**
 * Hàng đợi màn ăn mừng (prototype: celGo, celNext, vCel trong 104-man-an-mung-chuoi-ngay.js và mdModal):
 * chuỗi ngày ở lần học đầu tiên trong ngày, mốc số từ đã nói, huy chương mới. Hiện lần lượt từng màn
 * sau khi rời màn làm bài (không che màn kết quả) và sau hộp thoại lên cấp.
 * Không port: Cat Score và "Streak bạn bè cần giúp" (dữ liệu bạn bè là dữ liệu mẫu).
 */
const CelebrationDialog = () => {
  const { lang } = useParams()
  const onPlay = useMatch("/:lang/game/play/*")
  const g = useCatGameText()
  const t = g.streak
  const { language } = useLanguage()
  const state = useCatGameState()
  const dispatch = useCatGameDispatch()
  const item = state.celebrate[0]
  if (!item || onPlay || state.levelUp?.lang === lang) return null

  const n = (x) => compactNumber(x, language)
  const next = () => dispatch({ type: "celebrateNext" })
  const chest = item.k === "streak" && perfectWeekReady(state)
  const open = () => {
    dispatch({ type: "claimWeek" })
    next()
  }
  const title = { streak: t.title, spoken: t.spoken.title, medal: g.progress.medals.newTitle }[item.k]

  return (
    <Modal
      open
      onClose={next}
      title={title}
      className="cs-game max-w-md rounded-2xl bg-[var(--g-card)] text-[var(--g-ink)]"
      bodyClassName="px-6"
      fullScreenOnMobile={false}
      footer={
        chest ? (
          <button type="button" onClick={open} className="g-btn is-gold w-full" data-autofocus>
            <Gift size={18} aria-hidden="true" />
            {fmt(t.openChest, { n: GAME_RULES.food.perfectWeek })}
          </button>
        ) : (
          <button type="button" onClick={next} className="g-btn w-full" data-autofocus>
            {state.celebrate.length > 1 ? t.next : t.ok}
          </button>
        )
      }
    >
      <div key={`${item.k}-${item.id || item.n}`} className="flex flex-col items-center gap-3 text-center">
        {item.k === "streak" && <StreakBody item={item} t={t} />}
        {item.k === "spoken" && <SpokenBody item={item} t={t} langName={g.langNames[item.lang]} n={n} />}
        {item.k === "medal" && <MedalBody item={item} medals={g.progress.medals} n={n} />}
      </div>
    </Modal>
  )
}

export default CelebrationDialog

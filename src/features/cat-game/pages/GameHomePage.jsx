import React from "react"
import { Link, useParams } from "react-router-dom"
import { Fish, Play, RotateCcw } from "lucide-react"
import { GAME_RULES } from "../constants/catGame"
import { fmt } from "../i18n"
import useCatGameText from "../hooks/useCatGameText"
import useCatGameState from "../context/useCatGameState"
import useFeedCat from "../hooks/useFeedCat"
import { learnPath, playPath, practicePath } from "../utils/catGamePaths"
import { nextTarget } from "../utils/pathLocks"
import { todayKey } from "../utils/catGameState"
import { activeReview, isDue } from "../utils/reviewBank"
import useServerReviewBank from "../hooks/useServerReviewBank"
import CatMeters from "../components/CatMeters"
import CatStage from "../components/CatStage"
import { DailyGoal, MissionList } from "../components/home/DailyMissions"
import TodayTips from "../components/home/TodayTips"
import FestiveBanner, { FreezeNote } from "../components/home/FestiveBanner"
import TabHint from "../components/TabHint"

/**
 * Home của game (prototype: vHome0 trong 041-man-home.js, feed() trong 055-cho-meo-an.js,
 * vHomeTip trong 127-goi-y-hom-nay.js). Bố cục theo plan 1.5.3:
 * - Thẻ hero: mèo và hai thanh bên trái, cột nút bên phải (từ `md`); dưới `md` xếp dọc, nút rộng hết khung.
 * - Mục tiêu ngày và nhiệm vụ: ở rail từ `xl`; dưới `xl` nằm dưới thẻ hero, 2 cột từ `lg`.
 * - Gợi ý hôm nay: lưới 2 cột từ `md`.
 */
const GameHomePage = () => {
  const { lang } = useParams()
  const g = useCatGameText()
  const h = g.home
  const state = useCatGameState()
  const { feed, mood, status } = useFeedCat()

  const target = nextTarget(state, lang)
  const continueHref = target
    ? target.lesson === "test"
      ? playPath(lang, "path", target.level, target.unit, "test")
      : learnPath(lang, "path", target.level, target.unit, target.lesson)
    : learnPath(lang, "path")
  const continueMeta =
    target &&
    fmt(h.continueMeta, {
      level: target.level,
      unit: target.unit + 1,
      lesson: target.lesson === "test" ? h.testLabel : fmt(h.lessonLabel, { n: target.lesson + 1 }),
    })

  const { cost } = GAME_RULES.feed
  const today = todayKey()
  const serverReview = useServerReviewBank(lang)
  const due = serverReview.server
    ? serverReview.total || 0
    : activeReview(state.review[lang]).filter((it) => isDue(it, today)).length

  return (
    <div className="flex flex-col gap-5">
      <FestiveBanner lang={lang} />
      <FreezeNote />
      <TabHint id="home" />
      <section
        aria-labelledby="game-home-title"
        className="g-card grid gap-5 p-4 sm:p-5 md:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] md:items-center"
      >
        <div className="flex flex-col gap-3">
          <CatStage lang={lang} mood={mood} />
          <CatMeters lang={lang} />
        </div>
        <div className="flex flex-col gap-4">
          <div>
            <p className="text-sm font-bold text-[var(--g-acc)]">{fmt(h.learning, { lang: g.langNames[lang] })}</p>
            <h1 id="game-home-title" className="g-display mt-1 text-2xl font-extrabold leading-tight sm:text-3xl">
              {fmt(h.greeting, { name: state.catName })}
            </h1>
          </div>
          <Link to={continueHref} className="g-btn w-full flex-col !gap-0 py-2">
            <span className="flex items-center gap-2">
              <Play size={18} aria-hidden="true" />
              {target ? h.continue : h.openPath}
            </span>
            {continueMeta && <span className="text-sm font-semibold opacity-90">{continueMeta}</span>}
          </Link>
          <div className="grid grid-cols-2 gap-3">
            <Link to={practicePath(lang, "review")} className="g-btn is-ghost is-small">
              <RotateCcw size={16} aria-hidden="true" />
              <span>
                {h.review}
                <span className="block text-xs font-semibold text-[var(--g-muted)]">
                  {due ? fmt(h.reviewDue, { n: due }) : h.reviewNone}
                </span>
              </span>
            </Link>
            <button type="button" className="g-btn is-ghost is-small" onClick={feed}>
              <Fish size={16} aria-hidden="true" />
              <span>
                {h.feed}
                <span className="block text-xs font-semibold text-[var(--g-muted)]">
                  {fmt(h.feedCost, { n: cost })}
                </span>
              </span>
            </button>
          </div>
          <p role="status" className="min-h-5 text-sm text-[var(--g-muted)]">
            {status}
          </p>
        </div>
      </section>

      <div className="grid gap-4 lg:grid-cols-2 xl:hidden">
        <DailyGoal className="lg:self-start" />
        <MissionList />
      </div>

      <TodayTips lang={lang} />
    </div>
  )
}

export default GameHomePage

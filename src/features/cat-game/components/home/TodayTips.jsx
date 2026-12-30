import React from "react"
import { Link } from "react-router-dom"
import { DAILY_PHRASES, dayIndex } from "../../constants/dailyPhrases"
import { fmt } from "../../i18n"
import useCatGameText from "../../hooks/useCatGameText"
import { learnPath } from "../../utils/catGamePaths"
import { todayKey } from "../../utils/catGameState"
import { playPath } from "../../utils/catGamePaths"
import { weakestSkill } from "../../utils/reviewBank"
import useCatGameState from "../../context/useCatGameState"
import useServerReviewBank from "../../hooks/useServerReviewBank"
import useLearnModes from "../../hooks/useLearnModes"
import { Target } from "lucide-react"
import SpeakButton from "../SpeakButton"
import LearnModeCard from "../learn/LearnModeCard"
import { isServerMode } from "../../utils/catGameServer"

/**
 * "Gợi ý hôm nay" (prototype: vHomeTip trong 127-goi-y-hom-nay.js): câu của ngày có nút nghe,
 * và 2 mục học đổi theo ngày. Chỉ gợi ý mục đã có màn hình; Lộ trình đã có nút "Học tiếp" nên không lặp.
 * Có câu trong Review Bank thì thêm "Ôn điểm yếu" theo kỹ năng sai nhiều nhất. Nhiệm vụ thực tế chờ màn nhiệm vụ.
 */
const TodayTips = ({ lang }) => {
  const g = useCatGameText()
  const h = g.home
  const today = todayKey()
  const phrases = DAILY_PHRASES[lang]
  const k = dayIndex(today, phrases.length)
  const [text, reading] = phrases[k]
  const state = useCatGameState()
  const modes = useLearnModes(lang).modes.filter((m) => m.key !== "path")
  // Hai mục học gợi ý mỗi ngày; chế độ API chưa tải xong danh sách thì chưa gợi ý.
  const first = dayIndex(today, Math.max(modes.length, 1))
  const picks = modes.length > 2 ? [modes[first], modes[(first + 1) % modes.length]] : modes
  const serverReview = useServerReviewBank(lang)
  // Lộ trình học ở server: kỹ năng có nhiều mục ôn nhất trong Review Bank của server.
  const serverWeak = [...(serverReview.query.data?.bySkill || [])].sort((x, y) => y.count - x.count)[0]?.skill
  const weak = serverReview.server ? serverWeak || null : weakestSkill(state.review[lang])
  const c = g.learn.curriculum

  return (
    <section aria-labelledby="game-tips">
      <h2 id="game-tips" className="g-display mb-3 text-lg font-extrabold">
        {fmt(h.tipsTitle, { lang: g.langNames[lang] })}
      </h2>
      <div className="grid gap-4 md:grid-cols-2">
        {!isServerMode(state) && (
          <div className="g-card flex items-start gap-3 p-4 md:col-span-2">
            <div className="min-w-0 flex-1">
              <p className="text-xs font-bold uppercase tracking-wide text-[var(--g-acc)]">{h.phraseLabel}</p>
              <p className="mt-1 text-xl font-bold" lang={lang}>
                {text}
              </p>
              {reading && <p className="text-sm text-[var(--g-muted)]">{reading}</p>}
              <p className="mt-1 text-sm">{h.phrases[lang][k]}</p>
            </div>
            <SpeakButton text={text} lang={lang} label={h.phraseLabel} />
          </div>
        )}
        {weak && (
          <Link
            to={`${playPath(lang, "practice", "area")}?skill=${encodeURIComponent(weak)}`}
            className="g-card flex items-center gap-3 p-4 hover:border-[var(--g-red)] md:col-span-2"
          >
            <span className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-[var(--g-red)] text-white">
              <Target size={22} aria-hidden="true" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block font-bold">
                {fmt(h.weakTip, { skill: c.skills[weak] || c.focus[weak] || weak })}
              </span>
              <span className="block text-sm text-[var(--g-muted)]">{h.weakTipSub}</span>
            </span>
          </Link>
        )}
        {picks.map((mode) => (
          <LearnModeCard
            key={mode.key}
            mode={mode}
            to={learnPath(lang, mode.key)}
            name={g.learn.modes[mode.key].name}
            desc={g.learn.modes[mode.key].desc}
          />
        ))}
      </div>
    </section>
  )
}

export default TodayTips

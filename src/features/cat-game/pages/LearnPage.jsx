import { useParams, useSearchParams } from "react-router-dom"
import { isLevel } from "../constants/learnModes"
import { booksFor } from "../constants/books"
import { useLangData } from "../data"
import { fmt } from "../i18n"
import useLearnText from "../hooks/useLearnText"
import useLearnModes from "../hooks/useLearnModes"
import useCatGameState from "../context/useCatGameState"
import { levelOf } from "../utils/catGameState"
import { learnPath } from "../utils/catGamePaths"
import LevelChips from "../components/learn/LevelChips"
import LearnModeCard from "../components/learn/LearnModeCard"
import TabHint from "../components/TabHint"
import ServerErrorCard from "../components/ServerErrorCard"

/** Số đếm thật từ dữ liệu tĩnh của ngôn ngữ, hiện ở chân mỗi thẻ. */
const modeStat = (key, data, g, lang) => {
  switch (key) {
    case "path":
      return fmt(g.stats.units, { count: Object.values(data.curriculum).reduce((s, units) => s + units.length, 0) })
    case "books":
      return booksFor(lang).length ? fmt(g.stats.books, { count: booksFor(lang).length }) : g.stats.serverBooks
    case "topics":
      return fmt(g.stats.topics, { count: Object.keys(data.topics).length })
    case "ai":
      return fmt(g.stats.scenarios, { count: data.scenarios.length })
    case "writing":
      return fmt(g.stats.characters, { count: data.writingSets.reduce((s, set) => s + set.chars.length, 0) })
    case "exam":
      return fmt(g.stats.exams, { count: data.exams.length })
    default:
      return ""
  }
}

/**
 * Menu tab Học (prototype: vLearn trong 060-menu-hoc.js): chip cấp độ và các mục học.
 * Cấp đang chọn nằm trên URL (?level=) và chỉ áp cho Lộ trình học, giống prototype.
 * Bố cục: thẻ xếp lưới 1 → 2 → 3 cột; từ `xl` có cột phải nên về 2 cột.
 */
const LearnPage = () => {
  const { lang } = useParams()
  const [params] = useSearchParams()
  const g = useLearnText()
  const data = useLangData(lang)
  const state = useCatGameState()
  const current = levelOf(state, lang)
  const { modes, query: modesQuery } = useLearnModes(lang)
  const level = isLevel(params.get("level")) ? params.get("level") : current

  return (
    <div className="flex flex-col gap-5">
      <div>
        <h1 className="g-display text-2xl font-extrabold sm:text-3xl">{fmt(g.title, { lang: g.langNames[lang] })}</h1>
        <p className="mt-1 max-w-2xl text-sm text-[var(--g-muted)]">{g.subtitle}</p>
      </div>
      <TabHint id="learn" />
      <LevelChips
        value={level}
        current={current}
        label={g.menu.levelLabel}
        getHref={(lv) => `${learnPath(lang)}?level=${lv}`}
      />
      <ul aria-label={g.menu.modesLabel} className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-2">
        {modes.map((mode) => (
          <li key={mode.key}>
            <LearnModeCard
              mode={mode}
              to={mode.key === "path" ? learnPath(lang, "path", level) : learnPath(lang, mode.key)}
              name={g.modes[mode.key].name}
              desc={g.modes[mode.key].desc}
              stat={modeStat(mode.key, data, g, lang)}
            />
          </li>
        ))}
      </ul>
      {modesQuery.error && (
        <ServerErrorCard error={modesQuery.error} onRetry={modesQuery.refetch} retrying={modesQuery.isFetching} />
      )}
    </div>
  )
}

export default LearnPage

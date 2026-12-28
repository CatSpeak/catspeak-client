import { useParams, useSearchParams } from "react-router-dom"
import { isLevel, modesFor } from "../constants/learnModes"
import { booksFor } from "../constants/books"
import { useLangData } from "../data"
import { fmt } from "../i18n"
import useLearnText from "../hooks/useLearnText"
import useLearnModes from "../hooks/useLearnModes"
import useServerModeCounts from "../hooks/useServerModeCounts"
import useCatGameState from "../context/useCatGameState"
import { levelOf } from "../utils/catGameState"
import { isServerMode } from "../utils/catGameServer"
import { learnPath } from "../utils/catGamePaths"
import LevelChips from "../components/learn/LevelChips"
import LearnModeCard, { LearnModeCardSkeleton } from "../components/learn/LearnModeCard"
import TabHint from "../components/TabHint"
import ServerErrorCard from "../components/ServerErrorCard"

/** Chế độ API: số đếm từ server (useServerModeCounts); mục chưa có số thì không hiện. */
const SERVER_STAT = Object.freeze({ books: "books", topics: "topics", ai: "scenarios", exam: "exams" })
const serverStat = (key, counts, g, level) => {
  const count = counts[key]
  if (count === undefined) return ""
  if (key === "path") return fmt(g.stats.levelUnits, { count, level })
  return fmt(g.stats[SERVER_STAT[key]], { count })
}

/** Chế độ local: số đếm thật từ dữ liệu tĩnh của ngôn ngữ, hiện ở chân mỗi thẻ. */
const modeStat = (key, data, g, lang) => {
  switch (key) {
    case "path":
      return fmt(g.stats.units, { count: Object.values(data.curriculum).reduce((s, units) => s + units.length, 0) })
    case "books":
      return fmt(g.stats.books, { count: booksFor(lang).length })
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
  const { modes, query: modesQuery, pending } = useLearnModes(lang)
  const level = isLevel(params.get("level")) ? params.get("level") : current
  const server = isServerMode(state)
  const { counts, loading } = useServerModeCounts(lang, level, new Set(modes.map((m) => m.key)), server)
  // Chế độ API: chờ đủ danh sách mục học và số đếm rồi hiện cùng lúc, không hiện thẻ Lộ trình trước rồi chèn dần.
  const waiting = server && (pending || loading)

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
      <ul
        aria-label={g.menu.modesLabel}
        aria-busy={waiting}
        className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-2"
      >
        {waiting && (
          <li className="sr-only" role="status">
            {g.loading}
          </li>
        )}
        {waiting && modesFor(lang).map((mode) => <LearnModeCardSkeleton key={mode.key} />)}
        {!waiting &&
          modes.map((mode) => (
            <li key={mode.key}>
              <LearnModeCard
                mode={mode}
                to={mode.key === "path" ? learnPath(lang, "path", level) : learnPath(lang, mode.key)}
                name={g.modes[mode.key].name}
                desc={g.modes[mode.key].desc}
                stat={server ? serverStat(mode.key, counts, g, level) : modeStat(mode.key, data, g, lang)}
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

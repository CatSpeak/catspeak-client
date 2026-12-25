import React from "react"
import { Link, useParams } from "react-router-dom"
import { UNIT_COLORS } from "../constants/learnModes"
import { learnPath } from "../utils/catGamePaths"
import { fmt } from "../i18n"
import useLearnText from "../hooks/useLearnText"
import SectionHeader from "../components/SectionHeader"
import { PANEL, TEXT_MUTED, TEXT_STRONG } from "../components/ui"
import useTopics from "../hooks/useTopics"
import TabHint from "../components/TabHint"
import ServerTopics from "../components/topics/ServerTopics"
import useCatGameState from "../context/useCatGameState"
import { isServerPath } from "../utils/catGameServer"

/** Lưới 12 chủ đề: 2 → 3 → 4 cột. Mỗi ô hiện 3 từ đầu để người học biết chủ đề có gì. */
const LocalTopicsPage = ({ lang }) => {
  const g = useLearnText()
  const topics = useTopics(lang)
  return (
    <div className="flex flex-col gap-5">
      <SectionHeader
        title={g.modes.topics.name}
        subtitle={fmt(g.topics.subtitle, { lang: g.langNames[lang] })}
        backTo={learnPath(lang)}
        backLabel={fmt(g.title, { lang: g.langNames[lang] })}
      />
      <TabHint id="topics" />
      <ul className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-4">
        {topics.map((topic, i) => (
          <li key={topic.id}>
            <Link
              to={learnPath(lang, "topics", topic.id)}
              className={`${PANEL} flex h-full flex-col gap-3 overflow-hidden p-5 transition-shadow hover:shadow-md`}
              style={{ borderTop: `4px solid ${UNIT_COLORS[i % UNIT_COLORS.length]}` }}
            >
              <span className={`text-base font-bold ${TEXT_STRONG}`}>{topic.name}</span>
              <span className={`text-lg ${TEXT_STRONG}`} lang={lang}>
                {topic.words
                  .slice(0, 3)
                  .map((w) => w.w)
                  .join(" · ")}
              </span>
              <span className={`mt-auto text-xs ${TEXT_MUTED}`}>
                {fmt(g.topics.words, { count: topic.words.length })}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  )
}

/** Lộ trình học ở server thì chủ đề cũng đọc từ server (components/topics/ServerTopics.jsx). */
const TopicsPage = () => {
  const { lang } = useParams()
  const state = useCatGameState()
  return isServerPath(state, lang) ? <ServerTopics lang={lang} /> : <LocalTopicsPage lang={lang} />
}

export default TopicsPage

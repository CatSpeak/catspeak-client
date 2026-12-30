import React from "react"
import { Link } from "react-router-dom"
import { UNIT_COLORS } from "../../constants/learnModes"
import { fmt } from "../../i18n"
import useLearnText from "../../hooks/useLearnText"
import { useGetTopicsQuery } from "../../api/catGameApi"
import { learnPath } from "../../utils/catGamePaths"
import LoadState from "../LoadState"
import SectionHeader from "../SectionHeader"
import ServerErrorCard from "../ServerErrorCard"
import TabHint from "../TabHint"
import { PANEL, TEXT_MUTED, TEXT_STRONG } from "../ui"

/**
 * Lưới chủ đề đọc từ GET /v1/learn/topics, cho /:lang/game/learn/topics khi Lộ trình học ở server. Server không gửi
 * bảng từ của chủ đề, nên ô chủ đề hiện số bài đã xong thay cho 3 từ đầu như bản không lưu.
 */
const ServerTopics = ({ lang }) => {
  const g = useLearnText()
  const t = g.topics
  const topics = useGetTopicsQuery({ lang })
  const items = topics.data?.items || []

  return (
    <div className="flex flex-col gap-5">
      <SectionHeader
        title={g.modes.topics.name}
        subtitle={fmt(t.serverSubtitle, { lang: g.langNames[lang] })}
        backTo={learnPath(lang)}
        backLabel={fmt(g.title, { lang: g.langNames[lang] })}
      />
      <TabHint id="topics" />
      {!topics.data ? (
        topics.error ? (
          <ServerErrorCard error={topics.error} onRetry={topics.refetch} retrying={topics.isFetching} />
        ) : (
          <LoadState />
        )
      ) : (
        <ul className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-4">
          {items.map((topic, i) => (
            <li key={topic.code}>
              <Link
                to={learnPath(lang, "topics", topic.code)}
                className={`${PANEL} flex h-full flex-col gap-3 overflow-hidden p-5 transition-shadow hover:shadow-md`}
                style={{ borderTop: `4px solid ${UNIT_COLORS[i % UNIT_COLORS.length]}` }}
              >
                <span className={`flex items-center gap-2 text-base font-bold ${TEXT_STRONG}`}>
                  {topic.icon && <span aria-hidden="true">{topic.icon}</span>}
                  {topic.titleVi}
                </span>
                <span className="g-bar" aria-hidden="true">
                  <i style={{ width: `${Math.round((topic.progress || 0) * 100)}%` }} />
                </span>
                <span className={`mt-auto text-xs ${TEXT_MUTED}`}>
                  {topic.lessonsTotal
                    ? fmt(t.serverLessons, { done: topic.lessonsDone, total: topic.lessonsTotal })
                    : t.serverNoLessons}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

export default ServerTopics

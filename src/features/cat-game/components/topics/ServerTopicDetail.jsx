import React from "react"
import { Link } from "react-router-dom"
import { ArrowRight } from "lucide-react"
import { fmt } from "../../i18n"
import useLearnText from "../../hooks/useLearnText"
import { useGetTopicLessonsQuery } from "../../api/catGameApi"
import { learnPath, playPath } from "../../utils/catGamePaths"
import LoadState from "../LoadState"
import SectionHeader from "../SectionHeader"
import ServerErrorCard from "../ServerErrorCard"
import { PANEL, TEXT_MUTED, TEXT_STRONG } from "../ui"

/**
 * Một chủ đề đọc từ GET /v1/learn/topics/{code}/lessons: danh sách bài, bài đã xong có điểm cao nhất.
 * Bài chủ đề học tự do (không khoá, không trừ tim). Server không gửi bảng từ nên trang chỉ có danh sách bài.
 */
const ServerTopicDetail = ({ lang, code }) => {
  const g = useLearnText()
  const { topics: t, curriculum: c } = g
  const topic = useGetTopicLessonsQuery({ code, lang })
  const data = topic.data
  const items = data?.items || []

  return (
    <div className="flex flex-col gap-5">
      <SectionHeader
        title={data?.titleVi || g.modes.topics.name}
        subtitle={
          data
            ? fmt(t.serverLessons, { done: items.filter((x) => x.status === "completed").length, total: items.length })
            : undefined
        }
        backTo={learnPath(lang, "topics")}
        backLabel={t.allTopics}
      />
      {!data ? (
        topic.error ? (
          <ServerErrorCard
            error={topic.error}
            onRetry={topic.refetch}
            retrying={topic.isFetching}
            backTo={learnPath(lang, "topics")}
            backLabel={t.allTopics}
          />
        ) : (
          <LoadState />
        )
      ) : items.length ? (
        <ul className="mx-auto flex w-full max-w-xl flex-col gap-3">
          {items.map((lesson, index) => (
            <li key={lesson.lessonId}>
              <Link
                to={playPath(lang, "topics", code, index)}
                className={`${PANEL} group flex items-center gap-3 p-5 hover:border-[var(--g-red)]`}
              >
                <span className="min-w-0 flex-1">
                  <span className={`block font-semibold ${TEXT_STRONG}`}>{lesson.titleVi}</span>
                  <span className={`text-xs ${TEXT_MUTED}`}>{c.skills[lesson.skill] || lesson.skill}</span>
                </span>
                {lesson.status === "completed" && (
                  <span className="g-tag text-emerald-700 dark:text-emerald-300">
                    {g.done}
                    {lesson.bestAccuracy != null && ` · ${Math.round(lesson.bestAccuracy * 100)}%`}
                  </span>
                )}
                <ArrowRight
                  size={18}
                  className="text-[var(--g-muted)] transition-transform group-hover:translate-x-1"
                  aria-hidden="true"
                />
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <p className={`${PANEL} p-6 text-sm ${TEXT_MUTED}`}>{t.serverNoLessons}</p>
      )}
    </div>
  )
}

export default ServerTopicDetail

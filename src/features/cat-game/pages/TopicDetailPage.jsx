import React from "react"
import { Link, Navigate, useParams } from "react-router-dom"
import { ArrowRight } from "lucide-react"
import { learnPath, playPath } from "../utils/catGamePaths"
import { buildTopicLessons } from "../utils/curriculum"
import { fmt } from "../i18n"
import useLearnText from "../hooks/useLearnText"
import SectionHeader from "../components/SectionHeader"
import useCatGameState from "../context/useCatGameState"
import { topicLessonKey } from "../utils/catGameState"
import SpeakButton from "../components/SpeakButton"
import { PANEL, TEXT_MUTED, TEXT_STRONG } from "../components/ui"
import useTopics from "../hooks/useTopics"
import ServerTopicDetail from "../components/topics/ServerTopicDetail"
import { isServerPath } from "../utils/catGameServer"

/** Một chủ đề: bảng từ bên trái, 2 bài luyện bên phải (từ `lg`). */
const LocalTopicDetailPage = () => {
  const { lang, topicId } = useParams()
  const g = useLearnText()
  const c = g.curriculum
  const topic = useTopics(lang).find((t) => t.id === topicId)
  const state = useCatGameState()
  if (!topic) return <Navigate to={learnPath(lang, "topics")} replace />
  const lessons = buildTopicLessons(lang, topic.words)
  const best = state.topics[lang]
  const hasReading = topic.words.some((w) => w.r)

  return (
    <div className="flex flex-col gap-5">
      <SectionHeader
        title={topic.name}
        subtitle={fmt(g.topics.words, { count: topic.words.length })}
        backTo={learnPath(lang, "topics")}
        backLabel={g.topics.allTopics}
      />
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px] lg:items-start">
        <section className={`${PANEL} overflow-hidden`}>
          <table className="w-full text-sm">
            <thead className="bg-[var(--g-bg)] text-left">
              <tr className={TEXT_MUTED}>
                <th className="px-5 py-3 font-medium">{c.word}</th>
                {hasReading && <th className="px-5 py-3 font-medium">{c.reading}</th>}
                <th className="px-5 py-3 font-medium">{c.meaning}</th>
                <th className="w-14" />
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--g-line)]">
              {topic.words.map((w) => (
                <tr key={w.w}>
                  <td className={`px-5 py-3 text-lg font-semibold ${TEXT_STRONG}`} lang={lang}>
                    {w.w}
                  </td>
                  {hasReading && <td className={`px-5 py-3 ${TEXT_MUTED}`}>{w.r}</td>}
                  <td className={`px-5 py-3 ${TEXT_STRONG}`}>{w.m}</td>
                  <td className="px-3 py-2">
                    <SpeakButton text={w.w} lang={lang} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
        <aside className="flex flex-col gap-3 lg:sticky lg:top-24">
          <h3 className={`text-sm font-bold ${TEXT_STRONG}`}>{g.topics.practice}</h3>
          {lessons.map((lesson) => (
            <Link
              key={lesson.index}
              to={playPath(lang, "topics", topic.id, lesson.index)}
              className={`${PANEL} group flex items-center justify-between gap-3 p-5 hover:border-[var(--g-red)]`}
            >
              <span>
                <span className={`block font-semibold ${TEXT_STRONG}`}>
                  {fmt(g.topics.lesson, { topic: topic.name, n: lesson.index + 1 })}
                </span>
                <span className={`text-xs ${TEXT_MUTED}`}>{fmt(c.questions, { count: lesson.questions.length })}</span>
              </span>
              {best[topicLessonKey(topic.id, lesson.index)] !== undefined && (
                <span className="g-tag ml-auto text-emerald-700 dark:text-emerald-300">
                  {g.done} · {Math.round(best[topicLessonKey(topic.id, lesson.index)] * 100)}%
                </span>
              )}
              <ArrowRight
                size={18}
                className="text-[var(--g-muted)] group-hover:translate-x-1 transition-transform"
                aria-hidden="true"
              />
            </Link>
          ))}
        </aside>
      </div>
    </div>
  )
}

/** Lộ trình học ở server thì danh sách bài của chủ đề đọc từ server. */
const TopicDetailPage = () => {
  const { lang, topicId } = useParams()
  const state = useCatGameState()
  return isServerPath(state, lang) ? <ServerTopicDetail lang={lang} code={topicId} /> : <LocalTopicDetailPage />
}

export default TopicDetailPage

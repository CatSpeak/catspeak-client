import React, { useCallback, useMemo } from "react"
import { Navigate, useParams } from "react-router-dom"
import { learnPath } from "../utils/catGamePaths"
import { buildTopicLessons } from "../utils/curriculum"
import { fmt } from "../i18n"
import useLearnText from "../hooks/useLearnText"
import ExerciseSession from "../components/exercises/ExerciseSession"
import useTopics from "../hooks/useTopics"
import { topicLessonKey } from "../utils/catGameState"
import useCatGameState from "../context/useCatGameState"
import { isServerPath } from "../utils/catGameServer"
import ServerTopicRun from "../components/topics/ServerTopicRun"

/** /:lang/game/play/topics/:topicId/:lesson — một bài luyện chủ đề, toàn màn hình. */
const LocalTopicLessonPage = () => {
  const { lang, topicId, lesson: lessonParam } = useParams()
  const g = useLearnText()
  const topic = useTopics(lang).find((t) => t.id === topicId)
  const lessonIndex = Number(lessonParam)
  const valid = Boolean(topic) && (lessonIndex === 0 || lessonIndex === 1)
  const makeQuestions = useCallback(
    () => (valid ? buildTopicLessons(lang, topic.words)[lessonIndex].questions : []),
    [valid, lang, topic, lessonIndex],
  )
  const progress = useMemo(() => ({ kind: "topic", key: topicLessonKey(topicId, lessonIndex) }), [topicId, lessonIndex])
  if (!valid) return <Navigate to={learnPath(lang, "topics")} replace />
  return (
    <ExerciseSession
      key={`${topicId}-${lessonIndex}`}
      makeQuestions={makeQuestions}
      lang={lang}
      title={fmt(g.topics.lesson, { topic: topic.name, n: lessonIndex + 1 })}
      exitTo={learnPath(lang, "topics", topicId)}
      progress={progress}
    />
  )
}

/** Lộ trình học ở server thì bài chủ đề lấy và chấm ở server (components/topics/ServerTopicRun.jsx). */
const TopicLessonPage = () => {
  const { lang, topicId, lesson } = useParams()
  const state = useCatGameState()
  if (!isServerPath(state, lang)) return <LocalTopicLessonPage />
  if (!/^\d+$/.test(lesson ?? "")) return <Navigate to={learnPath(lang, "topics", topicId)} replace />
  return <ServerTopicRun lang={lang} code={topicId} index={Number(lesson)} />
}

export default TopicLessonPage

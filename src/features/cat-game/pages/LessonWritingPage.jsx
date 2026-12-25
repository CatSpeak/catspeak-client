import React, { useMemo } from "react"
import { Navigate, useParams } from "react-router-dom"
import { fmt } from "../i18n"
import useLearnText from "../hooks/useLearnText"
import usePathLesson from "../hooks/usePathLesson"
import useLessonLinks from "../hooks/useLessonLinks"
import { learnPath } from "../utils/catGamePaths"
import { wordsToChars } from "../utils/writingSets"
import SectionHeader from "../components/SectionHeader"
import WritingPad from "../components/writing/WritingPad"

/**
 * /:lang/game/learn/books/:bookId/:level/:unit/write/:index — tập viết các chữ Hán trong bảng từ của một bài
 * Giáo trình (prototype: hkWrite). Chữ đã viết ở đây cũng tính cho mục Viết chữ vì cùng khoá theo chữ.
 */
const LessonWritingPage = () => {
  const { lang, bookId, level, unit: unitParam, index: indexParam } = useParams()
  const g = useLearnText()
  const { valid, unit, unitIndex } = usePathLesson(lang, level, unitParam)
  const links = useLessonLinks()
  const chars = useMemo(() => (valid ? wordsToChars(unit.words) : []), [valid, unit])
  const index = Number(indexParam)
  if (!valid || !links.inBook(unitIndex)) return <Navigate to={learnPath(lang, "books")} replace />
  if (!Number.isInteger(index) || index < 0 || index >= chars.length)
    return <Navigate to={links.lessonBack(unitIndex)} replace />

  return (
    <div className="flex flex-col gap-5">
      <SectionHeader
        title={fmt(g.writing.lessonTitle, { name: unit.name })}
        subtitle={links.unitLabel(unitIndex)}
        backTo={links.lessonBack(unitIndex)}
        backLabel={links.lessonBackLabel}
      />
      <WritingPad
        key={`${unitIndex}-${index}`}
        lang={lang}
        chars={chars}
        index={index}
        hrefOf={(i) => learnPath(lang, "books", bookId, level, unitIndex, "write", i)}
      />
    </div>
  )
}

export default LessonWritingPage

import React from "react"
import { Navigate, useParams } from "react-router-dom"
import { isModeAvailable } from "../constants/learnModes"
import { learnPath } from "../utils/catGamePaths"
import useLearnText from "../hooks/useLearnText"
import useWritingSets from "../hooks/useWritingSets"
import SectionHeader from "../components/SectionHeader"
import WritingPad from "../components/writing/WritingPad"

/** /:lang/game/learn/writing/:setId/:index — bảng viết một chữ của bộ chữ `setId`. */
const WritingPadPage = () => {
  const { lang, setId, index: indexParam } = useParams()
  const g = useLearnText()
  const set = useWritingSets(lang).find((s) => s.id === setId)
  const index = Number(indexParam)
  if (!isModeAvailable(lang, "writing") || !set || !Number.isInteger(index) || index < 0 || index >= set.chars.length)
    return <Navigate to={learnPath(lang, "writing")} replace />
  return (
    <div className="flex flex-col gap-5">
      <SectionHeader
        title={set.n}
        subtitle={set.sub}
        backTo={`${learnPath(lang, "writing")}?set=${set.id}`}
        backLabel={g.writing.sets}
      />
      <WritingPad
        key={`${set.id}-${index}`}
        lang={lang}
        chars={set.chars}
        index={index}
        hrefOf={(i) => learnPath(lang, "writing", set.id, i)}
      />
    </div>
  )
}

export default WritingPadPage

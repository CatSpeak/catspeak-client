import React from "react"
import { Navigate, useParams } from "react-router-dom"
import { isModeAvailable } from "../constants/learnModes"
import { learnPath } from "../utils/catGamePaths"
import useLearnText from "../hooks/useLearnText"
import useWritingSets from "../hooks/useWritingSets"
import SectionHeader from "../components/SectionHeader"
import WritingPad from "../components/writing/WritingPad"
import ServerWritingPad from "../components/writing/ServerWritingPad"
import useCatGameState from "../context/useCatGameState"

/**
 * /:lang/game/learn/writing/:setId/:index — bảng viết một chữ của bộ chữ `setId`. Đã đăng nhập thì là bộ chữ server,
 * viết theo thứ tự nét (ServerWritingPad).
 */
const WritingPadPage = () => {
  const { lang, setId, index: indexParam } = useParams()
  const g = useLearnText()
  const server = useCatGameState().source === "server"
  const set = useWritingSets(lang).find((s) => s.id === setId)
  const index = Number(indexParam)
  if (server && isModeAvailable(lang, "writing") && Number.isInteger(index) && index >= 0)
    return <ServerWritingPad lang={lang} setId={setId} index={index} />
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

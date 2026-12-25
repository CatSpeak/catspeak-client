import React from "react"
import { Link, useParams } from "react-router-dom"
import { CloudCheck } from "lucide-react"
import { useGetSpeakingScenariosQuery } from "../api/catGameApi"
import { fmt } from "../i18n"
import useLearnText from "../hooks/useLearnText"
import { playPath } from "../utils/catGamePaths"
import { PANEL, TEXT_MUTED, TEXT_STRONG } from "./ui"
import ServerErrorCard from "./ServerErrorCard"

/**
 * Hội thoại luyện nói có lưu (đợt 6: GET /v1/speaking/scenarios), hiện trên các tình huống tại chỗ. Chỉ bật cho
 * SERVER_SPEAKING_LANGS (xem catGameServer.js). Danh sách rỗng thì không hiện gì.
 */
const ServerSpeakingList = () => {
  const { lang } = useParams()
  const a = useLearnText().ai
  const s = a.server
  const list = useGetSpeakingScenariosQuery({ lang })
  if (list.isError) return <ServerErrorCard error={list.error} onRetry={list.refetch} />
  const items = list.data?.items || []
  if (!items.length) return null
  return (
    <section aria-labelledby="ai-server" className="flex flex-col gap-3">
      <h2 id="ai-server" className={`flex items-center gap-2 font-bold ${TEXT_STRONG}`}>
        <CloudCheck size={20} className="text-[var(--g-ok)]" aria-hidden="true" />
        {s.title}
      </h2>
      <ul className="grid gap-4 md:grid-cols-2">
        {items.map((sc) => (
          <li key={sc.scenarioId}>
            <Link
              to={playPath(lang, "ai-server", sc.scenarioId)}
              className={`${PANEL} flex h-full flex-col gap-2 p-5 transition-shadow hover:shadow-md`}
            >
              <span className={`font-bold ${TEXT_STRONG}`}>{sc.titleVi}</span>
              {sc.descriptionVi && <span className={`text-sm ${TEXT_MUTED}`}>{sc.descriptionVi}</span>}
              <span className={`text-xs ${TEXT_MUTED}`}>
                {fmt(s.meta, { n: sc.turnCount })}
                {sc.completedCount > 0 && ` · ${fmt(s.best, { n: sc.bestScore })}`}
              </span>
              <span className="mt-auto text-sm font-semibold text-[var(--g-acc)]">{a.start}</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  )
}

export default ServerSpeakingList

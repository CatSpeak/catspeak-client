import React from "react"
import { Link, useParams } from "react-router-dom"
import { Info, MessagesSquare } from "lucide-react"
import { UNIT_COLORS } from "../constants/learnModes"
import { learnPath, playPath } from "../utils/catGamePaths"
import { useLangData } from "../data"
import { fmt } from "../i18n"
import useLearnText from "../hooks/useLearnText"
import SectionHeader from "../components/SectionHeader"
import { PANEL, TEXT_MUTED, TEXT_STRONG } from "../components/ui"
import TabHint from "../components/TabHint"
import ServerSpeakingList from "../components/ServerSpeakingList"
import useCatGameState from "../context/useCatGameState"
import { isServerMode } from "../utils/catGameServer"

/**
 * Chọn tình huống. Từ `lg`: lưới 2 cột tình huống + cột phải hướng dẫn và ghi chú chế độ kịch bản. Chế độ API chỉ hiện
 * hội thoại lưu ở server; chế độ tại chỗ chỉ hiện tình huống tại chỗ.
 */
const AiScenariosPage = () => {
  const { lang } = useParams()
  const g = useLearnText()
  const a = g.ai
  const { scenarios } = useLangData(lang)
  const state = useCatGameState()
  const server = isServerMode(state)
  return (
    <div className="flex flex-col gap-5">
      <SectionHeader
        title={g.modes.ai.name}
        subtitle={fmt(a.subtitle, { lang: g.langNames[lang] })}
        backTo={learnPath(lang)}
        backLabel={fmt(g.title, { lang: g.langNames[lang] })}
      />
      <TabHint id="ai" />
      {server && <ServerSpeakingList />}
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px] lg:items-start">
        <ul className="grid gap-4 md:grid-cols-2">
          {!server &&
            scenarios.map((sc, i) => (
              <li key={sc.id}>
                <Link
                  to={playPath(lang, "ai", sc.id)}
                  className={`${PANEL} group flex h-full flex-col gap-3 p-5 transition-shadow hover:shadow-md`}
                >
                  <span className="flex items-center gap-3">
                    <span
                      className="flex size-10 items-center justify-center rounded-xl text-white"
                      style={{ backgroundColor: UNIT_COLORS[i % UNIT_COLORS.length] }}
                      aria-hidden="true"
                    >
                      <MessagesSquare size={20} />
                    </span>
                    <span>
                      <span className={`block font-bold ${TEXT_STRONG}`}>{sc.name}</span>
                      <span className={`text-sm ${TEXT_MUTED}`}>{sc.desc}</span>
                    </span>
                  </span>
                  <span className="rounded-xl bg-[var(--g-chip)] px-4 py-3 text-sm text-[var(--g-ink)]" lang={lang}>
                    “{sc.greet[lang]}”
                  </span>
                  <span className="mt-auto text-sm font-semibold text-[var(--g-acc)]">{a.start}</span>
                </Link>
              </li>
            ))}
        </ul>
        <aside className="flex flex-col gap-4 lg:sticky lg:top-24">
          <section className={`${PANEL} p-5`}>
            <h3 className={`text-sm font-bold ${TEXT_STRONG}`}>{a.howTo}</h3>
            <ol className={`mt-3 flex list-decimal flex-col gap-2 pl-5 text-sm ${TEXT_MUTED}`}>
              {a.howToSteps.map((step) => (
                <li key={step}>{step}</li>
              ))}
            </ol>
          </section>
          <section className="flex gap-3 rounded-2xl bg-amber-50 p-4 text-sm text-amber-900 dark:bg-amber-950/40 dark:text-amber-100">
            <Info size={18} className="mt-0.5 shrink-0" aria-hidden="true" />
            <p>
              <b>{a.scripted}.</b> {a.scriptedNote}
            </p>
          </section>
        </aside>
      </div>
    </div>
  )
}

export default AiScenariosPage

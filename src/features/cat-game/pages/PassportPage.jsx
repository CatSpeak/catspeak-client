import React from "react"
import { useParams, useSearchParams } from "react-router-dom"
import { Stamp } from "lucide-react"
import { GAME_RULES, LEVELS } from "../constants/catGame"
import { fmt } from "../i18n"
import useCatGameText from "../hooks/useCatGameText"
import useCatGameState from "../context/useCatGameState"
import { catGamePath } from "../utils/catGamePaths"
import { levelOf, unitTestKey } from "../utils/catGameState"
import { PASSPORT_BOOKS, stampCity, stampCount, stampDate } from "../utils/passport"
import SectionHeader from "../components/SectionHeader"

/**
 * /:lang/game/progress/passport — Language Passport (prototype: vPassport, ppStampSVG trong 095-passport.js).
 * Prototype là cuốn sổ lật trang; trên web là bìa tóm tắt và lưới 20 ô dấu của từng cấp, chọn cấp bằng tab (`?level=`).
 * Mỗi bài tổng kết unit đã qua là một con dấu mang tên một thành phố của nước nói ngôn ngữ đó.
 */
const PassportPage = () => {
  const { lang } = useParams()
  const g = useCatGameText()
  const p = g.progress.passport
  const state = useCatGameState()
  const [params, setParams] = useSearchParams()
  const level = LEVELS.includes(params.get("level")) ? params.get("level") : levelOf(state, lang)
  const book = PASSPORT_BOOKS[lang]
  const full = LEVELS.filter((lv) => stampCount(state, lang, lv) === GAME_RULES.unitsPerLevel).length

  return (
    <div className="flex flex-col gap-5">
      <SectionHeader
        title={p.title}
        subtitle={book.countries.map((k) => p.countries[k]).join(" · ")}
        backTo={catGamePath(lang, "progress")}
        backLabel={g.tabs.progress}
      />
      <section className="flex items-center gap-4 rounded-2xl p-5 text-white" style={{ background: book.cover }}>
        <Stamp size={40} aria-hidden="true" />
        <div>
          <p className="g-display text-xl font-extrabold">{fmt(p.book, { lang: g.langNames[lang] })}</p>
          <p className="text-sm opacity-90">
            {fmt(p.summary, {
              n: stampCount(state, lang),
              total: LEVELS.length * GAME_RULES.unitsPerLevel,
              full,
            })}
          </p>
        </div>
      </section>
      <div role="tablist" aria-label={p.levelsLabel} className="grid grid-cols-3 gap-2 sm:grid-cols-6">
        {LEVELS.map((lv) => (
          <button
            key={lv}
            type="button"
            role="tab"
            aria-selected={lv === level}
            onClick={() => setParams({ level: lv })}
            className={`rounded-xl border-2 px-2 py-2 text-center cursor-pointer ${
              lv === level ? "border-[var(--g-red)] bg-[var(--g-chip)]" : "border-[var(--g-line)] bg-[var(--g-card)]"
            }`}
          >
            <span className="g-display block font-extrabold">{lv}</span>
            <span className="text-xs text-[var(--g-muted)] tabular-nums">
              {stampCount(state, lang, lv)}/{GAME_RULES.unitsPerLevel}
            </span>
          </button>
        ))}
      </div>
      <ol role="tabpanel" aria-label={level} className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-5">
        {Array.from({ length: GAME_RULES.unitsPerLevel }, (_, u) => {
          const city = stampCity(lang, level, u)
          const has = Boolean(state.tests[lang][unitTestKey(level, u)])
          const date = stampDate(state, lang, level, u)
          return (
            <li
              key={u}
              className={`flex min-h-28 flex-col items-center justify-center gap-0.5 rounded-2xl border-2 p-3 text-center ${
                has
                  ? "border-[var(--g-red)] bg-[var(--g-card)]"
                  : "border-dashed border-[var(--g-line)] text-[var(--g-muted)]"
              }`}
            >
              <span className="text-xs">{fmt(p.unit, { n: u + 1 })}</span>
              <span className={`font-bold leading-tight ${has ? "text-[var(--g-red)]" : ""}`} lang={lang}>
                {city.native}
              </span>
              {city.latin !== city.native && <span className="text-xs">{city.latin}</span>}
              <span className="text-xs">{p.countries[city.country]}</span>
              <span className="mt-1 text-[11px] font-bold uppercase tracking-wide">
                {has ? date || p.stamped : p.empty}
              </span>
            </li>
          )
        })}
      </ol>
    </div>
  )
}

export default PassportPage

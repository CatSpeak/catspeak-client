import React, { useMemo, useState } from "react"
import { useParams } from "react-router-dom"
import { fmt } from "../i18n"
import useCatGameText from "../hooks/useCatGameText"
import useLessonLookup from "../hooks/useLessonLookup"
import useCatGameState from "../context/useCatGameState"
import { practicePath } from "../utils/catGamePaths"
import { radioEpisodes } from "../utils/practicePool"
import SectionHeader from "../components/SectionHeader"
import SpeakButton from "../components/SpeakButton"

/** Tốc độ đọc ước lượng để ghi thời lượng (vRadio): tiếng Anh theo ký tự Latin, zh/ja theo chữ. */
const CHARS_PER_MIN = { en: 14 * 60, zh: 5 * 60, ja: 5 * 60 }

/**
 * /:lang/game/practice/radio — Radio Mèo (prototype: vRadio trong 109-practice-hub.js):
 * mỗi unit đã học là một tập ghép từ câu ví dụ, phát bằng giọng đọc của trình duyệt, bấm "Xem lời" để hiện chữ.
 */
const RadioPage = () => {
  const { lang } = useParams()
  const g = useCatGameText()
  const r = g.practice.radio
  const state = useCatGameState()
  const { unitsOf } = useLessonLookup(lang)
  const episodes = useMemo(() => radioEpisodes(state, lang, unitsOf), [state, lang, unitsOf])
  const [shown, setShown] = useState(null)

  return (
    <div className="flex flex-col gap-5">
      <SectionHeader
        title={r.title}
        subtitle={fmt(r.intro, { lang: g.langNames[lang] })}
        backTo={practicePath(lang)}
        backLabel={g.tabs.practice}
      />
      {episodes.length ? (
        <ol className="grid gap-3 lg:grid-cols-2">
          {episodes.map(({ level, name, text }, i) => {
            const minutes = Math.max(0.1, Math.round((text.length / CHARS_PER_MIN[lang]) * 10) / 10)
            const open = shown === i
            return (
              <li key={text} className="g-card p-4">
                <div className="flex items-center gap-3">
                  <SpeakButton text={text} lang={lang} size="lg" label={fmt(r.episode, { n: i + 1 })} />
                  <div className="min-w-0 flex-1">
                    <p className="font-bold">{fmt(r.episode, { n: i + 1 })}</p>
                    <p className="text-sm text-[var(--g-muted)]">
                      {level} · {name} · {fmt(r.minutes, { n: minutes })}
                    </p>
                  </div>
                  <button
                    type="button"
                    aria-expanded={open}
                    onClick={() => setShown(open ? null : i)}
                    className="g-btn is-ghost is-small"
                  >
                    {open ? r.hide : r.show}
                  </button>
                </div>
                {open && (
                  <p className="mt-3 rounded-xl bg-[var(--g-bg)] p-3 leading-relaxed" lang={lang}>
                    {text}
                  </p>
                )}
              </li>
            )
          })}
        </ol>
      ) : (
        <p className="g-card p-6 text-sm text-[var(--g-muted)]">{r.empty}</p>
      )}
    </div>
  )
}

export default RadioPage

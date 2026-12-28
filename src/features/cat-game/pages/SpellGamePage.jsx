import React, { useEffect, useMemo, useState } from "react"
import { useParams } from "react-router-dom"
import { Delete, Heart, Lightbulb, Volume2 } from "lucide-react"
import { fmt } from "../i18n"
import useCatGameText from "../hooks/useCatGameText"
import useLessonLookup from "../hooks/useLessonLookup"
import { useSpeak } from "../hooks/useSpeech"
import useCatGameState from "../context/useCatGameState"
import useCatGameDispatch from "../context/useCatGameDispatch"
import { levelOf } from "../utils/catGameState"
import { shuffle } from "../utils/random"
import { SPELL_GAME, spellPoints, spellTray, spellWords, spellXp } from "../utils/spellGame"
import MinigameShell from "../components/minigame/MinigameShell"
import MinigameSource from "../components/minigame/MinigameSource"
import ServerSpellGame from "../components/minigame/ServerSpellGame"

const newGame = (all) => ({
  words: shuffle(all).slice(0, SPELL_GAME.words),
  i: 0,
  lives: SPELL_GAME.lives,
  score: 0,
  streak: 0,
  best: 0,
  log: [],
  over: false,
})

/**
 * /:lang/game/play/minigame/spell — Minigame 2, bản không lưu (prototype: vBee trong 219-spelling-bee.js): nghe một từ rồi ghép
 * các chữ trong khay cho đúng. Gợi ý điền sẵn chữ kế tiếp nhưng bớt điểm. Tên game để trung tính, chờ đặt tên.
 */
const LocalSpellGame = () => {
  const { lang } = useParams()
  const g = useCatGameText()
  const t = g.minigame.spell
  const state = useCatGameState()
  const dispatch = useCatGameDispatch()
  const speak = useSpeak(lang)
  const { unitsOf } = useLessonLookup(lang)
  const level = levelOf(state, lang)
  const all = useMemo(() => spellWords(lang, unitsOf, level), [lang, unitsOf, level])
  const [game, setGame] = useState(() => newGame(all))
  const [pick, setPick] = useState([])
  const [hints, setHints] = useState(0)
  const [result, setResult] = useState(null)
  const [showMeaning, setShowMeaning] = useState(false)
  const word = game.words[game.i]
  const tray = useMemo(() => (word ? spellTray(lang, word, all) : []), [lang, word, all])
  const show = (c) => (lang === "en" ? c.toUpperCase() : c)
  const top = state.minigames.spell?.[lang]?.top || 0

  useEffect(() => {
    if (!word || game.over) return undefined
    const id = setTimeout(() => speak(word.w), 350)
    return () => clearTimeout(id)
  }, [word, game.over, speak])

  const add = (i) => {
    if (result || pick.includes(i) || pick.length >= word.key.length) return
    setPick([...pick, i])
  }
  const erase = () => !result && pick.length > hints && setPick(pick.slice(0, -1))
  const hint = () => {
    if (result || hints >= word.key.length - 1) return
    const kept = pick.slice(0, hints)
    const need = word.key[hints]
    const cell = tray.find((x) => x.c === need && !kept.includes(x.i))
    if (!cell) return
    setPick([...kept, cell.i])
    setHints(hints + 1)
  }
  const check = () => {
    const ok = pick.map((i) => tray[i].c).join("") === word.key.join("")
    const pts = ok ? spellPoints(hints, game.streak) : 0
    const streak = ok ? game.streak + 1 : 0
    setGame({
      ...game,
      score: game.score + pts,
      streak,
      best: Math.max(game.best, streak),
      lives: ok ? game.lives : game.lives - 1,
      log: [...game.log, { word, ok }],
    })
    setResult({ ok, pts })
  }
  const next = () => {
    const i = game.i + 1
    setPick([])
    setHints(0)
    setResult(null)
    if (game.lives <= 0 || i >= game.words.length) {
      const win = game.lives > 0
      const xp = spellXp(game.score)
      setGame({ ...game, over: true, xp })
      dispatch({ type: "minigameFinished", game: "spell", lang, win, xp, score: game.score })
      return
    }
    setGame({ ...game, i })
  }
  const restart = () => {
    setGame(newGame(all))
    setPick([])
    setHints(0)
    setResult(null)
  }

  const lives = (
    <span className="g-tag shrink-0 gap-0.5" aria-label={fmt(t.lives, { n: game.lives })}>
      {Array.from({ length: SPELL_GAME.lives }, (_, i) => (
        <Heart
          key={i}
          size={14}
          className={i < game.lives ? "text-[var(--g-red)]" : "text-[var(--g-line)]"}
          fill="currentColor"
          aria-hidden="true"
        />
      ))}
    </span>
  )

  if (game.over) {
    const right = game.log.filter((x) => x.ok).length
    return (
      <MinigameShell name={t.name} extra={lives}>
        <section className="g-card p-5 text-center" aria-labelledby="sp-end">
          <h2 id="sp-end" className="g-display text-2xl font-extrabold">
            {game.lives > 0 ? t.win : t.lose}
          </h2>
          <dl className="mt-4 grid grid-cols-4 gap-2">
            {[
              [t.score, game.score],
              [t.right, `${right}/${game.log.length}`],
              [t.streakBest, game.best],
              ["XP", `+${game.xp}`],
            ].map(([k, v]) => (
              <div key={k} className="rounded-xl bg-[var(--g-chip)] p-2">
                <dt className="text-xs text-[var(--g-muted)]">{k}</dt>
                <dd className="g-display text-xl font-extrabold tabular-nums">{v}</dd>
              </div>
            ))}
          </dl>
          <p className="mt-2 text-sm text-[var(--g-muted)]">{fmt(t.top, { n: Math.max(top, game.score) })}</p>
          <ul className="mt-4 grid grid-cols-2 gap-2 text-left">
            {game.log.map(({ word: w, ok }) => (
              <li key={w.w}>
                <button
                  type="button"
                  onClick={() => speak(w.w)}
                  className={`w-full rounded-xl border-2 p-2 ${ok ? "border-[var(--g-ok)]" : "border-[var(--g-red)]"}`}
                >
                  <b lang={lang}>{w.w}</b>
                  {w.k && w.k !== w.w && <small className="ml-1 text-[var(--g-muted)]">{w.k}</small>}
                  <span className="block text-xs text-[var(--g-muted)]">{w.m}</span>
                  <span className="sr-only">{ok ? t.legendOk : t.legendNo}</span>
                </button>
              </li>
            ))}
          </ul>
          <button type="button" className="g-btn is-gold mt-5 w-full" onClick={restart}>
            {t.again}
          </button>
        </section>
      </MinigameShell>
    )
  }

  return (
    <MinigameShell name={t.name} extra={lives}>
      <div className="flex justify-between text-sm font-bold tabular-nums">
        <span>{fmt(t.progress, { n: game.i + 1, total: game.words.length })}</span>
        <span>
          {fmt(t.points, { n: game.score })}
          {game.streak > 1 && ` · ${fmt(t.streak, { n: game.streak })}`}
        </span>
      </div>
      <div className="g-bar" aria-hidden="true">
        <i style={{ width: `${(game.i / game.words.length) * 100}%` }} />
      </div>

      <div className="g-card p-4 text-center">
        <p className="font-bold">{t.prompt}</p>
        {showMeaning || result ? (
          <p className="mt-1 text-sm">{fmt(t.meaning, { m: word.m })}</p>
        ) : (
          <button
            type="button"
            className="mt-1 text-sm font-semibold text-[var(--g-acc)] underline"
            onClick={() => setShowMeaning(true)}
          >
            {t.showMeaning}
          </button>
        )}
        <div className="mt-3 grid grid-cols-2 gap-2">
          <button type="button" className="g-btn" onClick={() => speak(word.w)}>
            <Volume2 size={18} aria-hidden="true" />
            {t.listen}
          </button>
          <button
            type="button"
            className="g-btn is-ghost"
            onClick={hint}
            disabled={Boolean(result) || hints >= word.key.length - 1}
          >
            <Lightbulb size={18} aria-hidden="true" />
            {fmt(t.hint, { n: SPELL_GAME.hintCost })}
          </button>
        </div>
      </div>

      <ol className="flex flex-wrap justify-center gap-1.5" aria-label={t.slots} lang={lang}>
        {word.key.map((_, i) => {
          const c = pick[i] !== undefined ? tray[pick[i]].c : ""
          return (
            <li
              key={i}
              className={`flex size-11 items-center justify-center rounded-xl border-2 text-xl font-extrabold ${
                i < hints
                  ? "border-[var(--g-gold)] bg-[var(--g-chip)]"
                  : c
                    ? "border-[var(--g-ink)] bg-[var(--g-card)]"
                    : "border-dashed border-[var(--g-line)]"
              }`}
            >
              {c ? show(c) : ""}
            </li>
          )
        })}
      </ol>

      {result ? (
        <div
          role="status"
          className={`g-card p-4 text-center ${result.ok ? "border-[var(--g-ok)]" : "border-[var(--g-red)]"}`}
        >
          <p className="font-extrabold">{result.ok ? fmt(t.ok, { n: result.pts }) : t.no}</p>
          <p className="mt-1 text-lg" lang={lang}>
            {word.w}
            {lang === "zh" && word.r && ` · ${word.r}`}
            {lang === "ja" && word.k !== word.w && ` · ${word.k}`}
          </p>
          <button type="button" className="g-btn mt-3 w-full" onClick={next} data-autofocus>
            {game.i + 1 >= game.words.length || game.lives <= 0 ? t.seeResult : t.next}
          </button>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-4 gap-2 sm:grid-cols-5" lang={lang} role="group" aria-label={t.tray}>
            {tray.map((x) => (
              <button
                key={x.i}
                type="button"
                onClick={() => add(x.i)}
                disabled={pick.includes(x.i)}
                className="g-hex h-14 text-xl font-extrabold disabled:opacity-30"
              >
                {show(x.c)}
              </button>
            ))}
          </div>
          <div className="grid grid-cols-2 gap-2">
            <button type="button" className="g-btn is-ghost" onClick={erase} disabled={pick.length <= hints}>
              <Delete size={18} aria-hidden="true" />
              {t.erase}
            </button>
            <button type="button" className="g-btn" onClick={check} disabled={pick.length !== word.key.length}>
              {t.check}
            </button>
          </div>
        </>
      )}
    </MinigameShell>
  )
}

/**
 * Đã đăng nhập thì chơi bản server (ServerSpellGame), có lưu và có thưởng; khách chơi bản không lưu ở trên.
 */
const SpellGamePage = () => <MinigameSource server={ServerSpellGame} local={LocalSpellGame} />

export default SpellGamePage

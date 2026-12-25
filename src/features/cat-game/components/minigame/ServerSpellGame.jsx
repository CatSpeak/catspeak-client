import React, { useState } from "react"
import { useParams } from "react-router-dom"
import { Delete, Heart, Lightbulb } from "lucide-react"
import { fmt } from "../../i18n"
import useCatGameText from "../../hooks/useCatGameText"
import useSoloGame from "../../hooks/useSoloGame"
import useCatGameState from "../../context/useCatGameState"
import { useSpeak } from "../../hooks/useSpeech"
import MinigameShell from "./MinigameShell"
import { SoloActError, SoloStart } from "./SoloStatus"

const fresh = (session) => ({
  for: session?.sessionId,
  round: session?.round,
  lives: session?.lives ?? 0,
  score: session?.score ?? 0,
  combo: session?.combo ?? 0,
  best: 0,
  pick: [],
  hints: 0,
  result: null,
  log: [],
  end: null,
})

/**
 * Minigame 2 ở server (POST /v1/games/solo/spelling-bee/*): 10 từ, 3 mạng, server chấm từng từ và cộng thưởng khi
 * ván xong. Server không gửi chữ của từ trước khi chấm, và âm thanh của Word Atlas chưa được CSP cho phép, nên đề là
 * nghĩa của từ: ghép các ô chữ server gửi cho đúng. Gợi ý điền sẵn chữ kế tiếp, tối đa số chữ − 1, không bớt điểm.
 */
const ServerSpellGame = ({ onLocal }) => {
  const { lang } = useParams()
  const g = useCatGameText()
  const t = g.minigame.spell
  const s = g.minigame.server
  const speak = useSpeak(lang)
  const top = useCatGameState().minigames.spell?.[lang]?.top || 0
  const solo = useSoloGame("spelling-bee")
  const { session } = solo
  const [state, setState] = useState(() => fresh(session))
  const game = state.for === session?.sessionId ? state : fresh(session)
  const set = (fn) => setState((cur) => fn(cur.for === session?.sessionId ? cur : fresh(session)))
  const { round, pick, hints, result } = game
  const tiles = round?.hexTiles || []
  const show = (c) => (lang === "en" ? c.toUpperCase() : c)

  const add = (i) =>
    set((x) =>
      x.result || x.pick.includes(i) || x.pick.length >= round.wordLength ? x : { ...x, pick: [...x.pick, i] },
    )
  const erase = () => set((x) => (x.result || x.pick.length <= x.hints ? x : { ...x, pick: x.pick.slice(0, -1) }))

  const hint = () =>
    solo.act("hint", { roundNo: round.roundNo }, (res) =>
      set((x) => {
        const kept = x.pick.slice(0, res.position)
        const cell = tiles.findIndex((c, i) => c === res.letter && !kept.includes(i))
        return cell < 0 ? x : { ...x, pick: [...kept, cell], hints: res.hintsUsed }
      }),
    )

  const check = () =>
    solo.act("submit", { roundNo: round.roundNo, letters: pick.map((i) => tiles[i]).join("") }, (res) => {
      set((x) => ({
        ...x,
        lives: res.lives,
        score: res.score,
        combo: res.combo,
        best: Math.max(x.best, res.combo),
        result: res,
        log: [...x.log, { word: res.word, meaning: round.meaningVi, ok: res.correct }],
      }))
      if (res.status !== "playing") solo.finish(res, { game: "spell", win: res.status === "won", score: res.score })
    })

  const next = () =>
    set((x) =>
      x.result.status === "playing"
        ? { ...x, round: x.result.nextRound, pick: [], hints: 0, result: null }
        : { ...x, end: x.result },
    )

  const lives = (
    <span className="g-tag shrink-0 gap-0.5" aria-label={fmt(t.lives, { n: game.lives })}>
      {Array.from({ length: 3 }, (_, i) => (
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

  if (game.end) {
    const right = game.log.filter((x) => x.ok).length
    return (
      <MinigameShell name={t.name} saved extra={lives}>
        <section className="g-card p-5 text-center" aria-labelledby="sp-end">
          <h2 id="sp-end" className="g-display text-2xl font-extrabold">
            {game.end.status === "won" ? t.win : t.lose}
          </h2>
          <dl className="mt-4 grid grid-cols-4 gap-2">
            {[
              [t.score, game.score],
              [t.right, `${right}/${game.log.length}`],
              [t.streakBest, game.best],
              ["XP", `+${game.end.reward?.xp || 0}`],
            ].map(([k, v]) => (
              <div key={k} className="rounded-xl bg-[var(--g-chip)] p-2">
                <dt className="text-xs text-[var(--g-muted)]">{k}</dt>
                <dd className="g-display text-xl font-extrabold tabular-nums">{v}</dd>
              </div>
            ))}
          </dl>
          <p className="mt-2 text-sm text-[var(--g-muted)]">{fmt(t.top, { n: Math.max(top, game.score) })}</p>
          <ul className="mt-4 grid grid-cols-2 gap-2 text-left">
            {game.log.map(({ word, meaning, ok }) => (
              <li key={word}>
                <button
                  type="button"
                  onClick={() => speak(word)}
                  className={`w-full rounded-xl border-2 p-2 ${ok ? "border-[var(--g-ok)]" : "border-[var(--g-red)]"}`}
                >
                  <b lang={lang}>{word}</b>
                  <span className="block text-xs text-[var(--g-muted)]">{meaning}</span>
                  <span className="sr-only">{ok ? t.legendOk : t.legendNo}</span>
                </button>
              </li>
            ))}
          </ul>
          <button type="button" className="g-btn is-gold mt-5 w-full" onClick={() => solo.restart()}>
            {t.again}
          </button>
        </section>
      </MinigameShell>
    )
  }

  return (
    <MinigameShell name={t.name} saved extra={session && lives}>
      <SoloStart solo={solo} onLocal={onLocal} />
      {round && (
        <>
          <div className="flex justify-between text-sm font-bold tabular-nums">
            <span>{fmt(t.progress, { n: round.roundNo, total: session.totalRounds })}</span>
            <span>
              {fmt(t.points, { n: game.score })}
              {game.combo > 1 && ` · ${fmt(t.streak, { n: game.combo })}`}
            </span>
          </div>
          <div className="g-bar" aria-hidden="true">
            <i style={{ width: `${((round.roundNo - 1) / session.totalRounds) * 100}%` }} />
          </div>

          <div className="g-card p-4 text-center">
            <p className="font-bold">{s.spellPrompt}</p>
            <p className="mt-1 text-lg">{round.meaningVi}</p>
            <button
              type="button"
              className="g-btn is-ghost mt-3 w-full"
              onClick={hint}
              disabled={Boolean(result) || solo.busy || hints >= round.wordLength - 1}
            >
              <Lightbulb size={18} aria-hidden="true" />
              {s.spellHint}
            </button>
          </div>

          <ol className="flex flex-wrap justify-center gap-1.5" aria-label={t.slots} lang={lang}>
            {Array.from({ length: round.wordLength }, (_, i) => {
              const c = pick[i] !== undefined ? tiles[pick[i]] : ""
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
              className={`g-card p-4 text-center ${result.correct ? "border-[var(--g-ok)]" : "border-[var(--g-red)]"}`}
            >
              <p className="font-extrabold">{result.correct ? fmt(t.ok, { n: result.points }) : t.no}</p>
              <p className="mt-1 text-lg" lang={lang}>
                {result.word}
              </p>
              <button type="button" className="g-btn mt-3 w-full" onClick={next} data-autofocus>
                {result.status === "playing" ? t.next : t.seeResult}
              </button>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-4 gap-2 sm:grid-cols-5" lang={lang} role="group" aria-label={t.tray}>
                {tiles.map((c, i) => (
                  <button
                    key={i}
                    type="button"
                    onClick={() => add(i)}
                    disabled={pick.includes(i)}
                    className="g-hex h-14 text-xl font-extrabold disabled:opacity-30"
                  >
                    {show(c)}
                  </button>
                ))}
              </div>
              <div className="grid grid-cols-2 gap-2">
                <button type="button" className="g-btn is-ghost" onClick={erase} disabled={pick.length <= hints}>
                  <Delete size={18} aria-hidden="true" />
                  {t.erase}
                </button>
                <button
                  type="button"
                  className="g-btn"
                  onClick={check}
                  disabled={pick.length !== round.wordLength || solo.busy}
                  aria-busy={solo.busy}
                >
                  {t.check}
                </button>
              </div>
            </>
          )}
        </>
      )}
      <SoloActError solo={solo} onNewGame={() => solo.restart()} />
    </MinigameShell>
  )
}

export default ServerSpellGame

import React, { useEffect, useRef, useState } from "react"
import { useParams } from "react-router-dom"
import { Check, Eraser, Eye, Plus, Trash2, Undo2, Volume2 } from "lucide-react"
import { fmt } from "../i18n"
import useCatGameText from "../hooks/useCatGameText"
import { useSpeak } from "../hooks/useSpeech"
import useCatGameDispatch from "../context/useCatGameDispatch"
import {
  DRAW_GAME,
  drawReading,
  drawWord,
  drawXp,
  firstHint,
  guessPoints,
  hintLevel,
  pickDrawWords,
} from "../utils/drawGame"
import MinigameShell from "../components/minigame/MinigameShell"
import DrawCanvas from "../components/minigame/DrawCanvas"
import useTicker from "../hooks/useTicker"

const Chips = ({ label, values, value, onPick, format }) => (
  <fieldset>
    <legend className="font-bold">{label}</legend>
    <div className="mt-2 flex flex-wrap gap-2">
      {values.map((v) => (
        <button
          key={v}
          type="button"
          aria-pressed={value === v}
          onClick={() => onPick(v)}
          className={`g-chipbtn ${value === v ? "is-on" : ""}`}
        >
          {format(v)}
        </button>
      ))}
    </div>
  </fieldset>
)

/**
 * /:lang/game/play/minigame/draw — Minigame 6 (prototype: vDraw trong 212-doan-hinh.js), chế độ cả nhóm chung một máy:
 * lần lượt từng người vẽ một từ bí mật, những người khác hô to đáp án; người vẽ bấm chọn ai đoán đúng.
 * Không port: chế độ "Vẽ cho Miu đoán" (cần AI nhìn tranh của host prototype, client chưa có).
 */
const DrawGamePage = () => {
  const { lang } = useParams()
  const g = useCatGameText()
  const t = g.minigame.draw
  const dispatch = useCatGameDispatch()
  const speak = useSpeak(lang)
  const [setup, setSetup] = useState(() => ({
    players: [t.you, fmt(t.player, { n: 2 }), fmt(t.player, { n: 3 })],
    rounds: 1,
    seconds: 80,
  }))
  const [game, setGame] = useState(null)
  const [pen, setPen] = useState({ color: DRAW_GAME.colors[0], size: 8, eraser: false })
  const [now, setNow] = useState(() => Date.now())
  const [peek, setPeek] = useState(false)
  const [who, setWho] = useState(false)
  const canvas = useRef(null)
  const reported = useRef(null)

  const drawing = game?.step === "draw"
  const leftMs = drawing ? Math.max(0, game.endsAt - now) : 0
  const leftFrac = drawing ? leftMs / (game.seconds * 1000) : 0
  const hint = drawing ? hintLevel(leftFrac) : 0

  const start = () => {
    setGame({
      id: Date.now(),
      players: setup.players.map((n, i) => ({
        name: n.trim() || fmt(t.player, { n: i + 1 }),
        score: 0,
        color: DRAW_GAME.players[i % DRAW_GAME.players.length],
      })),
      rounds: setup.rounds,
      seconds: setup.seconds,
      round: 1,
      turn: 0,
      used: [],
      gallery: [],
      step: "pass",
    })
  }

  const choose = (w) => {
    setNow(Date.now())
    setPeek(false)
    setWho(false)
    setGame({ ...game, word: w, used: [...game.used, w.en], step: "draw", endsAt: Date.now() + game.seconds * 1000 })
  }

  const reveal = (guesser) => {
    const img = canvas.current?.snapshot() || ""
    const players = game.players.map((p, i) => {
      if (guesser === null) return p
      if (i === guesser) return { ...p, score: p.score + guessPoints(leftFrac) }
      if (i === game.turn) return { ...p, score: p.score + DRAW_GAME.drawer }
      return p
    })
    setGame({
      ...game,
      players,
      step: "reveal",
      last: guesser === null ? null : { name: game.players[guesser].name, pts: guessPoints(leftFrac) },
      gallery: [...game.gallery, { img, word: game.word, by: game.players[game.turn].name, ok: guesser !== null }],
    })
    speak(drawWord(game.word, lang))
  }

  // Đồng hồ vẽ; hết giờ mà chưa ai đoán đúng thì lật đáp án.
  useTicker(drawing, 250, (t0) => {
    setNow(t0)
    if (t0 >= game.endsAt) reveal(null)
  })

  const next = () => {
    let { turn, round } = game
    turn += 1
    if (turn >= game.players.length) {
      turn = 0
      round += 1
    }
    if (round > game.rounds) setGame({ ...game, step: "end" })
    else setGame({ ...game, turn, round, step: "pass" })
  }

  useEffect(() => {
    if (game?.step !== "end" || reported.current === game.id) return
    reported.current = game.id
    dispatch({ type: "minigameFinished", game: "draw", lang, win: false, xp: drawXp(game.gallery), score: 0 })
  }, [game, dispatch, lang])

  const roundTag = game && game.step !== "end" && (
    <span className="g-tag shrink-0">{fmt(t.round, { n: Math.min(game.round, game.rounds), total: game.rounds })}</span>
  )

  if (!game) {
    return (
      <MinigameShell name={t.name} width="max-w-2xl">
        <section className="g-card flex flex-col gap-4 p-4">
          <p className="text-sm">{fmt(t.intro, { lang: g.langNames[lang] })}</p>
          <h2 className="font-bold">{fmt(t.players, { n: setup.players.length, max: DRAW_GAME.maxPlayers })}</h2>
          <ul className="flex flex-col gap-2">
            {setup.players.map((n, i) => (
              <li key={i} className="flex items-center gap-2">
                <span
                  className="size-4 shrink-0 rounded-full"
                  style={{ background: DRAW_GAME.players[i] }}
                  aria-hidden="true"
                />
                <input
                  value={n}
                  maxLength={14}
                  onChange={(e) =>
                    setSetup({ ...setup, players: setup.players.map((x, j) => (j === i ? e.target.value : x)) })
                  }
                  aria-label={fmt(t.playerName, { n: i + 1 })}
                  className="min-w-0 flex-1 rounded-xl border-2 border-[var(--g-line)] bg-[var(--g-card)] px-3 py-1.5"
                />
                {setup.players.length > 2 && (
                  <button
                    type="button"
                    onClick={() => setSetup({ ...setup, players: setup.players.filter((_, j) => j !== i) })}
                    aria-label={fmt(t.remove, { name: n })}
                    className="flex size-9 items-center justify-center rounded-full text-[var(--g-muted)] hover:bg-[var(--g-chip)]"
                  >
                    <Trash2 size={18} aria-hidden="true" />
                  </button>
                )}
              </li>
            ))}
          </ul>
          <button
            type="button"
            className="g-btn is-ghost is-small"
            disabled={setup.players.length >= DRAW_GAME.maxPlayers}
            onClick={() =>
              setSetup({ ...setup, players: [...setup.players, fmt(t.player, { n: setup.players.length + 1 })] })
            }
          >
            <Plus size={16} aria-hidden="true" />
            {t.addPlayer}
          </button>
          <Chips
            label={t.roundsLabel}
            values={DRAW_GAME.rounds}
            value={setup.rounds}
            onPick={(n) => setSetup({ ...setup, rounds: n })}
            format={(n) => fmt(t.roundsN, { n })}
          />
          <Chips
            label={t.secondsLabel}
            values={DRAW_GAME.seconds}
            value={setup.seconds}
            onPick={(n) => setSetup({ ...setup, seconds: n })}
            format={(n) => fmt(t.secondsN, { n })}
          />
          <div>
            <h2 className="font-bold">{t.rulesTitle}</h2>
            <ol className="mt-1 list-decimal pl-5 text-sm">
              {t.rules.map((r) => (
                <li key={r}>{fmt(r, { lang: g.langNames[lang] })}</li>
              ))}
            </ol>
          </div>
        </section>
        <button type="button" className="g-btn is-gold" onClick={start}>
          {t.start}
        </button>
      </MinigameShell>
    )
  }

  const drawer = game.players[game.turn]

  if (game.step === "pass") {
    return (
      <MinigameShell name={t.name} width="max-w-2xl" extra={roundTag}>
        <section className="g-card p-6 text-center">
          <span
            className="mx-auto flex size-16 items-center justify-center rounded-full text-2xl font-extrabold text-white"
            style={{ background: drawer.color }}
            aria-hidden="true"
          >
            {[...drawer.name][0]?.toUpperCase()}
          </span>
          <h2 className="g-display mt-3 text-2xl font-extrabold">{fmt(t.turnOf, { name: drawer.name })}</h2>
          <p className="mt-1 text-sm text-[var(--g-muted)]">{fmt(t.passTo, { name: drawer.name })}</p>
          <button
            type="button"
            className="g-btn mt-4 w-full"
            onClick={() => setGame({ ...game, step: "pick", picks: pickDrawWords(game.used) })}
          >
            {fmt(t.ready, { name: drawer.name })}
          </button>
        </section>
      </MinigameShell>
    )
  }

  if (game.step === "pick") {
    return (
      <MinigameShell name={t.name} width="max-w-2xl" extra={roundTag}>
        <p className="text-center text-sm text-[var(--g-muted)]">{t.pickNote}</p>
        <ul className="grid gap-2 sm:grid-cols-3">
          {game.picks.map((w) => (
            <li key={w.en} className="g-card flex flex-col items-center gap-1 p-4 text-center">
              <b className="text-2xl" lang={lang}>
                {drawWord(w, lang)}
              </b>
              {drawReading(w, lang) && <span className="text-sm text-[var(--g-muted)]">{drawReading(w, lang)}</span>}
              <span className="text-sm">{w.vi}</span>
              <div className="mt-2 flex gap-2">
                <button
                  type="button"
                  className="g-btn is-ghost is-small"
                  onClick={() => speak(drawWord(w, lang))}
                  aria-label={fmt(t.listenTo, { w: drawWord(w, lang) })}
                >
                  <Volume2 size={16} aria-hidden="true" />
                </button>
                <button type="button" className="g-btn is-small" onClick={() => choose(w)}>
                  {t.drawThis}
                </button>
              </div>
            </li>
          ))}
        </ul>
        <button
          type="button"
          className="text-sm font-semibold text-[var(--g-acc)] underline"
          onClick={() => setGame({ ...game, picks: pickDrawWords(game.used) })}
        >
          {t.reroll}
        </button>
      </MinigameShell>
    )
  }

  if (game.step === "draw") {
    const word = drawWord(game.word, lang)
    return (
      <MinigameShell name={fmt(t.drawing, { name: drawer.name })} width="max-w-2xl" extra={roundTag}>
        <div className="flex items-center justify-between gap-3">
          <div aria-live="polite">
            <p
              className="flex gap-1"
              aria-label={fmt(t.length, { n: [...word].filter((c) => c !== " ").length })}
              lang={lang}
            >
              {[...word].map((c, i) =>
                c === " " ? (
                  <span key={i} className="w-3" />
                ) : (
                  <span
                    key={i}
                    className="flex h-8 w-6 items-end justify-center border-b-2 border-[var(--g-ink)] font-bold"
                  >
                    {hint >= 1 && i === 0 && lang !== "zh" ? c.toUpperCase() : ""}
                  </span>
                ),
              )}
            </p>
            <p className="mt-1 text-xs text-[var(--g-muted)]">
              {fmt(t.length, { n: [...word].filter((c) => c !== " ").length })}
              {hint >= 1 && ` · ${fmt(t.starts, { c: firstHint(game.word, lang) })}`}
              {hint >= 2 && ` · ${fmt(t.meaning, { m: game.word.vi })}`}
            </p>
          </div>
          <span
            className="g-display text-3xl font-extrabold tabular-nums"
            aria-label={fmt(t.secondsLeft, { n: Math.ceil(leftMs / 1000) })}
          >
            {Math.ceil(leftMs / 1000)}
          </span>
        </div>
        <div className="g-bar" aria-hidden="true">
          <i style={{ width: `${leftFrac * 100}%` }} />
        </div>
        <div className="relative">
          <DrawCanvas ref={canvas} color={pen.color} size={pen.size} eraser={pen.eraser} label={t.canvas} />
          <button
            type="button"
            className="absolute right-2 top-2 flex items-center gap-1 rounded-full bg-black/60 px-3 py-1 text-sm text-white"
            onClick={() => setPeek(!peek)}
          >
            <Eye size={14} aria-hidden="true" />
            {peek ? word : t.myWord}
          </button>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap gap-1.5" role="group" aria-label={t.colors}>
            {DRAW_GAME.colors.map((c, i) => (
              <button
                key={c}
                type="button"
                aria-label={t.colorNames[i]}
                aria-pressed={!pen.eraser && pen.color === c}
                onClick={() => setPen({ ...pen, color: c, eraser: false })}
                className={`size-8 rounded-full border-2 ${!pen.eraser && pen.color === c ? "border-[var(--g-ink)] ring-2 ring-[var(--g-gold)]" : "border-white"}`}
                style={{ background: c }}
              />
            ))}
          </div>
          <div className="flex gap-1.5" role="group" aria-label={t.tools}>
            {DRAW_GAME.sizes.map((z) => (
              <button
                key={z}
                type="button"
                aria-label={fmt(t.size, { n: z })}
                aria-pressed={pen.size === z}
                onClick={() => setPen({ ...pen, size: z })}
                className={`flex size-9 items-center justify-center rounded-xl border-2 ${pen.size === z ? "border-[var(--g-ink)]" : "border-[var(--g-line)]"}`}
              >
                <i
                  className="block rounded-full bg-[var(--g-ink)]"
                  style={{ width: z / 1.5 + 2, height: z / 1.5 + 2 }}
                />
              </button>
            ))}
            <button
              type="button"
              aria-label={t.eraser}
              aria-pressed={pen.eraser}
              onClick={() => setPen({ ...pen, eraser: !pen.eraser })}
              className={`flex size-9 items-center justify-center rounded-xl border-2 ${pen.eraser ? "border-[var(--g-ink)]" : "border-[var(--g-line)]"}`}
            >
              <Eraser size={18} aria-hidden="true" />
            </button>
            <button
              type="button"
              aria-label={t.undo}
              onClick={() => canvas.current?.undo()}
              className="flex size-9 items-center justify-center rounded-xl border-2 border-[var(--g-line)]"
            >
              <Undo2 size={18} aria-hidden="true" />
            </button>
            <button
              type="button"
              aria-label={t.clear}
              onClick={() => canvas.current?.clear()}
              className="flex size-9 items-center justify-center rounded-xl border-2 border-[var(--g-line)]"
            >
              <Trash2 size={18} aria-hidden="true" />
            </button>
          </div>
        </div>
        {who ? (
          <div className="g-card p-3" role="group" aria-label={t.whoGuessed}>
            <p className="font-bold">{t.whoGuessed}</p>
            <div className="mt-2 flex flex-wrap gap-2">
              {game.players.map((p, i) =>
                i === game.turn ? null : (
                  <button
                    key={i}
                    type="button"
                    className="g-chipbtn"
                    style={{ borderColor: p.color }}
                    onClick={() => reveal(i)}
                  >
                    {p.name}
                  </button>
                ),
              )}
            </div>
            <button type="button" className="mt-2 text-sm underline" onClick={() => setWho(false)}>
              {t.cancel}
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-2">
            <button type="button" className="g-btn is-ghost" onClick={() => reveal(null)}>
              {t.skip}
            </button>
            <button type="button" className="g-btn" onClick={() => setWho(true)}>
              <Check size={18} aria-hidden="true" />
              {t.someoneGot}
            </button>
          </div>
        )}
      </MinigameShell>
    )
  }

  const scores = (
    <ol className="flex flex-wrap justify-center gap-2" aria-label={t.scores}>
      {[...game.players]
        .sort((a, b) => b.score - a.score)
        .map((p) => (
          <li key={p.name + p.color} className="rounded-xl border-2 px-3 py-1 text-sm" style={{ borderColor: p.color }}>
            <b>{p.name}</b> <span className="tabular-nums">{p.score}</span>
          </li>
        ))}
    </ol>
  )

  if (game.step === "reveal") {
    const shot = game.gallery[game.gallery.length - 1]
    return (
      <MinigameShell name={t.name} width="max-w-2xl" extra={roundTag}>
        <section className="g-card p-5 text-center">
          {shot.img && (
            <img
              src={shot.img}
              alt={fmt(t.drawingOf, { name: shot.by })}
              className="mx-auto w-full max-w-sm rounded-xl border-2 border-[var(--g-line)]"
            />
          )}
          <p className="mt-3 text-sm text-[var(--g-muted)]">{t.answer}</p>
          <p className="g-display text-3xl font-extrabold" lang={lang}>
            {drawWord(game.word, lang)}
          </p>
          {drawReading(game.word, lang) && <p className="text-[var(--g-muted)]">{drawReading(game.word, lang)}</p>}
          <p>{game.word.vi}</p>
          <p className="mt-2 font-bold">
            {game.last
              ? fmt(t.got, { name: game.last.name, n: game.last.pts, drawer: drawer.name, d: DRAW_GAME.drawer })
              : t.nobody}
          </p>
          <div className="mt-3">{scores}</div>
          <button type="button" className="g-btn mt-4 w-full" onClick={next}>
            {t.next}
          </button>
        </section>
      </MinigameShell>
    )
  }

  const xp = drawXp(game.gallery)
  return (
    <MinigameShell name={t.name} width="max-w-2xl">
      <section className="g-card p-5 text-center" aria-labelledby="dg-end">
        <h2 id="dg-end" className="g-display text-2xl font-extrabold">
          {t.end}
        </h2>
        <div className="mt-3">{scores}</div>
        <p className="mt-2 text-sm">+{xp} XP</p>
        <ul className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3" aria-label={t.gallery}>
          {game.gallery.map((x, i) => (
            <li
              key={i}
              className={`rounded-xl border-2 p-1 ${x.ok ? "border-[var(--g-ok)]" : "border-[var(--g-line)]"}`}
            >
              {x.img && <img src={x.img} alt={fmt(t.drawingOf, { name: x.by })} className="w-full rounded-lg" />}
              <b className="block text-sm" lang={lang}>
                {drawWord(x.word, lang)}
              </b>
              <small className="text-[var(--g-muted)]">{x.by}</small>
            </li>
          ))}
        </ul>
        <div className="mt-4 grid grid-cols-2 gap-2">
          <button type="button" className="g-btn is-ghost" onClick={() => setGame(null)}>
            {t.changePlayers}
          </button>
          <button type="button" className="g-btn is-gold" onClick={start}>
            {t.again}
          </button>
        </div>
      </section>
    </MinigameShell>
  )
}

export default DrawGamePage

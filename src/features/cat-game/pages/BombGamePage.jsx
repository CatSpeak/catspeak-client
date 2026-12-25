import React, { useEffect, useMemo, useRef, useState } from "react"
import { useParams } from "react-router-dom"
import { Bomb, Bot, Heart, Plus, Send, Trash2, User } from "lucide-react"
import { fmt } from "../i18n"
import useCatGameText from "../hooks/useCatGameText"
import useLessonLookup from "../hooks/useLessonLookup"
import useCatGameDispatch from "../context/useCatGameDispatch"
import { BOMB_GAME, bombDict, bombFuse, bombXp, findBombWord } from "../utils/bombGame"
import MinigameShell from "../components/minigame/MinigameShell"
import useTicker from "../hooks/useTicker"

const pickOne = (arr) => arr[Math.floor(Math.random() * arr.length)]

/**
 * /:lang/game/play/minigame/bomb — Minigame 4 (prototype: vBomb trong 221-bomb.js). Chơi chung một thiết bị:
 * thêm người (chuyền tay) hoặc mèo máy, chọn số mạng, rồi lần lượt gõ từ chứa cụm chữ trên bom.
 * Không port: mời bạn bè online (frInvBtn, chờ BE).
 */
const BombGamePage = () => {
  const { lang } = useParams()
  const g = useCatGameText()
  const t = g.minigame.bomb
  const dispatch = useCatGameDispatch()
  const { unitsOf } = useLessonLookup(lang)
  const { d: dict, fragments } = useMemo(() => bombDict(lang, unitsOf), [lang, unitsOf])
  const [setup, setSetup] = useState(() => ({
    lives: 2,
    players: [
      { name: t.you, bot: false },
      { name: t.bots[0], bot: true },
      { name: t.bots[1], bot: true },
    ],
  }))
  const [game, setGame] = useState(null)
  const [text, setText] = useState("")
  const [now, setNow] = useState(() => Date.now())
  const inputRef = useRef(null)
  const reported = useRef(null)

  const cur = game?.players[game.turn]
  const elapsed = game ? now - game.lit : 0

  const nextTurn = (players, from) => {
    let i = from
    do i = (i + 1) % players.length
    while (players[i].lives <= 0)
    return i
  }
  const newBomb = () => ({ frag: pickOne(fragments), lit: Date.now(), fuse: bombFuse() })

  const start = () => {
    const players = setup.players.map((p, i) => ({
      ...p,
      name: p.name.trim() || fmt(t.player, { n: i + 1 }),
      lives: setup.lives,
      words: 0,
      color: BOMB_GAME.colors[i % BOMB_GAME.colors.length],
      me: i === 0 && !p.bot,
    }))
    setGame({ id: Date.now(), players, turn: 0, used: [], log: [], msg: "", end: false, ...newBomb() })
    setText("")
    setNow(Date.now())
  }

  // Đồng hồ ngòi nổ.
  // Đồng hồ ngòi nổ; hết ngòi thì bom nổ trong tay người đang giữ.
  useTicker(Boolean(game && !game.end), 100, (t0) => {
    setNow(t0)
    if (t0 - game.lit < game.fuse) return
    const players = game.players.map((p, i) => (i === game.turn ? { ...p, lives: p.lives - 1 } : p))
    const loser = players[game.turn]
    const examples = dict
      .filter((e) => e.s.includes(game.frag) && !game.used.includes(e.w))
      .slice(0, 3)
      .map((e) => e.w)
    let msg = fmt(t.boom, { name: loser.name })
    if (examples.length) msg += ` ${fmt(t.examples, { list: examples.join(", ") })}`
    if (loser.lives <= 0) msg += ` ${fmt(t.out, { name: loser.name })}`
    const alive = players.filter((p) => p.lives > 0)
    if (alive.length <= 1) setGame({ ...game, players, msg, end: true, winner: alive[0] || null })
    else setGame({ ...game, players, msg, turn: nextTurn(players, game.turn), boom: t0, ...newBomb() })
  })

  const accept = (e) => {
    const players = game.players.map((p, i) => (i === game.turn ? { ...p, words: p.words + 1 } : p))
    const p = players[game.turn]
    const rest = game.fuse - (Date.now() - game.lit)
    setGame({
      ...game,
      players,
      used: [...game.used, e.w],
      log: [
        { w: e.w, r: e.r || (lang === "ja" && e.k !== e.w ? e.k : ""), m: e.m, color: p.color, name: p.name },
        ...game.log,
      ].slice(0, 6),
      msg: "",
      turn: nextTurn(players, game.turn),
      frag: pickOne(fragments),
      // Lượt sau luôn còn ít nhất 2,5 giây.
      fuse: rest < BOMB_GAME.minLeftAfterWord ? game.fuse + BOMB_GAME.minLeftAfterWord - rest : game.fuse,
    })
    setText("")
  }

  // Lượt của mèo máy.
  useEffect(() => {
    if (!game || game.end || !cur?.bot) return undefined
    const wait = BOMB_GAME.botWaitMin + Math.random() * (BOMB_GAME.botWaitMax - BOMB_GAME.botWaitMin)
    const id = setTimeout(() => {
      const cands = dict.filter((e) => e.s.includes(game.frag) && !game.used.includes(e.w))
      if (cands.length && Math.random() < BOMB_GAME.botSkill) accept(pickOne(cands))
      else setGame((g0) => ({ ...g0, msg: fmt(t.stuck, { name: cur.name }) }))
    }, wait)
    return () => clearTimeout(id)
  }, [game?.id, game?.turn, game?.frag, game?.end]) // eslint-disable-line react-hooks/exhaustive-deps

  const humanTurn = Boolean(game && !game.end && cur && !cur.bot)
  const turnKey = game ? `${game.id}-${game.turn}` : ""
  useEffect(() => {
    if (humanTurn) inputRef.current?.focus()
  }, [humanTurn, turnKey])

  // Hết ván: ghi kết quả cho người chơi chính (người đầu tiên, nếu không phải mèo máy).
  useEffect(() => {
    if (!game?.end || reported.current === game.id) return
    reported.current = game.id
    const me = game.players.find((p) => p.me)
    if (!me) return
    const won = Boolean(game.winner?.me)
    const xp = bombXp(won, me.words)
    dispatch({ type: "minigameFinished", game: "bomb", lang, win: won, xp, score: me.words })
  }, [game, dispatch, lang])

  const send = (e) => {
    e.preventDefault()
    if (!game || game.end || cur.bot || !text.trim()) return
    const x = findBombWord(lang, dict, text, game.frag)
    if (!x) return setGame({ ...game, msg: fmt(t.unknown, { w: text.trim() }) })
    if (!x.s.includes(game.frag) && !x.w.includes(game.frag))
      return setGame({ ...game, msg: fmt(t.noFrag, { w: text.trim(), f: game.frag }) })
    if (game.used.includes(x.w)) return setGame({ ...game, msg: fmt(t.used, { w: x.w }) })
    accept(x)
  }

  const setPlayer = (i, patch) =>
    setSetup((s) => ({ ...s, players: s.players.map((p, j) => (j === i ? { ...p, ...patch } : p)) }))
  const addPlayer = (bot) =>
    setSetup((s) => ({
      ...s,
      players: [
        ...s.players,
        {
          name: bot
            ? t.bots[s.players.filter((p) => p.bot).length % t.bots.length]
            : fmt(t.player, { n: s.players.length + 1 }),
          bot,
        },
      ],
    }))

  if (!game) {
    return (
      <MinigameShell name={t.name}>
        <section className="g-card flex items-center gap-3 p-4">
          <Bomb size={40} className="shrink-0" aria-hidden="true" />
          <p className="text-sm">{t.intro}</p>
        </section>
        <section className="g-card flex flex-col gap-3 p-4" aria-labelledby="bp-players">
          <h2 id="bp-players" className="font-bold">
            {fmt(t.players, { n: setup.players.length, max: BOMB_GAME.maxPlayers })}
          </h2>
          <ul className="flex flex-col gap-2">
            {setup.players.map((p, i) => (
              <li key={i} className="flex items-center gap-2">
                <span
                  className="flex size-9 shrink-0 items-center justify-center rounded-full text-white"
                  style={{ background: BOMB_GAME.colors[i % BOMB_GAME.colors.length] }}
                  aria-hidden="true"
                >
                  {p.bot ? <Bot size={18} /> : <User size={18} />}
                </span>
                {p.bot ? (
                  <span className="flex-1">
                    <b>{p.name}</b> <small className="text-[var(--g-muted)]">{t.botLabel}</small>
                  </span>
                ) : (
                  <input
                    value={p.name}
                    maxLength={14}
                    onChange={(e) => setPlayer(i, { name: e.target.value })}
                    aria-label={fmt(t.playerName, { n: i + 1 })}
                    className="min-w-0 flex-1 rounded-xl border-2 border-[var(--g-line)] bg-[var(--g-card)] px-3 py-1.5"
                  />
                )}
                {i > 0 && (
                  <button
                    type="button"
                    onClick={() => setSetup((s) => ({ ...s, players: s.players.filter((_, j) => j !== i) }))}
                    aria-label={fmt(t.remove, { name: p.name })}
                    className="flex size-9 items-center justify-center rounded-full text-[var(--g-muted)] hover:bg-[var(--g-chip)]"
                  >
                    <Trash2 size={18} aria-hidden="true" />
                  </button>
                )}
              </li>
            ))}
          </ul>
          <div className="grid grid-cols-2 gap-2">
            {[false, true].map((bot) => (
              <button
                key={String(bot)}
                type="button"
                className="g-btn is-ghost is-small"
                onClick={() => addPlayer(bot)}
                disabled={setup.players.length >= BOMB_GAME.maxPlayers}
              >
                <Plus size={16} aria-hidden="true" />
                {bot ? t.addBot : t.addHuman}
              </button>
            ))}
          </div>
          <fieldset>
            <legend className="font-bold">{t.livesLabel}</legend>
            <div className="mt-2 flex gap-2">
              {[1, 2, 3].map((n) => (
                <button
                  key={n}
                  type="button"
                  aria-pressed={setup.lives === n}
                  onClick={() => setSetup((s) => ({ ...s, lives: n }))}
                  className={`g-chipbtn ${setup.lives === n ? "is-on" : ""}`}
                >
                  {fmt(t.livesN, { n })}
                </button>
              ))}
            </div>
          </fieldset>
          <p className="text-sm text-[var(--g-muted)]">{t.example[lang]}</p>
        </section>
        <button type="button" className="g-btn is-gold" onClick={start} disabled={setup.players.length < 2}>
          {t.start}
        </button>
      </MinigameShell>
    )
  }

  const fusePct = Math.min(1, elapsed / game.fuse)
  const extra = <span className="g-tag shrink-0 tabular-nums">{fmt(t.wordCount, { n: game.used.length })}</span>

  if (game.end) {
    const me = game.players.find((p) => p.me)
    const rank = [...game.players].sort((a, b) => b.lives - a.lives || b.words - a.words)
    return (
      <MinigameShell name={t.name} extra={extra}>
        <section className="g-card p-5 text-center" aria-labelledby="bp-end">
          <h2 id="bp-end" className="g-display text-2xl font-extrabold">
            {game.winner ? fmt(t.survived, { name: game.winner.name }) : t.draw}
          </h2>
          {game.msg && <p className="mt-1 text-sm text-[var(--g-muted)]">{game.msg}</p>}
          <ol className="mt-4 flex flex-col gap-2 text-left">
            {rank.map((p) => (
              <li
                key={p.name + p.color}
                className="flex items-center gap-2 rounded-xl border-2 p-2"
                style={{ borderColor: p.color }}
              >
                <b className="flex-1">{p.name}</b>
                <span className="text-sm">{fmt(t.words, { n: p.words })}</span>
                <span
                  className="text-sm text-[var(--g-red)]"
                  aria-label={fmt(t.livesLeft, { n: Math.max(0, p.lives) })}
                >
                  {"♥".repeat(Math.max(0, p.lives))}
                </span>
              </li>
            ))}
          </ol>
          {me && <p className="mt-2 text-sm">+{bombXp(Boolean(game.winner?.me), me.words)} XP</p>}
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

  return (
    <MinigameShell name={t.name} extra={extra}>
      <ul className="flex flex-wrap justify-center gap-2" aria-label={t.seats}>
        {game.players.map((p, i) => (
          <li
            key={i}
            className={`flex items-center gap-1.5 rounded-full border-2 px-3 py-1 text-sm ${
              i === game.turn ? "font-extrabold" : ""
            } ${p.lives <= 0 ? "opacity-40" : ""}`}
            style={{ borderColor: p.color, background: i === game.turn ? "var(--g-chip)" : undefined }}
            aria-current={i === game.turn ? "true" : undefined}
          >
            {p.bot ? <Bot size={14} aria-hidden="true" /> : <User size={14} aria-hidden="true" />}
            {p.name}
            <span className="flex" aria-label={fmt(t.livesLeft, { n: Math.max(0, p.lives) })}>
              {Array.from({ length: setup.lives }, (_, k) => (
                <Heart
                  key={k}
                  size={12}
                  fill="currentColor"
                  className={k < p.lives ? "text-[var(--g-red)]" : "text-[var(--g-line)]"}
                  aria-hidden="true"
                />
              ))}
            </span>
          </li>
        ))}
      </ul>

      <div className={`g-bomb mx-auto ${now - (game.boom || 0) < 700 ? "is-boom" : ""}`} style={{ "--p": fusePct }}>
        <Bomb size={96} strokeWidth={1.5} aria-hidden="true" />
        <span className="g-display text-3xl font-extrabold" lang={lang}>
          {game.frag}
        </span>
      </div>
      <div
        className="g-bar is-food"
        role="progressbar"
        aria-label={t.fuse}
        aria-valuenow={Math.round(fusePct * 100)}
        aria-valuemin={0}
        aria-valuemax={100}
      >
        <i style={{ width: `${fusePct * 100}%` }} />
      </div>

      <p role="status" className="min-h-6 text-center text-sm">
        {game.msg || (
          <>
            {fmt(t.turnOf, { name: cur.name })} <b lang={lang}>“{game.frag}”</b>
          </>
        )}
      </p>

      {cur.bot ? (
        <p className="text-center font-bold">{fmt(t.thinking, { name: cur.name })}</p>
      ) : (
        <form onSubmit={send} className="flex gap-2">
          <input
            ref={inputRef}
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder={fmt(t.placeholder, { name: cur.name, f: game.frag })}
            aria-label={fmt(t.placeholder, { name: cur.name, f: game.frag })}
            autoComplete="off"
            autoCapitalize="off"
            spellCheck="false"
            lang={lang}
            className="min-w-0 flex-1 rounded-xl border-2 border-[var(--g-line)] bg-[var(--g-card)] px-3 py-2 text-lg"
          />
          <button type="submit" className="g-btn is-small" aria-label={t.send}>
            <Send size={18} aria-hidden="true" />
          </button>
        </form>
      )}

      {game.log.length > 0 && (
        <ul className="flex flex-wrap gap-2" aria-label={t.logLabel}>
          {game.log.map((l, i) => (
            <li key={`${l.w}-${i}`} className="rounded-xl border-2 px-2 py-1 text-sm" style={{ borderColor: l.color }}>
              <b lang={lang}>{l.w}</b>
              {l.r && <small className="ml-1">{l.r}</small>}
              <small className="block text-[var(--g-muted)]">
                {l.m ? `${l.m} · ` : ""}
                {l.name}
              </small>
            </li>
          ))}
        </ul>
      )}
    </MinigameShell>
  )
}

export default BombGamePage

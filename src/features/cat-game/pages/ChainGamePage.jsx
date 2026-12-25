import React, { useCallback, useEffect, useRef, useState } from "react"
import { useParams } from "react-router-dom"
import { Heart, Lightbulb, Send } from "lucide-react"
import { fmt } from "../i18n"
import useCatGameText from "../hooks/useCatGameText"
import { useSpeak } from "../hooks/useSpeech"
import useCatGameState from "../context/useCatGameState"
import useCatGameDispatch from "../context/useCatGameDispatch"
import {
  CHAIN_GAME,
  botWord,
  chainDead,
  chainHead,
  chainKey,
  chainOptions,
  chainPoints,
  chainStartWord,
  chainTail,
  chainXp,
  findChainWord,
} from "../utils/chainGame"
import Cat from "../components/Cat"
import MinigameShell from "../components/minigame/MinigameShell"
import MinigameSource from "../components/minigame/MinigameSource"
import ServerChainGame from "../components/minigame/ServerChainGame"
import useTicker from "../hooks/useTicker"

const newGame = (lang) => {
  const first = chainStartWord(lang)
  return {
    id: Date.now() + Math.random(),
    chain: [{ ...first, by: "cat" }],
    used: new Set([chainKey(lang, first.w)]),
    lives: CHAIN_GAME.lives,
    score: 0,
    combo: 0,
    best: 0,
    links: 0,
    turn: "me",
    startedAt: Date.now(),
    msg: "",
    hint: null,
    end: null,
  }
}

/** Đánh dấu chữ đầu và chữ cuối của từ trong chuỗi (chMark). */
const Marked = ({ w }) => {
  const a = [...w]
  if (a.length < 2) return w
  return (
    <>
      <em className="not-italic text-[var(--g-red)]">{a[0]}</em>
      {a.slice(1, -1).join("")}
      <em className="not-italic text-[var(--g-red)]">{a[a.length - 1]}</em>
    </>
  )
}

/**
 * /:lang/game/play/minigame/chain — Minigame 3, bản không lưu (prototype: vChain trong 069-noi-tu.js): bạn và mèo máy lần lượt
 * nối từ. Gõ từ bắt đầu bằng chữ cuối của từ trước; tiếng Trung gõ chữ Hán hoặc pinyin. Gợi ý cho xem nghĩa
 * của một từ nối được (−5 điểm). Không port: viết tay (cần dịch vụ nhận dạng chữ bên ngoài).
 */
const LocalChainGame = () => {
  const { lang } = useParams()
  const g = useCatGameText()
  const t = g.minigame.chain
  const state = useCatGameState()
  const dispatch = useCatGameDispatch()
  const speak = useSpeak(lang)
  const [game, setGame] = useState(() => newGame(lang))
  const [text, setText] = useState("")
  const [now, setNow] = useState(() => Date.now())
  const listRef = useRef(null)
  const inputRef = useRef(null)
  const last = game.chain[game.chain.length - 1]
  const need = chainTail(lang, last.w)
  const left = Math.max(0, CHAIN_GAME.seconds * 1000 - (now - game.startedAt))
  const top = state.minigames.chain?.[lang]?.top || 0

  // Kết thúc ván: chỉ tính state (hàm này chạy trong setState nên phải thuần); ghi kết quả ở effect bên dưới.
  const finish = useCallback(
    (g0, end) => ({ ...g0, end, xp: chainXp(g0.links, end === "win"), record: g0.links > top }),
    [top],
  )
  const reported = useRef(null)
  useEffect(() => {
    if (!game.end || reported.current === game.id) return
    reported.current = game.id
    dispatch({ type: "minigameFinished", game: "chain", lang, win: game.end === "win", xp: game.xp, score: game.links })
  }, [game, dispatch, lang])

  // Đồng hồ lượt của bạn; hết giờ thì mất 1 mạng và tính lại giờ.
  useTicker(!game.end && game.turn === "me", 200, (t0) => {
    setNow(t0)
    if (t0 - game.startedAt < CHAIN_GAME.seconds * 1000) return
    setGame((g0) => {
      if (g0.end || g0.turn !== "me" || g0.startedAt !== game.startedAt) return g0
      const lives = g0.lives - 1
      const next = { ...g0, lives, combo: 0, msg: t.timeout, startedAt: t0, hint: null }
      return lives <= 0 ? finish(next, "lose") : next
    })
  })

  // Lượt của mèo máy.
  useEffect(() => {
    if (game.end || game.turn !== "cat") return undefined
    const id = setTimeout(
      () => {
        setGame((g0) => {
          const want = chainTail(lang, g0.chain[g0.chain.length - 1].w)
          const x = botWord(lang, g0.used, want)
          if (!x)
            return finish({ ...g0, chain: [...g0.chain, { w: "…", m: t.catStuck, by: "cat", stuck: true }] }, "win")
          const used = new Set(g0.used).add(chainKey(lang, x.w))
          const next = {
            ...g0,
            used,
            chain: [...g0.chain, { ...x, by: "cat" }],
            turn: "me",
            startedAt: Date.now(),
            hint: null,
          }
          const nextNeed = chainTail(lang, x.w)
          if (!chainOptions(lang, used, nextNeed).some((y) => !chainDead(lang, y.w)))
            return finish({ ...next, msg: fmt(t.noWay, { c: nextNeed }) }, "stuck")
          return next
        })
        setNow(Date.now())
      },
      900 + Math.random() * 700,
    )
    return () => clearTimeout(id)
  }, [game.end, game.turn, lang, finish, t.catStuck, t.noWay])

  useEffect(() => {
    listRef.current?.lastElementChild?.scrollIntoView?.({ block: "nearest" })
    if (game.turn === "me" && !game.end) inputRef.current?.focus()
  }, [game.chain.length, game.turn, game.end])

  const lose = (msg) =>
    setGame((g0) => {
      const next = { ...g0, lives: g0.lives - 1, combo: 0, msg }
      return next.lives <= 0 ? finish(next, "lose") : next
    })

  const send = (e) => {
    e.preventDefault()
    const typed = text.trim().slice(0, 40)
    if (!typed || game.turn !== "me" || game.end) return
    const x = findChainWord(lang, typed, need)
    if (!x) return setGame({ ...game, msg: fmt(t.unknown, { w: typed }) })
    if (chainHead(lang, x.w) !== need) return lose(fmt(t.wrongHead, { w: x.w, c: need }))
    if (game.used.has(chainKey(lang, x.w))) return setGame({ ...game, msg: t.used })
    if (chainDead(lang, x.w)) return lose(fmt(t.deadN, { w: x.w }))
    const combo = game.combo + 1
    const pts = chainPoints((Date.now() - game.startedAt) / 1000, combo) - (game.hint ? CHAIN_GAME.hintCost : 0)
    const next = {
      ...game,
      chain: [...game.chain, { ...x, by: "me" }],
      used: new Set(game.used).add(chainKey(lang, x.w)),
      score: game.score + Math.max(0, pts),
      combo,
      best: Math.max(game.best, combo),
      links: game.links + 1,
      turn: "cat",
      msg: "",
      hint: null,
    }
    setText("")
    speak(x.w)
    setGame(next.links >= CHAIN_GAME.goal ? finish(next, "win") : next)
  }

  const showHint = () => {
    if (game.hint) return
    const opts = chainOptions(lang, game.used, need).filter((x) => !chainDead(lang, x.w))
    if (opts.length) setGame({ ...game, hint: opts[Math.floor(Math.random() * opts.length)] })
  }

  const restart = () => {
    setGame(newGame(lang))
    setText("")
    setNow(Date.now())
  }

  const extra = (
    <span className="flex shrink-0 items-center gap-2">
      <span className="g-tag gap-0.5" aria-label={fmt(t.lives, { n: game.lives })}>
        {Array.from({ length: CHAIN_GAME.lives }, (_, i) => (
          <Heart
            key={i}
            size={14}
            fill="currentColor"
            className={i < game.lives ? "text-[var(--g-red)]" : "text-[var(--g-line)]"}
            aria-hidden="true"
          />
        ))}
      </span>
      <span className="g-tag tabular-nums">{fmt(t.points, { n: game.score })}</span>
    </span>
  )

  return (
    <MinigameShell name={t.name} extra={extra}>
      <p className="text-center text-sm text-[var(--g-muted)]">{t.rules[lang]}</p>
      <ol ref={listRef} className="flex max-h-[45dvh] flex-col gap-2 overflow-y-auto" aria-label={t.chainLabel}>
        {game.chain.map((x, i) => (
          <li key={`${x.w}-${i}`} className={`flex ${x.by === "me" ? "justify-end" : "justify-start"}`}>
            <button
              type="button"
              disabled={x.stuck}
              onClick={() => speak(x.w)}
              className={`max-w-[80%] rounded-2xl border-2 px-3 py-2 text-left ${
                x.by === "me" ? "border-[var(--g-acc)] bg-[var(--g-chip)]" : "border-[var(--g-line)] bg-[var(--g-card)]"
              }`}
            >
              <span className="block text-[11px] font-bold text-[var(--g-muted)]">
                {x.by === "me" ? t.you : state.catName}
              </span>
              <b className="text-lg" lang={lang}>
                {x.stuck ? x.w : <Marked w={x.w} />}
              </b>
              {x.r && <span className="ml-1.5 text-sm text-[var(--g-muted)]">{x.r}</span>}
              <span className="block text-xs text-[var(--g-muted)]">{x.m}</span>
            </button>
          </li>
        ))}
      </ol>

      {game.end ? (
        <section className="g-card p-5 text-center" aria-labelledby="ch-end">
          <Cat
            pose={game.end === "win" || game.record ? "cheer" : "down"}
            eyes="happy"
            skin={state.skin}
            props={game.end === "win" || game.record ? ["stars", ...state.wear] : state.wear}
            className="mx-auto w-28"
          />
          <h2 id="ch-end" className="g-display mt-2 text-2xl font-extrabold">
            {game.end === "win"
              ? game.links >= CHAIN_GAME.goal
                ? t.perfect
                : t.catLost
              : game.end === "lose"
                ? t.lose
                : t.stuck}
          </h2>
          {game.msg && <p className="text-sm text-[var(--g-muted)]">{game.msg}</p>}
          {game.record && <p className="mt-1 font-bold text-[var(--g-red)]">{t.record}</p>}
          <dl className="mt-4 grid grid-cols-3 gap-2">
            {[
              [t.linked, game.links],
              [t.combo, game.best],
              ["XP", `+${game.xp}`],
            ].map(([k, v]) => (
              <div key={k} className="rounded-xl bg-[var(--g-chip)] p-2">
                <dt className="text-xs text-[var(--g-muted)]">{k}</dt>
                <dd className="g-display text-xl font-extrabold tabular-nums">{v}</dd>
              </div>
            ))}
          </dl>
          <button type="button" className="g-btn is-gold mt-5 w-full" onClick={restart}>
            {t.again}
          </button>
        </section>
      ) : game.turn === "cat" ? (
        <p role="status" className="g-card p-4 text-center font-bold">
          {fmt(t.thinking, { name: state.catName })}
        </p>
      ) : (
        <form onSubmit={send} className="g-card flex flex-col gap-3 p-4">
          <div className="flex items-center justify-between gap-3">
            <span className="text-sm text-[var(--g-muted)]">{t.need}</span>
            <span className="g-display text-3xl font-extrabold text-[var(--g-red)]" lang={lang}>
              {need}
            </span>
            <span className="g-tag tabular-nums" aria-label={fmt(t.secondsLeft, { n: Math.ceil(left / 1000) })}>
              {Math.ceil(left / 1000)}s
            </span>
          </div>
          <div className="g-bar" aria-hidden="true">
            <i style={{ width: `${(left / (CHAIN_GAME.seconds * 1000)) * 100}%` }} />
          </div>
          {game.msg && (
            <p role="status" className="text-sm font-semibold text-[var(--g-red)]">
              {game.msg}
            </p>
          )}
          {game.hint && <p className="text-sm">{fmt(t.hintShown, { m: game.hint.m, n: [...game.hint.w].length })}</p>}
          <div className="flex gap-2">
            <input
              ref={inputRef}
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder={t.placeholder}
              aria-label={t.placeholder}
              autoComplete="off"
              autoCapitalize="off"
              spellCheck="false"
              lang={lang}
              className="min-w-0 flex-1 rounded-xl border-2 border-[var(--g-line)] bg-[var(--g-card)] px-3 py-2 text-lg"
            />
            <button type="submit" className="g-btn is-small" aria-label={t.send}>
              <Send size={18} aria-hidden="true" />
            </button>
          </div>
          <button
            type="button"
            className="flex items-center justify-center gap-1.5 text-sm font-semibold text-[var(--g-acc)] disabled:opacity-50"
            onClick={showHint}
            disabled={Boolean(game.hint)}
          >
            <Lightbulb size={16} aria-hidden="true" />
            {fmt(t.hint, { n: CHAIN_GAME.hintCost })}
          </button>
        </form>
      )}
    </MinigameShell>
  )
}

/** Đã đăng nhập thì chơi bản server (ServerChainGame), có lưu và có thưởng; khách chơi bản không lưu ở trên. */
const ChainGamePage = () => <MinigameSource server={ServerChainGame} local={LocalChainGame} />

export default ChainGamePage

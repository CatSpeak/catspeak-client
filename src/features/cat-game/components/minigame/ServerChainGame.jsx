import React, { useEffect, useRef, useState } from "react"
import { useParams } from "react-router-dom"
import { Heart, Lightbulb, Send } from "lucide-react"
import { fmt } from "../../i18n"
import useCatGameText from "../../hooks/useCatGameText"
import useSoloGame from "../../hooks/useSoloGame"
import useTicker from "../../hooks/useTicker"
import { useSpeak } from "../../hooks/useSpeech"
import useCatGameState from "../../context/useCatGameState"
import { CHAIN_GAME } from "../../utils/chainGame"
import Cat from "../Cat"
import MinigameShell from "./MinigameShell"
import { SoloActError, SoloStart } from "./SoloStatus"

const bubble = (w, by) => ({ w: w.word, r: w.reading || "", m: w.meaningVi || "", by })

const fresh = (session, openedAt) => ({
  for: session?.sessionId,
  chain: session ? [bubble(session.botWord, "cat")] : [],
  need: session?.requiredStart || "",
  suggestions: session?.suggestions || [],
  lives: session?.lives ?? 0,
  score: session?.score ?? 0,
  best: 0,
  links: 1,
  turnAt: openedAt,
  msg: "",
  hint: "",
  end: null,
})

/**
 * Minigame 3 ở server (POST /v1/games/solo/word-chain/*): server ra từ đầu, kiểm từ người học gõ (đúng chữ đầu, chưa
 * dùng, có trong từ điển; tiếng Nhật không kết thúc bằng ん), rồi mèo máy của server nối tiếp. Mỗi lượt 15 giây; từ
 * bị từ chối hay hết giờ đều mất 1 mạng. Thắng khi mèo máy hết từ. Gợi ý cho xem một từ server đề xuất.
 */
const ServerChainGame = ({ onLocal }) => {
  const { lang } = useParams()
  const g = useCatGameText()
  const t = g.minigame.chain
  const s = g.minigame.server
  const state = useCatGameState()
  const speak = useSpeak(lang)
  const solo = useSoloGame("word-chain")
  const { session } = solo
  const [saved, setGame] = useState(() => fresh(session, solo.openedAt))
  const game = saved.for === session?.sessionId ? saved : fresh(session, solo.openedAt)
  const set = (fn) => setGame((cur) => fn(cur.for === session?.sessionId ? cur : fresh(session, solo.openedAt)))
  const [text, setText] = useState("")
  const [now, setNow] = useState(() => Date.now())
  const listRef = useRef(null)
  const inputRef = useRef(null)
  const left = Math.max(0, CHAIN_GAME.seconds * 1000 - (now - game.turnAt))
  const playing = Boolean(session) && !game.end

  // Gửi rỗng khi hết giờ: server có thể báo "invalid_word" nếu còn trong 1,5 giây ân hạn, vẫn là hết giờ.
  const reasonMsg = (reason, word) =>
    !word
      ? t.timeout
      : {
          timeout: t.timeout,
          wrong_start: fmt(t.wrongHead, { w: word, c: game.need }),
          already_used: t.used,
          dead_char_n: fmt(t.deadN, { w: word }),
        }[reason] || fmt(s.chainUnknown, { w: word })

  const send = (word) =>
    solo.act("move", { word }, (res) => {
      setText("")
      set((x) => {
        const base = { ...x, lives: res.lives, score: res.score, turnAt: Date.now(), hint: "" }
        if (!res.accepted) {
          const next = { ...base, msg: reasonMsg(res.reason, word) }
          return res.status === "lost" ? { ...next, end: res } : next
        }
        const mine = { w: word, r: "", m: "", by: "me" }
        const chain = res.botWord
          ? [...x.chain, mine, bubble(res.botWord, "cat")]
          : [...x.chain, mine, { w: "…", r: "", m: t.catStuck, by: "cat", stuck: true }]
        return {
          ...base,
          chain,
          need: res.requiredStart || "",
          suggestions: res.suggestions || [],
          best: Math.max(x.best, res.combo),
          links: res.chainLength,
          msg: "",
          end: res.status === "playing" ? null : res,
        }
      })
      if (res.accepted && res.botWord) speak(res.botWord.word)
      if (res.status !== "playing")
        solo.finish(res, { game: "chain", win: res.status === "won", score: res.chainLength })
    })

  // Hết 15 giây mà chưa gửi: gửi chữ đang gõ (có thể rỗng) để server tính hết giờ.
  const timedOut = useRef(null)
  useTicker(playing && !solo.busy && !solo.actError, 200, (t0) => {
    setNow(t0)
    if (t0 - game.turnAt < CHAIN_GAME.seconds * 1000 || timedOut.current === game.turnAt) return
    timedOut.current = game.turnAt
    send(text.trim())
  })

  useEffect(() => {
    listRef.current?.lastElementChild?.scrollIntoView?.({ block: "nearest" })
    if (playing && !solo.busy) inputRef.current?.focus()
  }, [game.chain.length, playing, solo.busy])

  const submit = (e) => {
    e.preventDefault()
    const typed = text.trim().slice(0, 40)
    if (typed && playing && !solo.busy) send(typed)
  }

  const extra = session && (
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

  const won = game.end?.status === "won"

  return (
    <MinigameShell name={t.name} saved extra={extra}>
      <SoloStart solo={solo} onLocal={onLocal} />
      {session && (
        <>
          <p className="text-center text-sm text-[var(--g-muted)]">{t.rules[lang]}</p>
          <ol ref={listRef} className="flex max-h-[45dvh] flex-col gap-2 overflow-y-auto" aria-label={t.chainLabel}>
            {game.chain.map((x, i) => (
              <li key={`${x.w}-${i}`} className={`flex ${x.by === "me" ? "justify-end" : "justify-start"}`}>
                <button
                  type="button"
                  disabled={x.stuck}
                  onClick={() => speak(x.w)}
                  className={`max-w-[80%] rounded-2xl border-2 px-3 py-2 text-left ${
                    x.by === "me"
                      ? "border-[var(--g-acc)] bg-[var(--g-chip)]"
                      : "border-[var(--g-line)] bg-[var(--g-card)]"
                  }`}
                >
                  <span className="block text-[11px] font-bold text-[var(--g-muted)]">
                    {x.by === "me" ? t.you : state.catName}
                  </span>
                  <b className="text-lg" lang={lang}>
                    {x.w}
                  </b>
                  {x.r && <span className="ml-1.5 text-sm text-[var(--g-muted)]">{x.r}</span>}
                  {x.m && <span className="block text-xs text-[var(--g-muted)]">{x.m}</span>}
                </button>
              </li>
            ))}
          </ol>

          {game.end ? (
            <section className="g-card p-5 text-center" aria-labelledby="ch-end">
              <Cat
                pose={won ? "cheer" : "down"}
                eyes="happy"
                skin={state.skin}
                props={won ? ["stars", ...state.wear] : state.wear}
                className="mx-auto w-28"
              />
              <h2 id="ch-end" className="g-display mt-2 text-2xl font-extrabold">
                {won ? t.catLost : t.lose}
              </h2>
              {game.msg && <p className="text-sm text-[var(--g-muted)]">{game.msg}</p>}
              <dl className="mt-4 grid grid-cols-3 gap-2">
                {[
                  [t.linked, game.links],
                  [t.combo, game.best],
                  ["XP", `+${game.end.reward?.xp || 0}`],
                ].map(([k, v]) => (
                  <div key={k} className="rounded-xl bg-[var(--g-chip)] p-2">
                    <dt className="text-xs text-[var(--g-muted)]">{k}</dt>
                    <dd className="g-display text-xl font-extrabold tabular-nums">{v}</dd>
                  </div>
                ))}
              </dl>
              <button type="button" className="g-btn is-gold mt-5 w-full" onClick={() => solo.restart()}>
                {t.again}
              </button>
            </section>
          ) : (
            <form onSubmit={submit} className="g-card flex flex-col gap-3 p-4" aria-busy={solo.busy}>
              <div className="flex items-center justify-between gap-3">
                <span className="text-sm text-[var(--g-muted)]">{t.need}</span>
                <span className="g-display text-3xl font-extrabold text-[var(--g-red)]" lang={lang}>
                  {game.need}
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
              {game.hint && (
                <p className="text-sm" lang={lang}>
                  {fmt(s.chainHintShown, { w: game.hint })}
                </p>
              )}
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
                <button type="submit" className="g-btn is-small" aria-label={t.send} disabled={solo.busy}>
                  <Send size={18} aria-hidden="true" />
                </button>
              </div>
              <button
                type="button"
                className="flex items-center justify-center gap-1.5 text-sm font-semibold text-[var(--g-acc)] disabled:opacity-50"
                onClick={() => set((x) => ({ ...x, hint: x.suggestions[0] || "" }))}
                disabled={Boolean(game.hint) || !game.suggestions.length}
              >
                <Lightbulb size={16} aria-hidden="true" />
                {s.chainHint}
              </button>
            </form>
          )}
        </>
      )}
      <SoloActError solo={solo} onNewGame={() => solo.restart()} />
    </MinigameShell>
  )
}

export default ServerChainGame

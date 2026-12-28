import React, { useState } from "react"
import { useParams } from "react-router-dom"
import { Cat, MapPin, PawPrint, Store, UserRound } from "lucide-react"
import { fmt } from "../i18n"
import useCatGameText from "../hooks/useCatGameText"
import useSoloGame from "../hooks/useSoloGame"
import useCatGameState from "../context/useCatGameState"
import MinigameShell from "../components/minigame/MinigameShell"
import { SoloActError, SoloStart } from "../components/minigame/SoloStatus"

/** Độ khó cho chọn: "hard" của server ẩn chữ, chỉ còn âm thanh từ Word Atlas mà CSP chưa cho phát, nên chưa mở. */
const LEVELS = ["easy", "norm"]
const PAWS = 3

const fresh = (session) => ({
  for: session?.sessionId,
  paws: session?.paws ?? PAWS,
  stage: session?.stage ?? 1,
  phase: session?.phase ?? "ask",
  prompt: session?.prompt ?? null,
  wrong: false,
  end: null,
})

/** Mèo đứng ở đầu đường (chặng 1) hoặc ở người vừa chỉ đường chặng trước; người cần hỏi là người của chặng này. */
const spots = (map, stage) => ({
  cat: stage > 1 ? map.npcs[stage - 2] : map.catPos,
  npc: map.npcs[stage - 1],
})

const LostMap = ({ map, stage, label }) => {
  const { cat, npc } = spots(map, stage)
  const at = (p, x, y) => p && p.x === x && p.y === y
  return (
    <div
      role="img"
      aria-label={label}
      className="mx-auto grid w-full max-w-xs gap-1"
      style={{ gridTemplateColumns: `repeat(${map.width}, minmax(0, 1fr))` }}
    >
      {map.tiles.map((tile, i) => {
        const x = i % map.width
        const y = Math.floor(i / map.width)
        const exit = map.exits.find((e) => at(e, x, y))
        const person = map.npcs.find((n) => at(n, x, y))
        return (
          <span
            key={i}
            aria-hidden="true"
            className={`flex aspect-square items-center justify-center rounded-md ${
              tile === "road" ? "bg-[var(--g-chip)]" : "bg-[var(--g-line)] opacity-60"
            }`}
          >
            {at(cat, x, y) ? (
              <Cat size={18} className="text-[var(--g-red)]" />
            ) : exit ? (
              <Store size={16} className="text-[var(--g-gold)]" />
            ) : person ? (
              <UserRound size={16} className={at(npc, x, y) ? "text-[var(--g-acc)]" : "text-[var(--g-muted)]"} />
            ) : null}
          </span>
        )
      })}
    </div>
  )
}

const Paws = ({ n, label }) => (
  <span className="g-tag shrink-0 gap-0.5" aria-label={label}>
    {Array.from({ length: PAWS }, (_, i) => (
      <PawPrint
        key={i}
        size={14}
        className={i < n ? "text-[var(--g-red)]" : "text-[var(--g-line)]"}
        fill="currentColor"
        aria-hidden="true"
      />
    ))}
  </span>
)

/**
 * /:lang/game/play/minigame/lost — Minigame 8, chỉ có bản server (POST /v1/games/solo/lost-cat/*): dẫn mèo đi lạc qua
 * 4 chặng, mỗi chặng 3 bước: chọn câu hỏi đường bằng ngôn ngữ đang học, hiểu lời chỉ đường, nhận ra biển chỉ dẫn.
 * Có 3 chân mèo, trả lời sai mất một chân, hết chân thì thua. Server chấm từng bước và cộng thưởng khi ván xong.
 */
const LostCatGamePage = () => {
  const { lang } = useParams()
  const g = useCatGameText()
  const t = g.minigame.lost
  const top = useCatGameState().minigames.lost?.[lang]?.top || 0
  const solo = useSoloGame("lost-cat", { autoStart: false })
  const { session } = solo
  const [level, setLevel] = useState(null)
  const [state, setState] = useState(() => fresh(session))
  const game = state.for === session?.sessionId ? state : fresh(session)
  const set = (fn) => setState((cur) => fn(cur.for === session?.sessionId ? cur : fresh(session)))

  const start = (difficulty) => {
    setLevel(difficulty)
    solo.restart({ difficulty, view: "2d" })
  }

  const answer = (optionId) =>
    solo.act("answer", { stage: game.stage, phase: game.phase, optionId }, (res) => {
      set((x) => ({
        ...x,
        paws: res.paws,
        stage: res.stage,
        phase: res.phase,
        prompt: res.prompt,
        wrong: !res.correct,
        end: res.status === "playing" ? null : res,
      }))
      if (res.status !== "playing") solo.finish(res, { game: "lost", win: res.status === "won", score: res.stars || 0 })
    })

  const paws = <Paws n={game.paws} label={fmt(t.paws, { n: game.paws, max: PAWS })} />

  if (!level) {
    return (
      <MinigameShell name={t.name}>
        <section className="g-card p-5" aria-labelledby="lc-intro">
          <h2 id="lc-intro" className="g-display text-xl font-extrabold">
            {fmt(t.hero, { lang: g.langNames[lang] })}
          </h2>
          <ul className="mt-3 flex list-disc flex-col gap-1 pl-5 text-sm">
            {t.rules.map((r) => (
              <li key={r}>{fmt(r, { n: PAWS })}</li>
            ))}
          </ul>
          <p className="mt-3 text-sm text-[var(--g-muted)]">{fmt(t.top, { n: top })}</p>
          <div className="mt-4 grid gap-2 sm:grid-cols-2">
            {LEVELS.map((d) => (
              <button key={d} type="button" className="g-btn" onClick={() => start(d)}>
                {t.levels[d]}
              </button>
            ))}
          </div>
        </section>
      </MinigameShell>
    )
  }

  if (game.end) {
    const won = game.end.status === "won"
    return (
      <MinigameShell name={t.name} extra={paws}>
        <section className="g-card p-5 text-center" aria-labelledby="lc-end">
          <h2 id="lc-end" className="g-display text-2xl font-extrabold">
            {won ? t.win : t.lose}
          </h2>
          {won && <p className="mt-2 text-lg font-bold">{fmt(t.stars, { n: game.end.stars })}</p>}
          {!won && game.end.solution?.answerText && (
            <p className="mt-2 text-sm">{fmt(t.answerWas, { text: game.end.solution.answerText })}</p>
          )}
          <p className="mt-2 text-sm text-[var(--g-muted)]">
            {fmt(g.minigame.server.reward, { xp: game.end.reward?.xp || 0, food: game.end.reward?.food || 0 })}
          </p>
          <div className="mt-5 grid gap-2 sm:grid-cols-2">
            <button type="button" className="g-btn is-gold" onClick={() => start(level)}>
              {t.again}
            </button>
            <button type="button" className="g-btn is-ghost" onClick={() => setLevel(null)}>
              {t.otherLevel}
            </button>
          </div>
        </section>
      </MinigameShell>
    )
  }

  const prompt = game.prompt
  return (
    <MinigameShell name={t.name} extra={session && paws}>
      <SoloStart solo={solo} />
      {session && prompt && (
        <>
          <div className="flex justify-between text-sm font-bold tabular-nums">
            <span>{fmt(t.stage, { n: game.stage, total: session.totalStages })}</span>
            <span className="flex items-center gap-1">
              <MapPin size={14} aria-hidden="true" />
              {t.phases[game.phase]}
            </span>
          </div>
          <div className="g-bar" aria-hidden="true">
            <i style={{ width: `${((game.stage - 1) / session.totalStages) * 100}%` }} />
          </div>
          <LostMap map={session.map} stage={game.stage} label={fmt(t.mapLabel, { n: game.stage })} />
          <section className="g-card p-4" aria-labelledby="lc-prompt">
            <p id="lc-prompt" className="font-bold">
              {prompt.text}
            </p>
            {game.wrong && (
              <p role="status" className="mt-2 text-sm font-bold text-[var(--g-red)]">
                {t.wrong}
              </p>
            )}
            <div className="mt-3 flex flex-col gap-2" role="group" aria-labelledby="lc-prompt">
              {prompt.options.map((o) => (
                <button
                  key={o.id}
                  type="button"
                  className="g-btn is-ghost justify-start text-left"
                  lang={game.phase === "ask" ? lang : undefined}
                  disabled={solo.busy}
                  onClick={() => answer(o.id)}
                >
                  {o.text}
                </button>
              ))}
            </div>
          </section>
        </>
      )}
      <SoloActError solo={solo} onNewGame={() => start(level)} />
    </MinigameShell>
  )
}

export default LostCatGamePage

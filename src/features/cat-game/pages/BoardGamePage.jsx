import React, { useEffect, useMemo, useRef, useState } from "react"
import { useParams } from "react-router-dom"
import { ArrowLeftRight, Banana, Bomb, Gift, HandCoins, Volume2, X } from "lucide-react"
import { fmt } from "../i18n"
import useCatGameText from "../hooks/useCatGameText"
import useLearnText from "../hooks/useLearnText"
import useLessonLookup from "../hooks/useLessonLookup"
import { useSpeak } from "../hooks/useSpeech"
import useCatGameState from "../context/useCatGameState"
import useCatGameDispatch from "../context/useCatGameDispatch"
import { levelOf } from "../utils/catGameState"
import { BOARD_GAME, applyPower, boardQuestions, buildBoard } from "../utils/boardGame"
import Modal from "@/shared/components/ui/Modal"
import MinigameShell from "../components/minigame/MinigameShell"
import useTicker from "../hooks/useTicker"

const POWER_ICONS = { bomb: Bomb, swap: ArrowLeftRight, steal: HandCoins, gift: Gift, x2: X, minus: Banana }

/** Chip chọn một giá trị trong danh sách (số đội, số ô). */
const Choice = ({ label, values, value, onPick, format }) => (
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
 * /:lang/game/play/minigame/board — Minigame 5 (prototype: vBaam trong 220-baamboozle.js). Chơi theo đội trên một
 * thiết bị hoặc chiếu lên màn hình lớn: chọn ô, trả lời câu hỏi, cẩn thận ô bất ngờ. Tên game để trung tính.
 */
const BoardGamePage = () => {
  const { lang } = useParams()
  const g = useCatGameText()
  const t = g.minigame.board
  const ex = useLearnText().exercise
  const state = useCatGameState()
  const dispatch = useCatGameDispatch()
  const speak = useSpeak(lang)
  const { unitsOf, lessonsOf } = useLessonLookup(lang)
  const level = levelOf(state, lang)
  const questions = useMemo(() => boardQuestions(lang, unitsOf, lessonsOf, level), [lang, unitsOf, lessonsOf, level])
  const [setup, setSetup] = useState({ teams: 2, size: 16, names: t.teamNames })
  const [game, setGame] = useState(null)
  const [now, setNow] = useState(() => Date.now())
  const reported = useRef(null)

  const start = () => {
    setGame({
      id: Date.now(),
      tiles: buildBoard(questions, setup.size),
      names: setup.names.slice(0, setup.teams).map((n, i) => n.trim() || fmt(t.team, { n: i + 1 })),
      scores: Array(setup.teams).fill(0),
      cur: 0,
      open: null,
      end: false,
    })
  }

  const tile = game?.open !== null && game?.open !== undefined ? game.tiles[game.open] : null
  const asking = tile && !tile.power && !tile.res
  const left = asking ? Math.max(0, BOARD_GAME.seconds - Math.floor((now - tile.at) / 1000)) : 0

  const update = (i, patch, scores) =>
    setGame((g0) => ({
      ...g0,
      tiles: g0.tiles.map((x, j) => (j === i ? { ...x, ...patch } : x)),
      ...(scores ? { scores } : {}),
    }))

  const answer = (sel) => {
    if (!asking) return
    const ok = sel !== null && sel === tile.q.a
    const scores = ok ? game.scores.map((s, i) => (i === game.cur ? s + tile.pts : s)) : game.scores
    update(game.open, { res: { ok, sel, team: game.cur } }, scores)
  }

  // Hết 20 giây: tính là chưa trả lời.
  useTicker(Boolean(asking), 250, (t0) => {
    setNow(t0)
    if (t0 - tile.at >= BOARD_GAME.seconds * 1000) answer(null)
  })

  const pickTile = (i) => {
    const x = game.tiles[i]
    if (x.open || game.open !== null) return
    if (x.power) {
      const scores = applyPower(game.scores, game.cur, x.power)
      setGame({
        ...game,
        open: i,
        scores,
        tiles: game.tiles.map((y, j) =>
          j === i ? { ...y, open: true, res: { delta: scores[game.cur] - game.scores[game.cur] } } : y,
        ),
      })
      return
    }
    // eslint-disable-next-line react-hooks/purity -- chạy trong onClick, không phải lúc render
    const at = Date.now()
    setNow(at)
    setGame({ ...game, open: i, tiles: game.tiles.map((y, j) => (j === i ? { ...y, open: true, at } : y)) })
    if (x.q.say) setTimeout(() => speak(x.q.say), 300)
  }

  const nextTeam = () =>
    setGame((g0) => ({
      ...g0,
      open: null,
      cur: (g0.cur + 1) % g0.scores.length,
      end: g0.tiles.every((x) => x.open),
    }))

  useEffect(() => {
    if (!game?.end || reported.current === game.id) return
    reported.current = game.id
    dispatch({
      type: "minigameFinished",
      game: "board",
      lang,
      win: false,
      xp: BOARD_GAME.xp,
      score: Math.max(...game.scores),
    })
  }, [game, dispatch, lang])

  if (!game) {
    return (
      <MinigameShell name={t.name} width="max-w-2xl">
        <section className="g-card flex flex-col gap-4 p-4">
          <p className="text-sm">{t.intro}</p>
          <Choice
            label={t.teamsLabel}
            values={BOARD_GAME.teams}
            value={setup.teams}
            onPick={(n) => setSetup({ ...setup, teams: n })}
            format={(n) => fmt(t.teamsN, { n })}
          />
          <div className="grid gap-2 sm:grid-cols-2">
            {setup.names.slice(0, setup.teams).map((n, i) => (
              <label key={i} className="flex items-center gap-2">
                <span
                  className="size-4 shrink-0 rounded-full"
                  style={{ background: BOARD_GAME.colors[i] }}
                  aria-hidden="true"
                />
                <input
                  value={n}
                  maxLength={16}
                  onChange={(e) =>
                    setSetup({ ...setup, names: setup.names.map((x, j) => (j === i ? e.target.value : x)) })
                  }
                  aria-label={fmt(t.teamName, { n: i + 1 })}
                  className="min-w-0 flex-1 rounded-xl border-2 border-[var(--g-line)] bg-[var(--g-card)] px-3 py-1.5"
                />
              </label>
            ))}
          </div>
          <Choice
            label={t.sizeLabel}
            values={BOARD_GAME.sizes}
            value={setup.size}
            onPick={(n) => setSetup({ ...setup, size: n })}
            format={(n) => fmt(t.sizeN, { n })}
          />
          <p className="text-sm text-[var(--g-muted)]">{fmt(t.note, { level })}</p>
        </section>
        <button type="button" className="g-btn is-gold" onClick={start} disabled={questions.length < setup.size}>
          {t.start}
        </button>
      </MinigameShell>
    )
  }

  const scoreboard = (
    <ol
      className="grid gap-2"
      style={{ gridTemplateColumns: `repeat(${game.scores.length}, minmax(0, 1fr))` }}
      aria-label={t.scores}
    >
      {game.scores.map((s, i) => (
        <li
          key={i}
          className={`rounded-xl border-2 p-2 text-center ${i === game.cur && !game.end ? "bg-[var(--g-chip)] font-extrabold" : ""}`}
          style={{ borderColor: BOARD_GAME.colors[i] }}
          aria-current={i === game.cur && !game.end ? "true" : undefined}
        >
          <span className="block truncate text-sm">{game.names[i]}</span>
          <b className="g-display text-2xl tabular-nums">{s}</b>
        </li>
      ))}
    </ol>
  )
  const remaining = game.tiles.filter((x) => !x.open).length

  if (game.end) {
    const rank = game.scores.map((s, i) => ({ s, i })).sort((a, b) => b.s - a.s)
    return (
      <MinigameShell name={t.name} width="max-w-2xl">
        <section className="g-card p-5 text-center" aria-labelledby="bz-end">
          <h2 id="bz-end" className="g-display text-2xl font-extrabold">
            {fmt(t.winner, { name: game.names[rank[0].i] })}
          </h2>
          <ol className="mt-4 flex flex-col gap-2">
            {rank.map(({ s, i }, k) => (
              <li
                key={i}
                className="flex items-center gap-3 rounded-xl border-2 p-2"
                style={{ borderColor: BOARD_GAME.colors[i] }}
              >
                <b className="g-display w-6 text-xl">{k + 1}</b>
                <span className="flex-1 text-left">{game.names[i]}</span>
                <b className="tabular-nums">{s}</b>
              </li>
            ))}
          </ol>
          <p className="mt-2 text-sm">+{BOARD_GAME.xp} XP</p>
          <div className="mt-4 grid grid-cols-2 gap-2">
            <button type="button" className="g-btn is-ghost" onClick={() => setGame(null)}>
              {t.changeTeams}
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
    <MinigameShell
      name={t.name}
      width="max-w-2xl"
      extra={<span className="g-tag shrink-0">{fmt(t.left, { n: remaining })}</span>}
    >
      {scoreboard}
      <p className="text-center">{fmt(t.turnOf, { name: game.names[game.cur] })}</p>
      <ul
        className={`grid gap-2 ${game.tiles.length > 16 ? "grid-cols-4 sm:grid-cols-5" : "grid-cols-4"}`}
        aria-label={t.board}
      >
        {game.tiles.map((x, i) => {
          const label = x.open ? (x.power ? t.powers[x.power].name : x.res?.ok ? `+${x.pts}` : "✕") : x.n
          return (
            <li key={i}>
              <button
                type="button"
                onClick={() => pickTile(i)}
                disabled={x.open}
                className="g-bztile"
                style={{
                  "--c":
                    x.res?.team !== undefined && x.res.ok ? BOARD_GAME.colors[x.res.team] : BOARD_GAME.colors[i % 4],
                }}
                data-open={x.open ? "true" : undefined}
                aria-label={x.open ? `${x.n}: ${label}` : fmt(t.tile, { n: x.n })}
              >
                {label}
              </button>
            </li>
          )
        })}
      </ul>

      {tile && (
        <Modal
          open
          onClose={tile.power || tile.res ? nextTeam : () => {}}
          title={tile.power ? t.powers[tile.power].name : fmt(t.tileOf, { n: tile.n, name: game.names[game.cur] })}
          showCloseButton={false}
          className="cs-game max-w-lg rounded-2xl bg-[var(--g-card)] text-[var(--g-ink)]"
          bodyClassName="px-5 pb-5"
          fullScreenOnMobile={false}
        >
          {tile.power ? (
            (() => {
              const Icon = POWER_ICONS[tile.power]
              return (
                <div className="text-center">
                  <Icon size={56} className="mx-auto" aria-hidden="true" />
                  <p className="mt-2">
                    {game.names[game.cur]}: {t.powers[tile.power].desc}
                  </p>
                  <p className="g-display mt-1 text-xl font-extrabold tabular-nums">
                    {fmt(t.delta, { n: `${tile.res.delta >= 0 ? "+" : ""}${tile.res.delta}` })}
                  </p>
                  <button type="button" className="g-btn is-gold mt-4 w-full" onClick={nextTeam} data-autofocus>
                    {t.nextTeam}
                  </button>
                </div>
              )
            })()
          ) : (
            <div>
              <div className="flex items-center justify-between gap-2 text-sm font-bold">
                <span className="g-tag">{fmt(t.pts, { n: tile.pts })}</span>
                {!tile.res && (
                  <span className="g-tag tabular-nums" aria-label={fmt(t.seconds, { n: left })}>
                    {left}
                  </span>
                )}
              </div>
              {tile.q.say && (
                <button type="button" className="g-btn is-ghost is-small mt-3" onClick={() => speak(tile.q.say)}>
                  <Volume2 size={16} aria-hidden="true" />
                  {t.listen}
                </button>
              )}
              {tile.q.p && (
                <p className="mt-3 rounded-xl bg-[var(--g-chip)] p-3 text-sm" lang={lang}>
                  {tile.q.p}
                </p>
              )}
              <p className="mt-3 text-lg font-bold" lang={lang}>
                {tile.q.q || ex.prompts[tile.q.t]}
              </p>
              <div className="mt-3 flex flex-col gap-2">
                {(tile.q.t === "tf"
                  ? [
                      [true, ex.true],
                      [false, ex.false],
                    ]
                  : tile.order.map((i) => [i, tile.q.o[i]])
                ).map(([v, label], k) => {
                  const tone = tile.res ? (v === tile.q.a ? "is-right" : v === tile.res.sel ? "is-wrong" : "") : ""
                  return (
                    <button
                      key={String(v)}
                      type="button"
                      disabled={Boolean(tile.res)}
                      onClick={() => answer(v)}
                      className={`g-opt ${tone}`}
                      lang={lang}
                    >
                      <span className="g-kbd">{k + 1}</span>
                      {label}
                    </button>
                  )
                })}
              </div>
              {tile.res && (
                <>
                  <p role="status" className="mt-3 text-center font-extrabold">
                    {tile.res.ok
                      ? fmt(t.right, { name: game.names[game.cur], n: tile.pts })
                      : tile.res.sel === null
                        ? t.timeUp
                        : t.wrong}
                  </p>
                  <button type="button" className="g-btn is-gold mt-3 w-full" onClick={nextTeam} data-autofocus>
                    {t.nextTeam}
                  </button>
                </>
              )}
            </div>
          )}
        </Modal>
      )}
    </MinigameShell>
  )
}

export default BoardGamePage

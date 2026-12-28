import React, { useEffect, useRef, useState } from "react"
import { useParams } from "react-router-dom"
import { DoorOpen, Lightbulb, Lock, RotateCcw, Timer, Volume2 } from "lucide-react"
import Modal from "@/shared/components/ui/Modal"
import { fmt } from "../i18n"
import useCatGameText from "../hooks/useCatGameText"
import { useSpeak } from "../hooks/useSpeech"
import useTicker from "../hooks/useTicker"
import useCatGameState from "../context/useCatGameState"
import useCatGameDispatch from "../context/useCatGameDispatch"
import { ESCAPE_ROOMS } from "../constants/escapeRooms"
import {
  ESCAPE_GAME,
  answerLock,
  clock,
  escapeAnswer,
  escapeStars,
  escapeXp,
  hintLock,
  finishEscape,
  joinOrder,
  leftOf,
  newEscape,
  placeToken,
  pressKey,
} from "../utils/escapeGame"
import MinigameShell from "../components/minigame/MinigameShell"
import MinigameSource from "../components/minigame/MinigameSource"
import ServerEscapeGame from "../components/minigame/ServerEscapeGame"
import EscapeScene from "../components/minigame/EscapeScene"
import { DoorPad, MODAL, Stars, Swatch } from "../components/minigame/EscapeParts"
import Cat from "../components/Cat"

/** Nội dung câu đố của một đồ vật: đọc, nghe, điền từ hoặc xếp câu. */
const Puzzle = ({ game, lang, t, speak, onAnswer, onToken, onUndo, onHint, onClose }) => {
  const l = game.locks[game.cur]
  const q = l.q
  const color = t.colorNames[l.col]
  const [before, after] = q.t === "cloze" ? q.s.split("___") : []
  return (
    <div className="flex flex-col gap-3">
      <p className="flex items-center gap-2 text-sm font-semibold text-[var(--g-muted)]">
        <Swatch col={l.col} />
        {fmt(t.lockOf, { type: t.types[q.t], color })}
      </p>

      {q.t === "read" && (
        <div className="es-note" lang={lang}>
          {q.text}
        </div>
      )}
      {q.t === "listen" && (
        <>
          <button type="button" className="g-btn is-ghost is-small self-start" onClick={() => speak(q.say)}>
            <Volume2 size={18} aria-hidden="true" />
            {t.replay}
          </button>
          {l.open && (
            <div className="es-note" lang={lang}>
              {q.say}
            </div>
          )}
        </>
      )}
      {q.t === "cloze" && (
        <div className="es-note is-big" lang={lang}>
          {before}
          <span className="es-blank">{l.open ? q.o[q.a] : "＿＿"}</span>
          {after}
        </div>
      )}
      {q.q && (
        <p className="font-bold" lang={lang}>
          {q.q}
        </p>
      )}

      {l.opts && (
        <div className="grid gap-2">
          {l.opts.map((o, k) => {
            const gone = l.hid.includes(k)
            return (
              <button
                key={k}
                type="button"
                className={`g-opt${l.open && o.ok ? " is-right" : ""}${gone ? " is-wrong es-gone" : ""}`}
                disabled={l.open || gone}
                onClick={() => onAnswer(k)}
                lang={lang}
              >
                {o.text}
              </button>
            )
          })}
        </div>
      )}

      {q.t === "order" && (
        <>
          <p className="font-bold">{fmt(t.orderPrompt, { vi: q.vi })}</p>
          <div className="es-built" lang={lang} aria-live="polite">
            {l.built.length ? (
              <span>
                {joinOrder(
                  lang,
                  { ...q, end: l.built.length === l.tok.length ? q.end : "" },
                  l.built.map((k) => l.tok[k].w),
                )}
              </span>
            ) : (
              <em className="text-sm text-[var(--g-muted)]">{t.orderEmpty}</em>
            )}
          </div>
          <div className="flex flex-wrap gap-2">
            {l.tok.map((x, k) => (
              <button
                key={k}
                type="button"
                className="g-opt es-tok"
                disabled={l.open || l.built.includes(k)}
                onClick={() => onToken(k)}
                lang={lang}
              >
                {x.w}
              </button>
            ))}
          </div>
          {!l.open && l.built.length > 0 && l.built.length < l.tok.length && (
            <button type="button" className="g-btn is-ghost is-small self-start" onClick={onUndo}>
              <RotateCcw size={16} aria-hidden="true" />
              {t.undo}
            </button>
          )}
        </>
      )}

      {l.open ? (
        <>
          <div className="es-ok" role="status">
            <span
              className="es-digit"
              style={{ background: ESCAPE_GAME.colors[l.col].bg, color: ESCAPE_GAME.colors[l.col].ink }}
            >
              {l.d}
            </span>
            <div className="text-sm">
              <b className="block text-base">{fmt(t.unlocked, { color })}</b>
              <span className="block">{fmt(t.digitIs, { color, d: l.d })}</span>
              <span className="block">{q.vi}</span>
              {q.h && <span className="mt-1 block">💡 {q.h}</span>}
            </div>
          </div>
          <button type="button" className="g-btn w-full" onClick={onClose} data-autofocus>
            {t.backToRoom}
          </button>
        </>
      ) : (
        <>
          {game.fb === "bad" && (
            <p role="alert" className="font-bold text-[var(--g-red)]">
              {fmt(t.wrong, { n: ESCAPE_GAME.penalty })}
            </p>
          )}
          <button
            type="button"
            className="g-btn is-ghost is-small self-start"
            onClick={onHint}
            disabled={game.hints <= 0}
          >
            <Lightbulb size={16} aria-hidden="true" />
            {fmt(t.hint, { n: game.hints })}
          </button>
        </>
      )}
    </div>
  )
}

/**
 * /:lang/game/play/minigame/escape — Minigame 7, bản không lưu (prototype: vEscape trong 093-thoat-phong.js, cảnh trong
 * 099-canh-minh-hoa.js). Mỗi đồ vật trong phòng giấu một câu đố; giải xong thì ổ khóa cùng màu mở và hiện một chữ số.
 * Nhập 4 chữ số theo thứ tự màu để mở cửa trước khi hết giờ. Sai thì bị trừ 30 giây; mỗi phòng có 2 lượt gợi ý.
 * Phòng sau mở khi đã thoát phòng trước. Không port: nhạc nền (090-nhac-nen.js).
 */
const LocalEscapeGame = () => {
  const { lang } = useParams()
  const g = useCatGameText()
  const t = g.minigame.escape
  const state = useCatGameState()
  const dispatch = useCatGameDispatch()
  const speak = useSpeak(lang)
  const [game, setGame] = useState(null)
  const [now, setNow] = useState(() => Date.now())
  const reported = useRef(null)
  const seq = useRef(0)
  const saved = state.minigames.escape?.[lang]?.rooms || {}
  const roomText = game && t.rooms[game.room.id]

  useTicker(game?.step === "play", 500, (t0) => {
    setNow(t0)
    if (t0 >= game.end) setGame((g0) => (g0.step === "play" ? finishEscape(g0, false, t0) : g0))
  })

  useEffect(() => {
    if (game?.step !== "end" || reported.current === game.id) return
    reported.current = game.id
    const solved = game.locks.filter((l) => l.open).length
    dispatch({
      type: "minigameFinished",
      game: "escape",
      lang,
      win: game.win,
      xp: escapeXp(game.win, solved, game.left),
      room: game.room.id,
      stars: game.win ? escapeStars(game, game.left) : 0,
    })
  }, [game, dispatch, lang])

  const pickRoom = (id) => {
    seq.current += 1
    setGame(newEscape(lang, id, seq.current))
  }
  const enter = () => {
    const t0 = Date.now()
    setNow(t0)
    setGame({ ...game, step: "play", end: t0 + game.room.minutes * 60 * 1000 })
  }
  const openObject = (i) => {
    if (game.step !== "play") return
    setGame({ ...game, cur: i, door: false, fb: null })
    const q = game.locks[i].q
    if (q.t === "listen" && !game.locks[i].open) setTimeout(() => speak(q.say), 300)
  }
  const closeObject = () => setGame({ ...game, cur: null, fb: null })
  const token = (k) => {
    const i = game.cur
    const next = placeToken(game, k)
    setGame(next)
    // Xếp đủ mà sai: để người chơi nhìn câu sai một nhịp rồi xếp lại từ đầu.
    if (next.fb === "bad")
      setTimeout(
        () =>
          setGame((g0) =>
            g0?.id === next.id && !g0.locks[i].open
              ? { ...g0, locks: g0.locks.map((l, j) => (j === i ? { ...l, built: [] } : l)) }
              : g0,
          ),
        900,
      )
  }
  const undo = () =>
    setGame({ ...game, locks: game.locks.map((l, j) => (j === game.cur ? { ...l, built: [] } : l)), fb: null })
  // Hàm cập nhật dạng (g0) => … để các phím gõ liên tiếp không ghi đè lên nhau.
  const key = (k) => setGame((g0) => pressKey(g0, k, Date.now()))

  // Chọn phòng.
  if (!game)
    return (
      <MinigameShell name={t.name}>
        <div className="es-hero rounded-2xl p-5 text-white">
          <p className="g-display text-2xl font-extrabold">{t.name}</p>
          <p className="mt-1">{fmt(t.hero, { lang: g.langNames[lang] })}</p>
        </div>
        <ul className="grid gap-3">
          {ESCAPE_ROOMS.map((r, i) => {
            const locked = i > 0 && !saved[ESCAPE_ROOMS[i - 1].id]
            const stars = saved[r.id] || 0
            return (
              <li key={r.id}>
                <button
                  type="button"
                  className={`es-room es-bg-${r.id} w-full`}
                  disabled={locked}
                  onClick={() => pickRoom(r.id)}
                >
                  <span className="es-room-icon" aria-hidden="true">
                    {locked ? <Lock size={26} /> : r.objects[0]}
                  </span>
                  <span className="min-w-0 flex-1 text-left">
                    <b className="block text-base">{t.rooms[r.id].name}</b>
                    <small className="block opacity-90">{fmt(t.roomMeta, { level: r.level, min: r.minutes })}</small>
                    <small className="block font-bold text-[#ffe27a]">
                      {stars ? fmt(t.starsOf, { n: stars }) : locked ? t.locked : t.notEscaped}
                    </small>
                  </span>
                </button>
              </li>
            )
          })}
        </ul>
        <details className="g-card p-4">
          <summary className="cursor-pointer font-bold">{t.rulesTitle}</summary>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-sm">
            {t.rules.map((x) => (
              <li key={x}>{fmt(x, { n: ESCAPE_GAME.penalty, hints: ESCAPE_GAME.hints })}</li>
            ))}
          </ul>
        </details>
      </MinigameShell>
    )

  if (game.step === "intro")
    return (
      <MinigameShell name={t.name}>
        <section className={`es-intro es-bg-${game.room.id}`} aria-labelledby="es-intro">
          <span className="text-5xl" aria-hidden="true">
            {game.room.objects[0]}
          </span>
          <h2 id="es-intro" className="g-display mt-2 text-2xl font-extrabold">
            {roomText.name}
          </h2>
          <p className="mt-2">{roomText.intro}</p>
          <p className="mt-2 text-sm font-bold opacity-90">
            {fmt(t.introMeta, { min: game.room.minutes, level: game.room.level })}
          </p>
        </section>
        <button type="button" className="g-btn is-gold w-full" onClick={enter}>
          <DoorOpen size={20} aria-hidden="true" />
          {t.enter}
        </button>
        <button type="button" className="g-btn is-ghost w-full" onClick={() => setGame(null)}>
          {t.otherRoom}
        </button>
      </MinigameShell>
    )

  if (game.step === "end") {
    const solved = game.locks.filter((l) => l.open).length
    const stars = game.win ? escapeStars(game, game.left) : 0
    return (
      <MinigameShell name={t.name}>
        <section className="g-card p-5 text-center" aria-labelledby="es-end">
          <Cat
            pose={game.win ? "cheer" : "down"}
            eyes={game.win ? "happy" : "open"}
            mouth={game.win ? "open" : "o"}
            skin={state.skin}
            props={state.wear}
            say={game.win ? t.catWin : t.catLose}
            className="mx-auto w-32"
          />
          <h2 id="es-end" className="g-display mt-2 text-2xl font-extrabold">
            {game.win ? fmt(t.escaped, { name: roomText.name }) : t.timeUp}
          </h2>
          {game.win && (
            <div className="mt-3">
              <Stars n={stars} label={fmt(t.starsOf, { n: stars })} />
            </div>
          )}
          <dl className="mt-3 grid grid-cols-3 gap-2">
            {[
              [t.locksOpen, `${solved}/4`],
              [t.timeLeftLabel, clock(game.left)],
              [t.reward, `+${escapeXp(game.win, solved, game.left)} XP`],
            ].map(([k, v]) => (
              <div key={k} className="rounded-xl bg-[var(--g-chip)] p-2">
                <dt className="text-xs text-[var(--g-muted)]">{k}</dt>
                <dd className="g-display text-xl font-extrabold tabular-nums">{v}</dd>
              </div>
            ))}
          </dl>
        </section>
        <section className="g-card p-4" aria-labelledby="es-review">
          <h3 id="es-review" className="mb-2 font-bold">
            {t.review}
          </h3>
          <ul className="divide-y divide-[var(--g-line)]">
            {game.locks.map((l, i) => (
              <li key={i} className="flex gap-3 py-2">
                <span className="text-2xl" aria-hidden="true">
                  {game.room.objects[i]}
                </span>
                <div className="min-w-0">
                  <small className="text-[var(--g-muted)]">
                    {roomText.objects[i]} · {t.types[l.q.t]}
                  </small>
                  <p className="font-semibold" lang={lang}>
                    {escapeAnswer(lang, l.q)}
                  </p>
                  <small className="text-[var(--g-muted)]">{l.q.vi}</small>
                </div>
              </li>
            ))}
          </ul>
        </section>
        <button type="button" className="g-btn is-gold w-full" onClick={() => pickRoom(game.room.id)}>
          {t.again}
        </button>
        <button type="button" className="g-btn is-ghost w-full" onClick={() => setGame(null)}>
          {t.otherRoom}
        </button>
      </MinigameShell>
    )
  }

  // Trong phòng.
  const left = leftOf(game, now)
  const ready = game.locks.every((l) => l.open)
  const opened = game.locks.filter((l) => l.open).length
  const lock = game.cur !== null ? game.locks[game.cur] : null
  return (
    <MinigameShell
      name={t.name}
      width="max-w-3xl"
      extra={
        <span
          role="timer"
          className={`g-tag tabular-nums ${left <= 60 ? "es-low" : ""}`}
          aria-label={fmt(t.timeLeft, { t: clock(left) })}
        >
          <Timer size={16} aria-hidden="true" />
          {clock(left)}
        </span>
      }
    >
      <h2 className="sr-only">{roomText.name}</h2>
      <EscapeScene
        game={game}
        onObject={openObject}
        onDoor={() => setGame({ ...game, door: true, code: "", msg: "" })}
      />

      <div className="es-inv" role="group" aria-label={t.inventory}>
        {game.locks.map((l, i) => {
          const c = ESCAPE_GAME.colors[l.col]
          return (
            <button
              key={i}
              type="button"
              className={`es-item${l.open ? " is-got" : ""}`}
              style={{ "--c": c.bg }}
              onClick={() => openObject(i)}
              aria-label={
                l.open
                  ? fmt(t.objectOpened, { name: roomText.objects[i], color: t.colorNames[l.col], d: l.d })
                  : roomText.objects[i]
              }
            >
              <span aria-hidden="true">{game.room.objects[i]}</span>
              <b aria-hidden="true">{l.open ? l.d : "?"}</b>
            </button>
          )
        })}
        <button
          type="button"
          className={`es-item is-door${ready ? " is-ready" : ""}`}
          onClick={() => setGame({ ...game, cur: null, door: true, code: "", msg: "" })}
        >
          <DoorOpen size={22} aria-hidden="true" />
          <b>{t.door}</b>
        </button>
      </div>
      <p className="flex justify-center gap-4 text-sm font-semibold text-[var(--g-muted)]">
        <span>{fmt(t.hintsLeft, { n: game.hints })}</span>
        <span>{fmt(t.opened, { n: opened })}</span>
      </p>
      <p role="status" className="text-center text-sm italic text-[var(--g-muted)]">
        {ready ? t.narrateDone : t.narrate}
      </p>

      {lock && (
        <Modal
          open
          onClose={closeObject}
          title={roomText.objects[game.cur]}
          className={MODAL}
          bodyClassName="px-5 pb-5"
          fullScreenOnMobile={false}
        >
          <Puzzle
            game={game}
            lang={lang}
            t={t}
            speak={speak}
            onAnswer={(k) => setGame(answerLock(game, k))}
            onToken={token}
            onUndo={undo}
            onHint={() => setGame(hintLock(game))}
            onClose={closeObject}
          />
        </Modal>
      )}
      {game.door && (
        <Modal
          open
          onClose={() => setGame({ ...game, door: false })}
          title={t.door}
          className={MODAL}
          bodyClassName="px-5 pb-5"
          fullScreenOnMobile={false}
        >
          <DoorPad game={game} t={t} onKey={key} />
        </Modal>
      )}
    </MinigameShell>
  )
}

/** Đã đăng nhập thì chơi bản server (ServerEscapeGame), có lưu và có thưởng; khách chơi bản không lưu ở trên. */
const EscapeGamePage = () => <MinigameSource server={ServerEscapeGame} local={LocalEscapeGame} />

export default EscapeGamePage

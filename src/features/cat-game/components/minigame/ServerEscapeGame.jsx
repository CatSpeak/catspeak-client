import React, { useMemo, useState } from "react"
import { useParams } from "react-router-dom"
import { DoorOpen, Lightbulb, Lock, RotateCcw, Timer } from "lucide-react"
import Modal from "@/shared/components/ui/Modal"
import { fmt } from "../../i18n"
import useCatGameText from "../../hooks/useCatGameText"
import useSoloGame from "../../hooks/useSoloGame"
import useTicker from "../../hooks/useTicker"
import useCatGameState from "../../context/useCatGameState"
import { useGetEscapeRoomsQuery } from "../../api/catGameApi"
import { ESCAPE_ROOMS } from "../../constants/escapeRooms"
import { ESCAPE_GAME, clock } from "../../utils/escapeGame"
import { shuffle } from "../../utils/random"
import Cat from "../Cat"
import ServerErrorCard from "../ServerErrorCard"
import MinigameShell from "./MinigameShell"
import EscapeScene from "./EscapeScene"
import { DoorPad, MODAL, Stars, Swatch } from "./EscapeParts"
import { SoloActError, SoloStart } from "./SoloStatus"

/** Màu ổ khóa của server → vị trí màu của client (đỏ, xanh dương, xanh lá, vàng); mã cửa theo đúng thứ tự này. */
const COLOR = { red: 0, blue: 1, green: 2, yellow: 3 }
/** Dạng câu đố của server → nhãn dạng của client (`minigame.escape.types`). */
const TYPE = { reading: "read", listen: "listen", fill: "cloze", order: "order" }

/** Sao khi thoát, như server (UnlockEscapeRoomAsync): còn 2 gợi ý là 3 sao, còn 1 là 2 sao, không còn là 1 sao. */
const starsOf = (hintsLeft) => Math.max(1, hintsLeft + 1)

/**
 * Câu đố của một đồ vật ở server: chọn đáp án (đọc, nghe), gõ từ (điền) hoặc xếp mảnh (xếp câu). Server không gửi
 * cách đọc của câu nghe, và âm thanh của Word Atlas chưa được CSP cho phép, nên câu nghe được làm như câu chọn đáp án.
 */
const ServerPuzzle = ({ lang, obj, lock, options, busy, hints, onSolve, onHint, onClose }) => {
  const g = useCatGameText().minigame
  const t = g.escape
  const s = g.server
  const [text, setText] = useState("")
  const [built, setBuilt] = useState([])
  const p = obj.puzzle
  const color = t.colorNames[COLOR[obj.color]]
  const tokens = p.tokens || []
  return (
    <div className="flex flex-col gap-3">
      <p className="flex items-center gap-2 text-sm font-semibold text-[var(--g-muted)]">
        <Swatch col={COLOR[obj.color]} />
        {fmt(t.lockOf, { type: t.types[TYPE[p.type]] || p.type, color })}
      </p>
      {p.passage && (
        <div className="es-note" lang={lang}>
          {p.passage}
        </div>
      )}
      <p className="font-bold">{p.prompt}</p>

      {options && (
        <div className="grid gap-2">
          {options.map((o) => (
            <button
              key={o.id}
              type="button"
              className={`g-opt${lock.solved && lock.answer === o.id ? " is-right" : ""}`}
              disabled={lock.solved || busy}
              onClick={() => onSolve({ optionId: o.id })}
              lang={lang}
            >
              {o.text}
            </button>
          ))}
        </div>
      )}

      {p.type === "fill" && !lock.solved && (
        <form
          className="flex gap-2"
          onSubmit={(e) => {
            e.preventDefault()
            if (text.trim()) onSolve({ text: text.trim() })
          }}
        >
          <input
            value={text}
            onChange={(e) => setText(e.target.value)}
            aria-label={s.fillLabel}
            autoComplete="off"
            autoCapitalize="off"
            spellCheck="false"
            lang={lang}
            className="min-w-0 flex-1 rounded-xl border-2 border-[var(--g-line)] bg-[var(--g-card)] px-3 py-2 text-lg"
          />
          <button type="submit" className="g-btn is-small" disabled={busy || !text.trim()}>
            {s.answer}
          </button>
        </form>
      )}

      {p.type === "order" && (
        <>
          <div className="es-built" lang={lang} aria-live="polite">
            {built.length ? (
              <span>{built.map((id) => tokens.find((x) => x.id === id).text).join(lang === "en" ? " " : "")}</span>
            ) : (
              <em className="text-sm text-[var(--g-muted)]">{t.orderEmpty}</em>
            )}
          </div>
          <div className="flex flex-wrap gap-2">
            {tokens.map((x) => (
              <button
                key={x.id}
                type="button"
                className="g-opt es-tok"
                disabled={lock.solved || built.includes(x.id)}
                onClick={() => setBuilt([...built, x.id])}
                lang={lang}
              >
                {x.text}
              </button>
            ))}
          </div>
          {!lock.solved && built.length > 0 && (
            <div className="flex gap-2">
              <button type="button" className="g-btn is-ghost is-small" onClick={() => setBuilt([])}>
                <RotateCcw size={16} aria-hidden="true" />
                {t.undo}
              </button>
              {built.length === tokens.length && (
                <button
                  type="button"
                  className="g-btn is-small"
                  disabled={busy}
                  onClick={() => onSolve({ tokenIds: built }, () => setBuilt([]))}
                >
                  {s.answer}
                </button>
              )}
            </div>
          )}
        </>
      )}

      {lock.solved ? (
        <>
          <div className="es-ok" role="status">
            <span
              className="es-digit"
              style={{
                background: ESCAPE_GAME.colors[COLOR[obj.color]].bg,
                color: ESCAPE_GAME.colors[COLOR[obj.color]].ink,
              }}
            >
              {lock.digit}
            </span>
            <div className="text-sm">
              <b className="block text-base">{fmt(t.unlocked, { color })}</b>
              <span className="block">{fmt(t.digitIs, { color, d: lock.digit })}</span>
            </div>
          </div>
          <button type="button" className="g-btn w-full" onClick={onClose} data-autofocus>
            {t.backToRoom}
          </button>
        </>
      ) : (
        <>
          {lock.wrong && (
            <p role="alert" className="font-bold text-[var(--g-red)]">
              {s.escapeWrong}
            </p>
          )}
          {lock.hint && <p className="text-sm">💡 {lock.hint}</p>}
          <button
            type="button"
            className="g-btn is-ghost is-small self-start"
            onClick={onHint}
            disabled={hints <= 0 || Boolean(lock.hint) || busy}
          >
            <Lightbulb size={16} aria-hidden="true" />
            {fmt(t.hint, { n: hints })}
          </button>
        </>
      )}
    </div>
  )
}

const freshPlay = (session, openedAt, room) => ({
  for: session?.sessionId,
  locks: (session?.objects || []).map((o) => ({
    solved: o.solved,
    digit: o.digit,
    wrong: false,
    hint: "",
    answer: "",
  })),
  hints: session?.hintsLeft ?? 0,
  end: openedAt + (room?.durationSec || 0) * 1000,
  cur: null,
  door: false,
  code: "",
  msg: "",
  result: null,
})

/**
 * Minigame 7 ở server (POST /v1/games/solo/escape-room/*): chọn phòng trong danh sách server, server ra 4 câu đố,
 * chấm từng câu, giữ giờ và mã cửa. Mã cửa là các chữ số theo thứ tự màu đỏ, xanh dương, xanh lá, vàng. Sai không
 * bị trừ giờ; mỗi phòng 2 gợi ý. Phòng có cảnh vẽ sẵn (lib, lab, train) thì dùng cảnh của bản không lưu.
 */
const ServerEscapeGame = () => {
  const { lang } = useParams()
  const g = useCatGameText()
  const t = g.minigame.escape
  const s = g.minigame.server
  const state = useCatGameState()
  const rooms = useGetEscapeRoomsQuery({ lang })
  const solo = useSoloGame("escape-room", { autoStart: false })
  const { session } = solo
  const [room, setRoom] = useState(null)
  const [step, setStep] = useState("list")
  const [saved, setPlay] = useState(null)
  const [now, setNow] = useState(() => Date.now())
  const play = saved?.for === session?.sessionId ? saved : session ? freshPlay(session, solo.openedAt, room) : null
  // Luôn cập nhật từ state mới nhất: kết quả server về muộn không được ghi đè thao tác vừa làm (đóng hộp câu đố…).
  const set = (fn) =>
    setPlay((cur) => fn(cur?.for === session?.sessionId ? cur : freshPlay(session, solo.openedAt, room)))
  // Đáp án đúng của seed luôn là "a": xáo thứ tự một lần cho mỗi phiên để vị trí không lộ đáp án.
  const options = useMemo(
    () => (session?.objects || []).map((o) => (o.puzzle.options ? shuffle(o.puzzle.options) : null)),
    [session],
  )
  const local = ESCAPE_ROOMS.find((r) => r.id === room?.roomId)
  const names = local ? t.rooms[local.id] : null
  const objectName = (i) => names?.objects[i] || session.objects[i].titleVi
  const left = play ? Math.max(0, Math.round((play.end - now) / 1000)) : 0
  const playing = step === "play" && play && !play.result

  useTicker(playing, 500, (t0) => {
    setNow(t0)
    if (t0 < play.end) return
    // Hết giờ: server sẽ đánh dấu phiên hết hạn ở lần gọi kế tiếp; không có thưởng.
    set((p) => ({ ...p, result: { win: false }, cur: null, door: false }))
    solo.finish({}, { game: "escape", win: false, room: room.roomId, stars: 0 })
    setStep("end")
  })

  const solve = (i, answer, onWrong) =>
    solo.act("solve-object", { objectId: session.objects[i].objectId, answer }, (res) => {
      set((p) => ({
        ...p,
        locks: p.locks.map((l, j) =>
          j === i
            ? { ...l, solved: res.correct, digit: res.digit, wrong: !res.correct, answer: answer.optionId || "" }
            : l,
        ),
      }))
      if (!res.correct) onWrong?.()
    })

  const hint = (i) =>
    solo.act("hint", { objectId: session.objects[i].objectId }, (res) =>
      set((p) => ({
        ...p,
        hints: res.hintsLeft,
        locks: p.locks.map((l, j) => (j === i ? { ...l, hint: res.hintVi } : l)),
      })),
    )

  const key = (k) => {
    if (!playing || solo.busy) return
    if (k === "del") return set((p) => ({ ...p, code: p.code.slice(0, -1), msg: "" }))
    if (k !== "ok") return set((p) => (p.code.length < 4 ? { ...p, code: p.code + k, msg: "" } : p))
    if (play.code.length < 4) return set((p) => ({ ...p, msg: "needFour" }))
    solo.act("unlock", { code: play.code }, (res) => {
      if (!res.correct) {
        set((p) => ({ ...p, code: "", msg: p.locks.every((l) => l.solved) ? "wrongOrder" : "stillLocked" }))
        return
      }
      const stars = starsOf(play.hints)
      set((p) => ({ ...p, result: { win: true, stars, ...res }, door: false }))
      solo.finish(res, { game: "escape", win: true, room: room.roomId, stars })
      setStep("end")
    })
  }

  const pick = (r) => {
    setRoom(r)
    setStep("intro")
  }
  const enter = () => {
    solo.restart({ roomId: room.roomId })
    setNow(Date.now())
    setStep("play")
  }

  if (step === "list") {
    const items = rooms.data?.items || []
    return (
      <MinigameShell name={t.name}>
        <div className="es-hero rounded-2xl p-5 text-white">
          <p className="g-display text-2xl font-extrabold">{t.name}</p>
          <p className="mt-1">{fmt(t.hero, { lang: g.langNames[lang] })}</p>
        </div>
        {rooms.isError && <ServerErrorCard error={rooms.error} onRetry={rooms.refetch} />}
        <ul className="grid gap-3" aria-busy={rooms.isLoading}>
          {items.map((r) => {
            const known = ESCAPE_ROOMS.find((x) => x.id === r.roomId)
            return (
              <li key={r.roomId}>
                <button
                  type="button"
                  className={`es-room es-bg-${known ? r.roomId : "lib"} w-full`}
                  onClick={() => pick(r)}
                  disabled={r.locked}
                >
                  <span className="es-room-icon" aria-hidden="true">
                    {r.locked ? <Lock size={22} /> : known ? known.objects[0] : "🚪"}
                  </span>
                  <span className="min-w-0 flex-1 text-left">
                    <b className="block text-base">{known ? t.rooms[r.roomId].name : r.titleVi}</b>
                    <small className="block opacity-90">
                      {fmt(t.roomMeta, { level: r.level, min: Math.round(r.durationSec / 60) })}
                    </small>
                    <small className="block font-bold text-[#ffe27a]">
                      {r.locked
                        ? fmt(t.levelLocked, { level: r.level })
                        : r.escaped
                          ? fmt(s.bestTime, { t: clock(r.bestTimeSec) })
                          : t.notEscaped}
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
            {s.escapeRules.map((x) => (
              <li key={x}>{fmt(x, { hints: ESCAPE_GAME.hints })}</li>
            ))}
          </ul>
        </details>
      </MinigameShell>
    )
  }

  if (step === "intro")
    return (
      <MinigameShell name={t.name}>
        <section className={`es-intro es-bg-${local ? local.id : "lib"}`} aria-labelledby="es-intro">
          <span className="text-5xl" aria-hidden="true">
            {local ? local.objects[0] : "🚪"}
          </span>
          <h2 id="es-intro" className="g-display mt-2 text-2xl font-extrabold">
            {names ? names.name : room.titleVi}
          </h2>
          {names && <p className="mt-2">{names.intro}</p>}
          <p className="mt-2 text-sm font-bold opacity-90">
            {fmt(t.introMeta, { min: Math.round(room.durationSec / 60), level: room.level })}
          </p>
        </section>
        <button type="button" className="g-btn is-gold w-full" onClick={enter}>
          <DoorOpen size={20} aria-hidden="true" />
          {t.enter}
        </button>
        <button type="button" className="g-btn is-ghost w-full" onClick={() => setStep("list")}>
          {t.otherRoom}
        </button>
      </MinigameShell>
    )

  if (step === "end" && play?.result) {
    const { win } = play.result
    const solved = play.locks.filter((l) => l.solved).length
    return (
      <MinigameShell name={t.name}>
        <section className="g-card p-5 text-center" aria-labelledby="es-end">
          <Cat
            pose={win ? "cheer" : "down"}
            eyes={win ? "happy" : "open"}
            mouth={win ? "open" : "o"}
            skin={state.skin}
            props={state.wear}
            say={win ? t.catWin : t.catLose}
            className="mx-auto w-32"
          />
          <h2 id="es-end" className="g-display mt-2 text-2xl font-extrabold">
            {win ? fmt(t.escaped, { name: names ? names.name : room.titleVi }) : t.timeUp}
          </h2>
          {win && (
            <div className="mt-3">
              <Stars n={play.result.stars} label={fmt(t.starsOf, { n: play.result.stars })} />
            </div>
          )}
          <dl className="mt-3 grid grid-cols-3 gap-2">
            {[
              [t.locksOpen, `${solved}/4`],
              [s.timeUsed, win ? clock(play.result.timeUsedSec) : "—"],
              [t.reward, `+${play.result.reward?.xp || 0} XP`],
            ].map(([k, v]) => (
              <div key={k} className="rounded-xl bg-[var(--g-chip)] p-2">
                <dt className="text-xs text-[var(--g-muted)]">{k}</dt>
                <dd className="g-display text-xl font-extrabold tabular-nums">{v}</dd>
              </div>
            ))}
          </dl>
        </section>
        <button type="button" className="g-btn is-gold w-full" onClick={enter}>
          {t.again}
        </button>
        <button type="button" className="g-btn is-ghost w-full" onClick={() => setStep("list")}>
          {t.otherRoom}
        </button>
      </MinigameShell>
    )
  }

  // Trong phòng.
  const ready = play?.locks.every((l) => l.solved)
  const opened = play ? play.locks.filter((l) => l.solved).length : 0
  const scene = play &&
    local && {
      room: local,
      locks: play.locks.map((l, i) => ({ col: COLOR[session.objects[i].color], open: l.solved, d: l.digit })),
    }
  const open = (i) => set((p) => ({ ...p, cur: i, door: false }))
  return (
    <MinigameShell
      name={t.name}
      width="max-w-3xl"
      extra={
        play && (
          <span
            role="timer"
            className={`g-tag tabular-nums ${left <= 60 ? "es-low" : ""}`}
            aria-label={fmt(t.timeLeft, { t: clock(left) })}
          >
            <Timer size={16} aria-hidden="true" />
            {clock(left)}
          </span>
        )
      }
    >
      <SoloStart solo={solo} />
      {play && (
        <>
          <h2 className="sr-only">{names ? names.name : room.titleVi}</h2>
          {scene && (
            <EscapeScene
              game={scene}
              onObject={open}
              onDoor={() => set((p) => ({ ...p, door: true, code: "", msg: "" }))}
            />
          )}
          <div className="es-inv" role="group" aria-label={t.inventory}>
            {play.locks.map((l, i) => {
              const col = COLOR[session.objects[i].color]
              return (
                <button
                  key={i}
                  type="button"
                  className={`es-item${l.solved ? " is-got" : ""}`}
                  style={{ "--c": ESCAPE_GAME.colors[col].bg }}
                  onClick={() => open(i)}
                  aria-label={
                    l.solved
                      ? fmt(t.objectOpened, { name: objectName(i), color: t.colorNames[col], d: l.digit })
                      : objectName(i)
                  }
                >
                  <span aria-hidden="true">{local ? local.objects[i] : "🔒"}</span>
                  <b aria-hidden="true">{l.solved ? l.digit : "?"}</b>
                </button>
              )
            })}
            <button
              type="button"
              className={`es-item is-door${ready ? " is-ready" : ""}`}
              onClick={() => set((p) => ({ ...p, cur: null, door: true, code: "", msg: "" }))}
            >
              <DoorOpen size={22} aria-hidden="true" />
              <b>{t.door}</b>
            </button>
          </div>
          <p className="flex justify-center gap-4 text-sm font-semibold text-[var(--g-muted)]">
            <span>{fmt(t.hintsLeft, { n: play.hints })}</span>
            <span>{fmt(t.opened, { n: opened })}</span>
          </p>
          <p role="status" className="text-center text-sm italic text-[var(--g-muted)]">
            {ready ? t.narrateDone : t.narrate}
          </p>
          <SoloActError solo={solo} onNewGame={enter} />

          {play.cur !== null && (
            <Modal
              open
              onClose={() => set((p) => ({ ...p, cur: null }))}
              title={objectName(play.cur)}
              className={MODAL}
              bodyClassName="px-5 pb-5"
              fullScreenOnMobile={false}
            >
              <ServerPuzzle
                key={play.cur}
                lang={lang}
                obj={session.objects[play.cur]}
                lock={play.locks[play.cur]}
                options={options[play.cur]}
                busy={solo.busy}
                hints={play.hints}
                onSolve={(answer, onWrong) => solve(play.cur, answer, onWrong)}
                onHint={() => hint(play.cur)}
                onClose={() => set((p) => ({ ...p, cur: null }))}
              />
            </Modal>
          )}
          {play.door && (
            <Modal
              open
              onClose={() => set((p) => ({ ...p, door: false }))}
              title={t.door}
              className={MODAL}
              bodyClassName="px-5 pb-5"
              fullScreenOnMobile={false}
            >
              <DoorPad game={play} t={t} onKey={key} />
            </Modal>
          )}
        </>
      )}
    </MinigameShell>
  )
}

export default ServerEscapeGame

import React, { useCallback, useState } from "react"
import { useParams } from "react-router-dom"
import { fmt } from "../../i18n"
import useCatGameText from "../../hooks/useCatGameText"
import useSoloGame, { errorCodeOf } from "../../hooks/useSoloGame"
import useCatGameState from "../../context/useCatGameState"
import SpeakButton from "../SpeakButton"
import MinigameShell from "./MinigameShell"
import WordGameBoard from "./WordGameBoard"
import { SoloActError, SoloStart } from "./SoloStatus"

/** Kết quả từng ô của server (EvaluateWordleTwoPass) → mã màu của bảng. */
const SCORE = { g: "hit", y: "near", x: "miss" }

const empty = { rows: [], cur: [], msg: "", meaning: "", end: null }

/**
 * Minigame 1 ở server (POST /v1/games/solo/wordle/*): server chọn từ theo cấp đang học, chấm từng lượt và cộng thưởng
 * khi ván xong. Từ đoán phải có trong từ điển của server; từ không có thì không mất lượt. Gợi ý nghĩa không mất XP,
 * mỗi ván một lần. Tiếng Trung, tiếng Nhật chọn chữ trong khay server gửi.
 */
const ServerWordGame = ({ onLocal }) => {
  const { lang } = useParams()
  const g = useCatGameText()
  const t = g.minigame.word
  const s = g.minigame.server
  const stat = useCatGameState().minigames.word?.[lang]
  const solo = useSoloGame("wordle")
  const { session } = solo
  const [round, setRound] = useState({ for: null, ...empty })
  const r = round.for === session?.sessionId ? round : { for: session?.sessionId, ...empty }
  const len = session?.wordLength || 0
  const done = Boolean(r.end)

  const update = useCallback(
    (fn) => setRound((cur) => fn(cur.for === session?.sessionId ? cur : { for: session?.sessionId, ...empty })),
    [session],
  )
  const type = useCallback(
    (c) => update((x) => (x.end || x.cur.length >= len ? x : { ...x, cur: [...x.cur, c], msg: "" })),
    [update, len],
  )
  const erase = useCallback(() => update((x) => (x.end ? x : { ...x, cur: x.cur.slice(0, -1), msg: "" })), [update])

  const enter = useCallback(() => {
    if (done || solo.busy) return
    if (r.cur.length < len) {
      update((x) => ({ ...x, msg: fmt(t.needMore, { n: len }) }))
      return
    }
    const guess = r.cur
    const onData = (res, error) => {
      // Từ không có trong từ điển: server không tính lượt, giữ chữ đã gõ để sửa.
      if (!res) {
        if (errorCodeOf(error) === "GAME_INVALID_WORD") update((x) => ({ ...x, msg: s.invalidWord }))
        return
      }
      const row = { guess, score: res.result.map((c) => SCORE[c]) }
      const end =
        res.status === "playing" ? null : { win: res.status === "won", solution: res.solution, reward: res.reward }
      update((x) => ({ ...x, rows: [...x.rows, row], cur: [], msg: "", end }))
      if (end) solo.finish(res, { game: "word", win: end.win })
    }
    solo.act("guess", { guess: guess.join("") }, onData, ["GAME_INVALID_WORD"])
  }, [done, solo, r.cur, len, update, t, s])

  const hint = () => solo.act("hint", {}, (res) => update((x) => ({ ...x, meaning: res.meaningVi })))

  const rule = lang === "en" ? t.ruleEn : fmt(s.wordRule, { n: len })

  return (
    <MinigameShell
      name={t.name}
      saved
      extra={<span className="g-tag shrink-0 tabular-nums">{fmt(t.streak, { n: stat?.streak || 0 })}</span>}
    >
      <SoloStart solo={solo} onLocal={onLocal} />
      {session && (
        <WordGameBoard
          lang={lang}
          rule={rule}
          len={len}
          rows={r.rows}
          cur={r.cur}
          done={done}
          tray={session.characterTray}
          msg={r.msg}
          busy={solo.busy}
          hint={{
            onClick: hint,
            disabled: Boolean(r.meaning) || solo.busy,
            label: r.meaning ? fmt(t.hintShown, { meaning: r.meaning }) : s.hintFree,
          }}
          onType={type}
          onErase={erase}
          onEnter={enter}
          end={
            r.end && (
              <section
                className={`g-card w-full p-5 text-center ${r.end.win ? "border-[var(--g-ok)]" : ""}`}
                aria-labelledby="wg-end"
              >
                <h2 id="wg-end" className="g-display text-xl font-extrabold">
                  {r.end.win ? t.win : t.lose}
                </h2>
                <p className="mt-1 text-2xl font-bold" lang={lang}>
                  {r.end.solution.word}
                </p>
                {r.end.solution.reading && <p className="text-sm text-[var(--g-muted)]">{r.end.solution.reading}</p>}
                <p className="mt-1">{r.end.solution.meaningVi}</p>
                <p className="mt-1 text-sm text-[var(--g-muted)] tabular-nums">
                  {fmt(s.reward, { xp: r.end.reward?.xp || 0, food: r.end.reward?.food || 0 })}
                </p>
                <div className="mt-4 flex justify-center gap-3">
                  <SpeakButton text={r.end.solution.word} lang={lang} label={r.end.solution.word} size="lg" />
                  <button type="button" className="g-btn" onClick={() => solo.restart()}>
                    {t.again}
                  </button>
                </div>
              </section>
            )
          }
        />
      )}
      <SoloActError solo={solo} onNewGame={() => solo.restart()} />
    </MinigameShell>
  )
}

export default ServerWordGame

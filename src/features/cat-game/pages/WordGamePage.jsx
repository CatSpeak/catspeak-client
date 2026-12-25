import React, { useCallback, useMemo, useState } from "react"
import { useParams } from "react-router-dom"
import { fmt } from "../i18n"
import useCatGameText from "../hooks/useCatGameText"
import useLessonLookup from "../hooks/useLessonLookup"
import useCatGameState from "../context/useCatGameState"
import useCatGameDispatch from "../context/useCatGameDispatch"
import { WORD_GAME, letterTray, scoreGuess, wordCandidates, wordGameXp } from "../utils/wordGame"
import SpeakButton from "../components/SpeakButton"
import MinigameShell from "../components/minigame/MinigameShell"
import MinigameSource from "../components/minigame/MinigameSource"
import WordGameBoard from "../components/minigame/WordGameBoard"
import ServerWordGame from "../components/minigame/ServerWordGame"

const newRound = (candidates) => {
  const answer = candidates[Math.floor(Math.random() * candidates.length)]
  return { answer, rows: [], cur: [], hint: false, done: false, win: false, msg: "", xp: 0 }
}

/**
 * Minigame 1 không lưu: từ ra đề lấy từ nội dung bài học, chấm và tính XP ở máy (prototype: 218-wordle.js).
 * Tiếng Anh gõ bằng bàn phím máy hoặc bàn phím trên màn; tiếng Trung, tiếng Nhật chọn chữ trong khay 16 ô.
 */
const LocalWordGame = () => {
  const { lang } = useParams()
  const g = useCatGameText()
  const t = g.minigame.word
  const dispatch = useCatGameDispatch()
  const stat = useCatGameState().minigames.word?.[lang]
  const { unitsOf } = useLessonLookup(lang)
  const candidates = useMemo(() => wordCandidates(lang, unitsOf), [lang, unitsOf])
  const [round, setRound] = useState(() => newRound(candidates))
  const { answer, rows, cur, done } = round
  const len = answer.key.length
  const tray = useMemo(() => (lang === "en" ? null : letterTray(answer, candidates)), [lang, answer, candidates])

  const type = useCallback(
    (c) => setRound((r) => (r.done || r.cur.length >= r.answer.key.length ? r : { ...r, cur: [...r.cur, c], msg: "" })),
    [],
  )
  const erase = useCallback(() => setRound((r) => (r.done ? r : { ...r, cur: r.cur.slice(0, -1), msg: "" })), [])
  const enter = useCallback(() => {
    if (round.done) return
    if (round.cur.length < len) {
      setRound((r) => ({ ...r, msg: fmt(t.needMore, { n: len }) }))
      return
    }
    const score = scoreGuess(round.cur, round.answer.key)
    const nextRows = [...round.rows, { guess: round.cur, score }]
    const win = score.every((s) => s === "hit")
    const over = win || nextRows.length >= WORD_GAME.tries
    const xp = over ? wordGameXp(win, nextRows.length, round.hint) : 0
    setRound({ ...round, rows: nextRows, cur: [], msg: "", done: over, win, xp })
    if (over) dispatch({ type: "minigameFinished", game: "word", lang, win, xp })
  }, [round, len, t, dispatch, lang])

  const rule = { en: t.ruleEn, ja: fmt(t.ruleJa, { n: len }), zh: t.ruleZh }[lang]

  return (
    <MinigameShell
      name={t.name}
      extra={<span className="g-tag shrink-0 tabular-nums">{fmt(t.streak, { n: stat?.streak || 0 })}</span>}
    >
      <WordGameBoard
        lang={lang}
        rule={rule}
        len={len}
        rows={rows}
        cur={cur}
        done={done}
        tray={tray}
        msg={round.msg}
        pinyin={lang === "zh" ? answer.py : null}
        hint={{
          onClick: () => setRound((r) => ({ ...r, hint: true })),
          disabled: round.hint,
          label: round.hint ? fmt(t.hintShown, { meaning: answer.m }) : fmt(t.hint, { n: WORD_GAME.hintCost }),
        }}
        onType={type}
        onErase={erase}
        onEnter={enter}
        end={
          <section
            className={`g-card w-full p-5 text-center ${round.win ? "border-[var(--g-ok)]" : ""}`}
            aria-labelledby="wg-end"
          >
            <h2 id="wg-end" className="g-display text-xl font-extrabold">
              {round.win ? t.win : t.lose}
            </h2>
            <p className="mt-1 text-2xl font-bold" lang={lang}>
              {answer.w}
            </p>
            {answer.r && <p className="text-sm text-[var(--g-muted)]">{answer.r}</p>}
            <p className="mt-1">{answer.m}</p>
            <p className="mt-1 text-sm text-[var(--g-muted)] tabular-nums">
              {fmt(t.result, { xp: round.xp, n: rows.length, tries: WORD_GAME.tries })}
            </p>
            <div className="mt-4 flex justify-center gap-3">
              <SpeakButton text={answer.w} lang={lang} label={answer.w} size="lg" />
              <button type="button" className="g-btn" onClick={() => setRound(newRound(candidates))}>
                {t.again}
              </button>
            </div>
          </section>
        }
      />
    </MinigameShell>
  )
}

/**
 * /:lang/game/play/minigame/word — Minigame 1: đoán từ trong 6 lượt. Đã đăng nhập thì server ra đề và chấm
 * (ServerWordGame), không thì chơi không lưu. Tên game để trung tính, chờ đặt tên chính thức.
 */
const WordGamePage = () => <MinigameSource server={ServerWordGame} local={LocalWordGame} />

export default WordGamePage

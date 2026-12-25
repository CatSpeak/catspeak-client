import React, { useState } from "react"
import { Link } from "react-router-dom"
import { Check, ChevronLeft, ChevronRight, Eraser, Eye, EyeOff, Info, RotateCcw, Undo2 } from "lucide-react"
import { fmt } from "../../i18n"
import useLearnText from "../../hooks/useLearnText"
import useCatGameState from "../../context/useCatGameState"
import useCatGameDispatch from "../../context/useCatGameDispatch"
import SpeakButton from "../SpeakButton"
import { BTN_SECONDARY, PANEL, TEXT_MUTED, TEXT_STRONG } from "../ui"
import WritingBoard from "./WritingBoard"

/** Nghe đọc theo cách đọc: kana đọc chính nó; Hán tự tiếng Nhật đọc phần âm (bỏ ký hiệu ・). */
const spokenForm = (lang, ch) =>
  lang === "ja" && ch.r && /[\u3040-\u30ff]/.test(ch.r) ? ch.r.split(/[・、\s]/)[0] : ch.c

/**
 * Bảng viết một chữ (prototype: vWrite): bảng bên trái; thông tin chữ, nút đã viết và dải chữ bên phải (từ `lg`).
 * Dùng cho cả bộ chữ của mục Viết chữ và bộ chữ của một bài Giáo trình; `hrefOf(i)` là link tới chữ thứ i.
 * Nên đặt `key` theo bộ chữ và vị trí để bảng xoá nét khi đổi chữ.
 */
const WritingPad = ({ lang, chars, index, hrefOf }) => {
  const w = useLearnText().writing
  const written = useCatGameState().written[lang]
  const dispatch = useCatGameDispatch()
  const ch = chars[index]
  const isWritten = Boolean(written[ch.c])
  const [strokes, setStrokes] = useState([])
  const [showGuide, setShowGuide] = useState(true)
  const prev = index > 0 ? index - 1 : null
  const next = index < chars.length - 1 ? index + 1 : null
  const stripStart = Math.max(0, Math.min(index - 4, chars.length - 9))

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_360px] lg:items-start">
      <section className={`${PANEL} flex flex-col items-center gap-4 p-5 lg:p-8`}>
        <WritingBoard
          char={ch.c}
          lang={lang}
          showGuide={showGuide}
          strokes={strokes}
          onChange={setStrokes}
          label={fmt(w.board, { char: ch.c })}
        />
        <div className="flex flex-wrap justify-center gap-2">
          <button
            type="button"
            onClick={() => setStrokes((s) => s.slice(0, -1))}
            disabled={!strokes.length}
            className={BTN_SECONDARY}
          >
            <Undo2 size={16} aria-hidden="true" />
            {w.undo}
          </button>
          <button type="button" onClick={() => setStrokes([])} disabled={!strokes.length} className={BTN_SECONDARY}>
            <Eraser size={16} aria-hidden="true" />
            {w.clear}
          </button>
          <button type="button" onClick={() => setShowGuide((v) => !v)} className={BTN_SECONDARY}>
            {showGuide ? <EyeOff size={16} aria-hidden="true" /> : <Eye size={16} aria-hidden="true" />}
            {showGuide ? w.hideGuide : w.showGuide}
          </button>
        </div>
      </section>

      <aside className="flex flex-col gap-4 lg:sticky lg:top-24">
        <section className={`${PANEL} p-6`}>
          <div className="flex items-center gap-4">
            <span className={`text-7xl leading-none ${TEXT_STRONG}`} lang={lang}>
              {ch.c}
            </span>
            <SpeakButton
              text={spokenForm(lang, ch.sim ? { ...ch, c: ch.sim } : ch)}
              lang={lang}
              size="lg"
              label={ch.c}
            />
          </div>
          <dl className="mt-5 grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-sm">
            {ch.r && (
              <>
                <dt className={TEXT_MUTED}>{w.reading}</dt>
                <dd className={`font-semibold ${TEXT_STRONG}`}>{ch.r}</dd>
              </>
            )}
            {ch.m && (
              <>
                <dt className={TEXT_MUTED}>{w.meaning}</dt>
                <dd className={`font-semibold ${TEXT_STRONG}`}>{ch.m}</dd>
              </>
            )}
            {ch.sim && (
              <>
                <dt className={TEXT_MUTED}>{w.simplified.label}</dt>
                <dd className={`font-semibold ${TEXT_STRONG}`} lang={lang}>
                  {ch.sim}
                </dd>
              </>
            )}
          </dl>
          {ch.same && <p className={`mt-2 text-sm ${TEXT_MUTED}`}>{w.traditional.same}</p>}
          <button
            type="button"
            aria-pressed={isWritten}
            onClick={() => dispatch({ type: "charWritten", lang, char: ch.c, value: !isWritten })}
            className={`mt-5 flex w-full items-center justify-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-semibold cursor-pointer ${
              isWritten
                ? "border-emerald-600 bg-emerald-50 text-emerald-700 dark:border-emerald-400 dark:bg-emerald-950/40 dark:text-emerald-300"
                : "border-[var(--g-red)] bg-[var(--g-red)] text-white hover:opacity-90"
            }`}
          >
            {isWritten ? <RotateCcw size={16} aria-hidden="true" /> : <Check size={16} aria-hidden="true" />}
            {isWritten ? w.markUndo : w.markDone}
          </button>
          <div className="mt-4 flex items-center justify-between gap-2">
            {prev !== null ? (
              <Link to={hrefOf(prev)} className={BTN_SECONDARY}>
                <ChevronLeft size={16} aria-hidden="true" />
                {w.prev}
              </Link>
            ) : (
              <span />
            )}
            <span className={`text-sm tabular-nums ${TEXT_MUTED}`}>
              {fmt(w.position, { current: index + 1, total: chars.length })}
            </span>
            {next !== null ? (
              <Link to={hrefOf(next)} className={BTN_SECONDARY}>
                {w.next}
                <ChevronRight size={16} aria-hidden="true" />
              </Link>
            ) : (
              <span />
            )}
          </div>
          <ol className="mt-5 grid grid-cols-9 gap-1">
            {chars.slice(stripStart, stripStart + 9).map((c, k) => {
              const i = stripStart + k
              const done = Boolean(written[c.c])
              return (
                <li key={i}>
                  <Link
                    to={hrefOf(i)}
                    aria-current={i === index ? "true" : undefined}
                    aria-label={done ? fmt(w.writtenChar, { char: c.c }) : c.c}
                    className={`flex aspect-square items-center justify-center rounded-lg text-base ${
                      i === index
                        ? "bg-[var(--g-red)] text-white"
                        : done
                          ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300"
                          : "bg-[var(--g-chip)] text-[var(--g-ink)]"
                    }`}
                    lang={lang}
                  >
                    {c.c}
                  </Link>
                </li>
              )
            })}
          </ol>
        </section>
        <p className={`flex gap-2 text-xs ${TEXT_MUTED}`}>
          <Info size={14} className="mt-0.5 shrink-0" aria-hidden="true" />
          {w.strokeNote}
        </p>
      </aside>
    </div>
  )
}

export default WritingPad

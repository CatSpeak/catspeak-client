import React, { useState } from "react"
import { Check, X } from "lucide-react"
import useLearnText from "../../hooks/useLearnText"
import { fmt } from "../../i18n"
import { OPTION_BASE, OPTION_IDLE, OPTION_OK, OPTION_BAD, OPTION_SELECTED } from "../ui"

/** Màu cặp nằm trong catGame.css (.g-opt.is-pair-N): class Tailwind thua độ ưu tiên của .cs-game .g-opt. */
const PAIR_COLORS = ["is-pair-0", "is-pair-1", "is-pair-2", "is-pair-3", "is-pair-4", "is-pair-5"]

/** Số cặp ở góc ô, hai ô của một cặp cùng số. Chỉ dùng khi số cặp vượt số màu (màu bắt đầu lặp). */
const PairNumber = ({ n }) => (
  <span
    className="absolute right-1.5 top-1.5 flex size-5 items-center justify-center rounded-full bg-[var(--g-ink)] text-[11px] font-bold leading-none text-[var(--g-card)] tabular-nums"
    aria-hidden="true"
  >
    {n}
  </span>
)

/**
 * match (prototype: case 'match' trong 043-man-lam-bai-va-ket-qua.js): cột trái là từ, cột phải là nghĩa đã xáo.
 * Chọn một ô trái rồi một ô phải để nối (nghĩa đã nối với từ khác thì chuyển sang); bấm lại ô đã nối để gỡ. `answer.pairs` = { chỉ số trái: chỉ số phải }.
 * Hai ô của một cặp cùng màu (màu theo ô trái). Trình đọc màn hình nghe thêm "đã nối với …" (chữ ẩn), nên cặp nối
 * không chỉ dựa vào màu với người không nhìn thấy; chấm xong thì có dấu ✓ / ✗. Có 6 màu; câu nhiều hơn 6 cặp thì
 * màu lặp lại nên hai ô của một cặp có thêm số ở góc (số theo vị trí ô trái).
 */
const MatchQuestion = ({ item, lang, answer, onAnswer, checked }) => {
  const g = useLearnText().exercise
  const { q, right } = item
  const pairs = answer.pairs || {}
  const numbered = q.p.length > PAIR_COLORS.length
  const [active, setActive] = useState(null)
  const pairOfRight = (r) => {
    const l = Object.keys(pairs).find((k) => pairs[k] === r)
    return l === undefined ? undefined : Number(l)
  }

  // Câu của FE: trái l nối đúng với phải l. Câu của server: đáp án đúng `q.k` chỉ có sau khi chấm.
  const isRight = (l) => (q.k ? q.k[l] === pairs[l] : pairs[l] === l)

  // Màu theo chỉ số ô trái nên gỡ một cặp không làm các cặp khác đổi màu.
  const pairTone = (l) => {
    if (checked) return isRight(l) ? OPTION_OK : OPTION_BAD
    return PAIR_COLORS[l % PAIR_COLORS.length]
  }
  const leftTone = (l) => (pairs[l] !== undefined ? pairTone(l) : active === l ? OPTION_SELECTED : OPTION_IDLE)
  const rightTone = (r) => {
    const l = pairOfRight(r)
    return l === undefined ? OPTION_IDLE : pairTone(l)
  }

  const unpair = (l) => {
    const next = { ...pairs }
    delete next[l]
    onAnswer({ pairs: next })
  }

  const clickLeft = (l) => {
    if (pairs[l] !== undefined) unpair(l)
    else setActive(active === l ? null : l)
  }

  // Đang chọn một từ: bấm nghĩa nào cũng nối luôn, nghĩa đó đang nối với từ khác thì chuyển sang từ đang chọn.
  // Không chọn từ nào: bấm nghĩa đã nối để gỡ.
  const clickRight = (r) => {
    const owner = pairOfRight(r)
    if (active === null) {
      if (owner !== undefined) unpair(owner)
      return
    }
    const next = { ...pairs, [active]: r }
    if (owner !== undefined && owner !== active) delete next[owner]
    onAnswer({ pairs: next })
    setActive(null)
  }

  return (
    <div>
      <div className="grid grid-cols-2 gap-3 lg:gap-6">
        <div className="flex flex-col gap-3">
          {q.p.map(([word], l) => {
            const r = pairs[l]
            const ok = isRight(l)
            return (
              <button
                key={word}
                type="button"
                disabled={checked}
                aria-pressed={active === l}
                onClick={() => clickLeft(l)}
                className={`${OPTION_BASE} justify-center border-2 text-center font-semibold ${numbered ? "px-8" : ""} ${leftTone(l)}`}
              >
                <span className="flex items-center justify-center gap-1.5">
                  <span lang={lang}>{word}</span>
                  {checked && r !== undefined && (
                    <>
                      {ok ? (
                        <Check size={16} strokeWidth={3} aria-hidden="true" />
                      ) : (
                        <X size={16} strokeWidth={3} aria-hidden="true" />
                      )}
                      <span className="sr-only">{ok ? g.correct : g.wrong}</span>
                    </>
                  )}
                </span>
                {r !== undefined && <span className="sr-only">{fmt(g.pairedWith, { x: q.p[r][1] })}</span>}
                {numbered && r !== undefined && <PairNumber n={l + 1} />}
              </button>
            )
          })}
        </div>
        <div className="flex flex-col gap-3">
          {right.map((r) => (
            <button
              key={q.p[r][1]}
              type="button"
              disabled={checked}
              onClick={() => clickRight(r)}
              className={`${OPTION_BASE} justify-center border-2 text-center ${numbered ? "px-8" : ""} ${rightTone(r)}`}
            >
              {q.p[r][1]}
              {pairOfRight(r) !== undefined && (
                <span className="sr-only">{fmt(g.pairedWith, { x: q.p[pairOfRight(r)][0] })}</span>
              )}
              {numbered && pairOfRight(r) !== undefined && <PairNumber n={pairOfRight(r) + 1} />}
            </button>
          ))}
        </div>
      </div>
      {!checked && <p className="mt-3 text-center text-xs text-[var(--g-muted)]">{g.matchHint}</p>}
    </div>
  )
}

export default MatchQuestion

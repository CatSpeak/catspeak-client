import React, { useEffect } from "react"
import { Delete, Lightbulb } from "lucide-react"
import useCatGameText from "../../hooks/useCatGameText"
import { WORD_GAME, keyStates } from "../../utils/wordGame"

const QWERTY = ["qwertyuiop", "asdfghjkl", "zxcvbnm"]

/** Màu ô theo kết quả: đúng chỗ là xanh, có nhưng sai chỗ là vàng, không có là xám. Chữ trên ô luôn đọc được. */
const TILE = {
  hit: "border-[var(--g-ok)] bg-[var(--g-ok)] text-white",
  near: "border-[var(--g-gold)] bg-[var(--g-gold)] text-[#3a2300]",
  miss: "border-[var(--g-line)] bg-[var(--g-line)] text-[var(--g-muted)]",
}

/**
 * Bảng của Minigame 1, dùng chung cho bản không lưu và bản server: luật, chú thích màu, bảng đoán, thông báo,
 * gợi ý, bàn phím (tiếng Anh) hoặc khay chữ (tiếng Trung, tiếng Nhật). Khi ván xong thì thay gợi ý và bàn phím bằng
 * `end`. `rows[{ guess[], score[hit|near|miss] }]`; `pinyin[i]` hiện dưới ô đúng chỗ (tiếng Trung, nếu có).
 */
const WordGameBoard = ({
  lang,
  rule,
  len,
  rows,
  cur,
  done,
  tray,
  msg,
  busy = false,
  hint,
  onType,
  onErase,
  onEnter,
  pinyin,
  end,
}) => {
  const t = useCatGameText().minigame.word
  const keys = keyStates(rows)

  useEffect(() => {
    if (lang !== "en" || done) return undefined
    const onKey = (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return
      if (e.key === "Enter") onEnter()
      else if (e.key === "Backspace") onErase()
      else if (/^[a-zA-Z]$/.test(e.key)) onType(e.key.toLowerCase())
      else return
      e.preventDefault()
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [lang, done, onEnter, onErase, onType])

  const show = (c) => (lang === "en" ? c.toUpperCase() : c)
  const keyClass = (c) => (keys[c] ? TILE[keys[c]] : "border-[var(--g-line)] bg-[var(--g-card)] text-[var(--g-ink)]")

  return (
    <div className="flex flex-col items-center gap-4">
      <p className="text-center text-sm text-[var(--g-muted)]">{rule}</p>
      <ul className="flex flex-wrap justify-center gap-2 text-xs" aria-label={t.legendLabel}>
        {["hit", "near", "miss"].map((k) => (
          <li key={k} className="flex items-center gap-1.5">
            <span className={`size-4 rounded border-2 ${TILE[k]}`} aria-hidden="true" />
            {t.legend[k]}
          </li>
        ))}
      </ul>

      <ol className="flex flex-col gap-1.5" aria-label={t.board}>
        {Array.from({ length: WORD_GAME.tries }, (_, r) => {
          const row = rows[r]
          const typing = r === rows.length && !done
          return (
            <li key={r} className="grid gap-1.5" style={{ gridTemplateColumns: `repeat(${len}, minmax(0, 1fr))` }}>
              {Array.from({ length: len }, (_, i) => {
                const c = row ? row.guess[i] : typing ? cur[i] : ""
                const state = row?.score[i]
                return (
                  <span
                    key={i}
                    className={`flex size-12 flex-col items-center justify-center rounded-xl border-2 text-xl font-extrabold sm:size-14 ${
                      state
                        ? TILE[state]
                        : c
                          ? "border-[var(--g-muted)] bg-[var(--g-card)]"
                          : "border-[var(--g-line)] bg-[var(--g-card)]"
                    }`}
                    lang={lang}
                    aria-label={c ? (state ? `${show(c)}, ${t.legend[state]}` : show(c)) : undefined}
                  >
                    {c ? show(c) : ""}
                    {state === "hit" && pinyin?.[i] && (
                      <small className="text-[10px] font-semibold leading-none">{pinyin[i]}</small>
                    )}
                  </span>
                )
              })}
            </li>
          )
        })}
      </ol>

      <p role="status" className="min-h-5 text-center text-sm">
        {msg}
      </p>

      {done ? (
        end
      ) : (
        <>
          <button
            type="button"
            className="flex items-center gap-1.5 text-sm font-semibold text-[var(--g-acc)] underline-offset-2 hover:underline"
            onClick={hint.onClick}
            disabled={hint.disabled}
          >
            <Lightbulb size={16} aria-hidden="true" />
            {hint.label}
          </button>
          <div className="flex w-full flex-col gap-1.5" aria-label={t.keyboard} role="group" aria-busy={busy}>
            {lang === "en" ? (
              QWERTY.map((row, ri) => (
                <div key={row} className="flex justify-center gap-1">
                  {ri === 2 && (
                    <button type="button" onClick={onEnter} disabled={busy} className="g-btn is-small !px-3">
                      {t.enter}
                    </button>
                  )}
                  {[...row].map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => onType(c)}
                      className={`h-12 min-w-0 flex-1 rounded-lg border-2 text-sm font-bold sm:max-w-11 ${keyClass(c)}`}
                    >
                      {c.toUpperCase()}
                    </button>
                  ))}
                  {ri === 2 && (
                    <button
                      type="button"
                      onClick={onErase}
                      aria-label={t.erase}
                      className="g-btn is-ghost is-small !px-3"
                    >
                      <Delete size={18} aria-hidden="true" />
                    </button>
                  )}
                </div>
              ))
            ) : (
              <>
                <div className="grid grid-cols-8 gap-1.5" lang={lang}>
                  {tray.map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => onType(c)}
                      className={`h-12 rounded-lg border-2 text-xl font-bold ${keyClass(c)}`}
                    >
                      {c}
                    </button>
                  ))}
                </div>
                <div className="mt-1 grid grid-cols-2 gap-2">
                  <button type="button" onClick={onErase} className="g-btn is-ghost is-small">
                    <Delete size={18} aria-hidden="true" />
                    {t.erase}
                  </button>
                  <button type="button" onClick={onEnter} disabled={busy} className="g-btn is-small">
                    {t.enter}
                  </button>
                </div>
              </>
            )}
          </div>
        </>
      )}
    </div>
  )
}

export default WordGameBoard

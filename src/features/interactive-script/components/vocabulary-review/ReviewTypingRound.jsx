import React, { useEffect, useRef, useState } from "react"
import { ChevronLeft, Delete, Eraser, Volume2 } from "lucide-react"
import IconButton from "@/shared/components/ui/buttons/IconButton"
import Label from "@/shared/components/ui/Label"
import ProgressBar from "@/shared/components/ui/ProgressBar"
import { charCount, charStates, isComplete, maskChar, typingDelta, typingMetrics, typingRating } from "../../utils/reviewTyping"
import { MODE_OPTIONS, REVIEW_MODES, speak, stopSpeaking, targetOf } from "./reviewConfig"

const CHAR_TONE = {
  ok: "text-emerald-600 dark:text-emerald-400",
  bad: "text-rose-600 dark:text-rose-400 bg-rose-100/70 dark:bg-rose-950/50 rounded-sm",
  caret: "text-slate-400 dark:text-neutral-500 border-b-2 border-cath-red-700 dark:border-red-400",
  todo: "text-slate-400 dark:text-neutral-500",
}

const EDIT_BTN = "relative z-10 inline-flex items-center gap-1.5 rounded-full border border-border dark:border-darkBorder px-3 py-1.5 text-xs font-medium text-slate-600 dark:text-neutral-300 hover:bg-itemHover dark:hover:bg-[#272727] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"

const LINK_BTN = "relative z-10 font-semibold text-cath-red-700 dark:text-red-400 hover:underline cursor-pointer"

// Nút trong vùng gõ không được lấy focus của ô nhập
// để bàn phím điện thoại không bị đóng.
const keepFocus = (ev) => ev.preventDefault()

/**
 * Một lượt ôn gõ phím (port TypingRound của word-atlas).
 * Gõ đúng hết thì tự sang câu, Enter khi chưa đúng để xem đáp án, Enter lần nữa để bỏ qua.
 * Ô nhập thật nằm trong suốt phủ cả vùng gõ, chữ hiển thị được tô màu từng ký tự.
 */
const ReviewTypingRound = ({ mode, items, onExit, onDone, onItemResult }) => {
  const [i, setI] = useState(0)
  const [value, setValue] = useState("")
  const [revealed, setRevealed] = useState(false)
  // Gõ từ: gõ xong thì dừng lại để xem nghĩa, Enter mới sang câu tiếp.
  const [done, setDone] = useState(false)
  const totalsRef = useRef({ typed: 0, correct: 0, accepted: 0, ms: 0 })
  const [totals, setTotals] = useState(totalsRef.current)
  const startedAt = useRef(null)
  const itemTyped = useRef(0)
  const skipped = useRef(0)
  const locked = useRef(false)
  const advanceTimer = useRef(null)
  const inputRef = useRef(null)

  const item = items[i]
  const target = targetOf(item, mode)
  const isWord = mode === REVIEW_MODES.COPY_WORD
  const isDictation = mode === REVIEW_MODES.DICTATION
  // Nghe viết đọc chính từ đó (không đọc cả câu), Chép câu đọc câu ví dụ.
  const isSentence = mode === REVIEW_MODES.COPY_SENTENCE
  const audioText = isSentence ? item.example : item.word
  const modeName = MODE_OPTIONS.find((m) => m.value === mode)?.name

  const setTotalsBoth = (next) => {
    totalsRef.current = next
    setTotals(next)
  }

  useEffect(() => {
    setValue("")
    setRevealed(false)
    setDone(false)
    startedAt.current = null
    itemTyped.current = 0
    locked.current = false
    inputRef.current?.focus()
    if (isDictation) speak(item.word)
    // eslint-disable-next-line react-hooks/exhaustive-deps -- chỉ chạy khi sang câu mới
  }, [i])

  useEffect(
    () => () => {
      stopSpeaking()
      clearTimeout(advanceTimer.current)
    },
    [],
  )

  const advance = () => {
    if (i + 1 >= items.length) {
      onDone({ ...typingMetrics(totalsRef.current), items: items.length, skipped: skipped.current })
      return
    }
    // Bấm Enter / Câu tiếp liên tục chỉ sang một câu.
    clearTimeout(advanceTimer.current)
    advanceTimer.current = setTimeout(() => setI((n) => n + 1), 260)
  }

  // Báo kết quả từng câu cho trang để ghi lên /vocabulary-state/review.
  const reportItem = ({ skipped: wasSkipped, answer, ms }) =>
    onItemResult?.({
      item,
      mode,
      userAnswer: answer,
      rating: typingRating({ skipped: wasSkipped, typed: itemTyped.current, target }),
      reviewDurationMs: Math.round(ms),
    })

  const finishItem = (answer = value) => {
    if (locked.current) return
    locked.current = true
    const ms = startedAt.current ? performance.now() - startedAt.current : 0
    reportItem({ skipped: false, answer, ms })
    const t = totalsRef.current
    setTotalsBoth({ ...t, accepted: t.accepted + charCount(target), ms: t.ms + ms })
    if (isWord) setDone(true)
    else advance()
  }

  const skipItem = () => {
    if (locked.current) return
    locked.current = true
    skipped.current += 1
    reportItem({
      skipped: true,
      answer: value,
      ms: startedAt.current ? performance.now() - startedAt.current : 0,
    })
    // Ký tự chưa gõ vẫn tính vào mẫu số, để bỏ qua cả lượt không thành 100%.
    const missing = Math.max(0, charCount(target) - itemTyped.current)
    const t = totalsRef.current
    if (missing) setTotalsBoth({ ...t, typed: t.typed + missing })
    advance()
  }

  const onChange = (next) => {
    if (revealed || locked.current) return
    if (startedAt.current === null && next) startedAt.current = performance.now()
    const d = typingDelta(value, next, target)
    const t = totalsRef.current
    setTotalsBoth({ ...t, typed: t.typed + d.total, correct: t.correct + d.correct })
    itemTyped.current += d.total
    setValue(next)
    if (isComplete(next, target)) finishItem(next)
  }

  const refocus = () => requestAnimationFrame(() => inputRef.current?.focus())

  const reveal = () => {
    setRevealed(true)
    refocus()
  }

  const clearTyped = () => {
    if (revealed || locked.current || !value) return
    onChange("")
    refocus()
  }

  const deleteLastWord = () => {
    if (revealed || locked.current || !value) return
    onChange(value.replace(/\s+$/, "").replace(/\S+$/, ""))
    refocus()
  }

  const onKeyDown = (ev) => {
    if (ev.key === "Tab" && !ev.shiftKey) {
      ev.preventDefault()
      speak(audioText)
      return
    }
    if (ev.key === "Escape" && value && !revealed) {
      ev.preventDefault()
      clearTyped()
      return
    }
    if ((ev.ctrlKey || ev.altKey) && ev.key === "Backspace") {
      ev.preventDefault()
      deleteLastWord()
      return
    }
    if (ev.key !== "Enter" && ev.keyCode !== 13) return
    ev.preventDefault()
    if (done) return advance()
    if (locked.current) return
    if (revealed) skipItem()
    else if (isComplete(value, target)) finishItem()
    else reveal()
  }

  const m = typingMetrics(totals)
  const chars = charStates(target, value)

  return (
    <div className="w-full max-w-3xl mx-auto flex flex-col gap-4">
      <div className="flex items-center gap-2">
        <IconButton variant="ghost" onClick={onExit} aria-label="Kết thúc lượt" title="Kết thúc lượt">
          <ChevronLeft />
        </IconButton>
        <div className="flex-1">
          <div className="flex items-center justify-between">
            <Label as="span">{modeName}</Label>
            <span className="text-sm text-gray-500 dark:text-neutral-400">
              {/* <b className="text-[#111827] dark:text-white">{m.wpm}</b> WPM ·{" "} */}
              <b className="text-[#111827] dark:text-white">{m.accuracy}%</b>
            </span>
          </div>
          <ProgressBar
            progress={(i / items.length) * 100}
            heightClass="h-2"
            trackColorClass="bg-slate-200 dark:bg-[#2A2A2A]"
          />
        </div>
      </div>

      <section
        className="relative flex flex-col items-center gap-6 rounded-2xl border border-border dark:border-darkBorder bg-white dark:bg-[#1A1A1A] px-5 py-10 text-center cursor-text"
        onClick={() => inputRef.current?.focus()}
      >
        {/* Gợi ý theo chế độ */}
        {isWord ? (
          <span className="relative z-10 text-xs font-medium uppercase tracking-wide text-gray-500 dark:text-neutral-400">
            {item.scriptName}
          </span>
        ) : (
          <p className="relative z-10 text-base text-gray-600 dark:text-neutral-300">
            {isDictation ? item.meaning : item.exampleMeaning || item.exampleVi}
          </p>
        )}

        {/* Đáp án tô màu từng ký tự; nghe điền thì che chữ cho tới khi xem đáp án */}
        <p
          lang="en"
          aria-hidden="true"
          className={`font-mono tracking-wide break-words ${isSentence ? "text-2xl sm:text-3xl leading-relaxed" : "text-4xl sm:text-5xl"}`}
        >
          {chars.map(({ ch, state }, k) => (
            <span key={k} className={`${CHAR_TONE[state]} whitespace-pre`}>
              {isDictation && !revealed && state !== "ok" && state !== "bad" ? maskChar(ch) : ch}
            </span>
          ))}
        </p>

        {/* Dưới dòng gõ: loại từ · phiên âm, rồi tới nghĩa */}
        {isWord && (
          <div className="relative z-10 -mt-3 flex flex-col items-center gap-2">
            {(item.pos || item.ipa) && (
              <p className="text-sm text-gray-500 dark:text-neutral-400">
                {item.pos && <span className="italic">{item.pos}</span>}
                {item.pos && item.ipa && " · "}
                {item.ipa}
              </p>
            )}
            {/* Nghĩa chỉ hiện khi gõ xong hoặc xem đáp án; giữ chỗ để bố cục không nhảy */}
            <p
              className={`text-lg text-[#111827] dark:text-white ${revealed || done ? "" : "invisible"}`}
              aria-hidden={!(revealed || done)}
            >
              {item.meaning}
            </p>
          </div>
        )}

        <input
          ref={inputRef}
          value={value}
          onChange={(ev) => onChange(ev.target.value)}
          onKeyDown={onKeyDown}
          autoFocus
          autoCapitalize="off"
          autoCorrect="off"
          autoComplete="off"
          spellCheck={false}
          aria-label="Gõ đáp án vào đây"
          className="absolute inset-0 h-full w-full opacity-0 cursor-text"
        />

        <div className="relative z-10 flex flex-wrap items-center justify-center gap-2">
          <button
            type="button"
            className={EDIT_BTN}
            onMouseDown={keepFocus}
            onClick={(ev) => {
              ev.stopPropagation()
              speak(audioText)
            }}
          >
            <Volume2 className="h-3.5 w-3.5" /> {isDictation ? "Nghe lại" : "Phát âm"}
          </button>
          <button
            type="button"
            className={EDIT_BTN}
            disabled={revealed || !value}
            onMouseDown={keepFocus}
            onClick={(ev) => {
              ev.stopPropagation()
              deleteLastWord()
            }}
          >
            <Delete className="h-3.5 w-3.5" /> Xoá một từ
          </button>
          <button
            type="button"
            className={EDIT_BTN}
            disabled={revealed || !value}
            onMouseDown={keepFocus}
            onClick={(ev) => {
              ev.stopPropagation()
              clearTyped()
            }}
          >
            <Eraser className="h-3.5 w-3.5" /> Xoá hết
          </button>
        </div>

        <p className="relative z-10 text-sm text-gray-500 dark:text-neutral-400">
          {done ? (
            <>
              Chính xác!{" "}
              <button
                type="button"
                className={LINK_BTN}
                onMouseDown={keepFocus}
                onClick={(ev) => {
                  ev.stopPropagation()
                  advance()
                }}
              >
                Câu tiếp
              </button>
            </>
          ) : revealed ? (
            <>
              Đã hiện đáp án.{" "}
              <button
                type="button"
                className={LINK_BTN}
                onMouseDown={keepFocus}
                onClick={(ev) => {
                  ev.stopPropagation()
                  skipItem()
                }}
              >
                Câu tiếp
              </button>
            </>
          ) : (
            <>
              {isDictation
                ? "Nghe không rõ thì bấm Nghe lại. "
                : isWord
                  ? "Gõ đúng hết sẽ hiện nghĩa. "
                  : "Gõ đúng hết sẽ tự sang câu tiếp. "}
              <button
                type="button"
                className={LINK_BTN}
                onMouseDown={keepFocus}
                onClick={(ev) => {
                  ev.stopPropagation()
                  reveal()
                }}
              >
                Xem đáp án
              </button>
            </>
          )}
          {" · "}
          Câu {i + 1}/{items.length}
        </p>

        <p className="relative z-10 hidden sm:block text-xs text-gray-400 dark:text-neutral-500">
          <kbd className="font-sans">Enter</kbd> xem đáp án / câu tiếp · <kbd className="font-sans">Tab</kbd> nghe lại ·{" "}
          <kbd className="font-sans">Esc</kbd> xoá hết · <kbd className="font-sans">Ctrl+Backspace</kbd> xoá một từ
        </p>
      </section>
    </div>
  )
}

export default ReviewTypingRound

import React, { useMemo, useRef, useState } from "react"
import { fmt } from "../../i18n"
import useLearnText from "../../hooks/useLearnText"
import { isClosedOutline, judgeStroke, toScreenOutline } from "../../utils/strokes"
import { BTN_PRIMARY, BTN_SECONDARY, TEXT_STRONG } from "../ui"

const WRITE_STEPS = ["demo", "trace", "recall"]

/** Sai liền ngần này lần ở bước Viết nhớ thì hiện nét cần viết. */
const MISSES_BEFORE_HINT = 2
/** Thời gian vẽ một nét ở bước Xem nét, giây (prototype: 0.75). */
const STROKE_S = 0.75

/** Tô outline khép kín, vẽ viền outline mở (kana). */
const paint = (d, color, width, opacity = 1) =>
  isClosedOutline(d)
    ? { fill: color, fillOpacity: opacity }
    : {
        fill: "none",
        stroke: color,
        strokeOpacity: opacity,
        strokeWidth: width,
        strokeLinecap: "round",
        strokeLinejoin: "round",
      }

/** Bước Xem nét: từng nét hiện theo thứ tự, kèm số thứ tự ở đầu nét. Gắn `key` mới để phát lại. */
const StrokeDemo = ({ g, paths, medians }) => (
  <>
    <defs>
      {paths.map((d, i) =>
        isClosedOutline(d) ? (
          <clipPath key={i} id={`g-wclip-${i}`}>
            <path d={d} />
          </clipPath>
        ) : null,
      )}
    </defs>
    {paths.map((d, i) => {
      const closed = isClosedOutline(d)
      const line = closed ? `M${(medians[i] || []).map(([x, y]) => `${x} ${y}`).join("L")}` : d
      return (
        <g key={i}>
          <path d={d} {...paint(d, "var(--g-muted)", g * 0.05, 0.22)} />
          <path
            className="g-wdraw"
            d={line}
            pathLength="1"
            clipPath={closed ? `url(#g-wclip-${i})` : undefined}
            fill="none"
            stroke="var(--g-red)"
            strokeWidth={closed ? g * 0.14 : g * 0.05}
            strokeLinecap="round"
            strokeLinejoin="round"
            style={{ animationDelay: `${i * STROKE_S}s` }}
          />
        </g>
      )
    })}
    {medians.map((m, i) =>
      m[0] ? (
        <text
          key={i}
          className="g-wnum"
          x={Math.max(g * 0.05, m[0][0] - g * 0.06)}
          y={m[0][1] + g * 0.03}
          fontSize={g * 0.09}
          fontWeight="800"
          textAnchor="middle"
          fill="var(--g-acc)"
          style={{ animationDelay: `${i * STROKE_S}s` }}
        >
          {i + 1}
        </text>
      ) : null,
    )}
  </>
)

/**
 * Bảng viết theo thứ tự nét (prototype: board, wJudge; app mobile: StrokeCanvas): Xem nét → Tô theo mẫu → Viết nhớ.
 * Chấm từng nét khi nhấc bút. Viết đủ nét thì gọi `onDone(step, mistakes)`. Nên đặt `key` theo chữ để bảng bắt đầu lại
 * khi đổi chữ. Không có `onNext` (chữ cuối của bộ, câu viết nét trong bài học) thì không có nút Chữ tiếp.
 */
const StrokeBoard = ({ char, gridSize: g, outlines, medians, onDone, onNext }) => {
  const t = useLearnText().writing.server
  const svgRef = useRef(null)
  const activeRef = useRef(null)
  const [step, setStep] = useState("demo")
  const [done, setDone] = useState(0)
  const [mistakes, setMistakes] = useState(0)
  const [misses, setMisses] = useState(0)
  const [verdict, setVerdict] = useState("ok")
  const [active, setActive] = useState([])
  const [round, setRound] = useState(0)

  const paths = useMemo(() => outlines.map((d) => toScreenOutline(d, g)), [outlines, g])
  const total = medians.length
  const finished = step !== "demo" && done >= total
  const drawing = step !== "demo" && !finished
  const hint = step === "recall" && misses >= MISSES_BEFORE_HINT
  const wrong = verdict !== "ok" && verdict !== "ignored"

  const restart = (next = step) => {
    activeRef.current = null
    setStep(next)
    setDone(0)
    setMistakes(0)
    setMisses(0)
    setVerdict("ok")
    setActive([])
    setRound((n) => n + 1)
  }

  const point = (e) => {
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(svgRef.current.getScreenCTM().inverse())
    return [p.x, p.y]
  }
  const down = (e) => {
    if (!drawing) return
    e.currentTarget.setPointerCapture(e.pointerId)
    activeRef.current = [point(e)]
    setActive(activeRef.current)
  }
  const move = (e) => {
    if (!activeRef.current) return
    activeRef.current = [...activeRef.current, point(e)]
    setActive(activeRef.current)
  }
  const up = () => {
    const drawn = activeRef.current
    activeRef.current = null
    setActive([])
    if (!drawn || !medians[done]) return
    const result = judgeStroke(drawn, medians[done], g, step)
    if (result === "ignored") return
    setVerdict(result)
    if (result !== "ok") {
      setMistakes(mistakes + 1)
      setMisses(misses + 1)
      return
    }
    setMisses(0)
    setDone(done + 1)
    if (done + 1 >= total) onDone(step, mistakes)
  }

  let message = t.watch
  if (finished)
    message =
      step === "trace"
        ? fmt(t.traced, { n: total })
        : mistakes
          ? fmt(t.recalledWithMistakes, { n: total, mistakes })
          : fmt(t.recalled, { n: total })
  else if (wrong) message = `${t.mistakes[verdict]}${hint ? ` ${t.hintShown}` : ""}`
  else if (step === "trace") message = fmt(t.traceStroke, { k: done + 1, n: total })
  else if (step === "recall") message = fmt(t.recallStroke, { k: done + 1, n: total })

  const start = drawing && (step === "trace" || hint) ? medians[done]?.[0] : null
  const border = wrong ? "border-[var(--g-red)]" : finished ? "border-[var(--g-ok)]" : "border-[var(--g-line)]"

  return (
    <div className="flex w-full max-w-[420px] flex-col items-center gap-4">
      <div role="tablist" aria-label={t.stepsLabel} className="flex w-full rounded-2xl bg-[var(--g-chip)] p-1">
        {WRITE_STEPS.map((s) => (
          <button
            key={s}
            type="button"
            role="tab"
            aria-selected={s === step}
            onClick={() => restart(s)}
            className={`min-h-10 flex-1 rounded-xl text-sm font-semibold cursor-pointer ${
              s === step ? "bg-[var(--g-card)] text-[var(--g-red)] shadow-sm" : "text-[var(--g-ink)]"
            }`}
          >
            {t.steps[s]}
          </button>
        ))}
      </div>

      <svg
        ref={svgRef}
        viewBox={`0 0 ${g} ${g}`}
        role="img"
        aria-label={fmt(t.board, { char })}
        className={`aspect-square w-full touch-none rounded-2xl border-2 bg-[var(--g-card)] ${border} ${
          drawing ? "cursor-crosshair" : ""
        }`}
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={up}
      >
        <g stroke="var(--g-line)" strokeWidth={g * 0.006} strokeDasharray={`${g * 0.03} ${g * 0.03}`}>
          <line x1={g / 2} y1="0" x2={g / 2} y2={g} />
          <line x1="0" y1={g / 2} x2={g} y2={g / 2} />
          <line x1="0" y1="0" x2={g} y2={g} />
          <line x1={g} y1="0" x2="0" y2={g} />
        </g>
        {step === "demo" ? (
          <StrokeDemo key={round} g={g} paths={paths} medians={medians} />
        ) : (
          paths.map((d, i) => {
            if (i < done) return <path key={i} d={d} {...paint(d, "var(--g-red)", g * 0.05)} />
            const current = i === done
            if (step !== "trace" && !(hint && current)) return null
            return (
              <path
                key={i}
                d={d}
                {...paint(d, current ? "var(--g-gold)" : "var(--g-muted)", g * 0.05, current ? 0.55 : 0.22)}
              />
            )
          })
        )}
        {start && <circle cx={start[0]} cy={start[1]} r={g * 0.035} fill="var(--g-red)" />}
        {active.length > 1 && (
          <polyline
            points={active.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(" ")}
            fill="none"
            stroke="var(--g-ok)"
            strokeWidth={g * 0.05}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        )}
      </svg>

      <p role="status" className={`min-h-6 text-center font-semibold ${TEXT_STRONG}`}>
        {message}
      </p>

      <div className="flex w-full gap-3">
        <button type="button" onClick={() => restart()} className={`${BTN_SECONDARY} flex-1 justify-center`}>
          {step === "demo" ? t.replay : t.rewrite}
        </button>
        {step === "demo" ? (
          <button type="button" onClick={() => restart("trace")} className={`${BTN_PRIMARY} flex-1 justify-center`}>
            {t.steps.trace}
          </button>
        ) : step === "trace" && finished ? (
          <button type="button" onClick={() => restart("recall")} className={`${BTN_PRIMARY} flex-1 justify-center`}>
            {t.steps.recall}
          </button>
        ) : (
          onNext && (
            <button type="button" onClick={onNext} className={`${BTN_PRIMARY} flex-1 justify-center`}>
              {t.nextChar}
            </button>
          )
        )}
      </div>
    </div>
  )
}

export default StrokeBoard

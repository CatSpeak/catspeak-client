import React, { useCallback, useEffect, useRef, useState } from "react"

const SIZE = 400

/**
 * Bảng viết tự do: ô vuông có đường kẻ chữ 田, chữ mẫu mờ phía sau, vẽ bằng chuột, bút hoặc ngón tay.
 * Nét vẽ giữ trong state để hoàn tác; màu nét lấy theo `color` CSS nên tự đổi khi bật dark mode.
 * Chưa có dữ liệu thứ tự nét nên không chấm nét.
 */
const WritingBoard = ({ char, lang, showGuide, strokes, onChange, label }) => {
  const canvasRef = useRef(null)
  const drawing = useRef(null)
  const [scale, setScale] = useState(1)

  const redraw = useCallback((list) => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext("2d")
    const dpr = window.devicePixelRatio || 1
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    ctx.clearRect(0, 0, SIZE, SIZE)
    ctx.strokeStyle = getComputedStyle(canvas).color
    ctx.lineWidth = 14
    ctx.lineCap = "round"
    ctx.lineJoin = "round"
    list.forEach((stroke) => {
      ctx.beginPath()
      stroke.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)))
      if (stroke.length === 1) ctx.lineTo(stroke[0][0] + 0.1, stroke[0][1])
      ctx.stroke()
    })
  }, [])

  useEffect(() => {
    const canvas = canvasRef.current
    const dpr = window.devicePixelRatio || 1
    canvas.width = SIZE * dpr
    canvas.height = SIZE * dpr
    const ro = new ResizeObserver(([entry]) => setScale(entry.contentRect.width / SIZE || 1))
    ro.observe(canvas)
    return () => ro.disconnect()
  }, [])

  useEffect(() => {
    redraw(strokes)
  }, [strokes, redraw])

  const point = (e) => {
    const rect = canvasRef.current.getBoundingClientRect()
    return [(e.clientX - rect.left) / scale, (e.clientY - rect.top) / scale]
  }

  const down = (e) => {
    e.currentTarget.setPointerCapture(e.pointerId)
    drawing.current = [point(e)]
    redraw([...strokes, drawing.current])
  }
  const move = (e) => {
    if (!drawing.current) return
    drawing.current.push(point(e))
    redraw([...strokes, drawing.current])
  }
  const up = () => {
    if (!drawing.current) return
    onChange([...strokes, drawing.current])
    drawing.current = null
  }

  return (
    <div className="relative aspect-square w-full max-w-[420px] overflow-hidden rounded-2xl border-2 border-rose-300 bg-[#fffdf8] dark:border-rose-900 dark:bg-[#1F1B1B]">
      <svg
        viewBox="0 0 100 100"
        className="absolute inset-0 size-full text-rose-300 dark:text-rose-900"
        aria-hidden="true"
      >
        <g stroke="currentColor" strokeWidth="0.4" strokeDasharray="2 2">
          <line x1="50" y1="0" x2="50" y2="100" />
          <line x1="0" y1="50" x2="100" y2="50" />
          <line x1="0" y1="0" x2="100" y2="100" />
          <line x1="100" y1="0" x2="0" y2="100" />
        </g>
      </svg>
      {showGuide && (
        <span
          className="pointer-events-none absolute inset-0 flex select-none items-center justify-center leading-none text-slate-900/15 dark:text-white/15"
          style={{ fontSize: `${300 * scale}px` }}
          lang={lang}
          aria-hidden="true"
        >
          {char}
        </span>
      )}
      <canvas
        ref={canvasRef}
        role="img"
        aria-label={label}
        className="absolute inset-0 size-full touch-none text-[var(--g-ink)] cursor-crosshair"
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={up}
      />
    </div>
  )
}

export default WritingBoard

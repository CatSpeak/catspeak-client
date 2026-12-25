import React, { forwardRef, useEffect, useImperativeHandle, useRef } from "react"

const W = 640
const H = 480

/**
 * Khung vẽ của Minigame 6 (prototype: canvas #dgc trong 212-doan-hinh.js). Vẽ bằng chuột, bút hoặc ngón tay.
 * Mỗi nét là một danh sách điểm nên hoàn tác được; ref có `undo()`, `clear()` và `snapshot()` (ảnh JPEG data URL).
 */
const DrawCanvas = forwardRef(({ color, size, eraser, label }, ref) => {
  const canvas = useRef(null)
  const strokes = useRef([])
  const drawing = useRef(null)

  const paint = () => {
    const c = canvas.current
    const g = c?.getContext?.("2d")
    if (!g) return
    g.fillStyle = "#ffffff"
    g.fillRect(0, 0, W, H)
    g.lineCap = "round"
    g.lineJoin = "round"
    strokes.current.forEach((s) => {
      g.strokeStyle = s.color
      g.lineWidth = s.size
      g.beginPath()
      s.points.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)))
      if (s.points.length === 1) g.lineTo(s.points[0][0] + 0.1, s.points[0][1])
      g.stroke()
    })
  }

  useEffect(() => {
    paint()
  }, [])

  useImperativeHandle(ref, () => ({
    undo: () => {
      strokes.current.pop()
      paint()
    },
    clear: () => {
      strokes.current = []
      paint()
    },
    snapshot: () => {
      try {
        return canvas.current.toDataURL("image/jpeg", 0.75)
      } catch {
        return ""
      }
    },
  }))

  const point = (e) => {
    const r = canvas.current.getBoundingClientRect()
    return [((e.clientX - r.left) / r.width) * W, ((e.clientY - r.top) / r.height) * H]
  }
  const down = (e) => {
    e.currentTarget.setPointerCapture?.(e.pointerId)
    drawing.current = { color: eraser ? "#ffffff" : color, size: eraser ? size * 2.5 : size, points: [point(e)] }
    strokes.current.push(drawing.current)
    paint()
  }
  const move = (e) => {
    if (!drawing.current) return
    drawing.current.points.push(point(e))
    paint()
  }
  const up = () => {
    drawing.current = null
  }

  return (
    <canvas
      ref={canvas}
      width={W}
      height={H}
      role="img"
      aria-label={label}
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={up}
      onPointerLeave={up}
      className="block aspect-[4/3] w-full touch-none rounded-2xl border-2 border-[var(--g-line)] bg-white"
    />
  )
})

DrawCanvas.displayName = "DrawCanvas"

export default DrawCanvas

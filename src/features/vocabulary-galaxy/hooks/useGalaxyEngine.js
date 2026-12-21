import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { GalaxyCamera } from "../core/GalaxyCamera"
import { detectQuality, GalaxyRenderer } from "../core/GalaxyRenderer"
import { generateGalaxyLayout } from "../core/layoutGenerator"
import { StarPicker } from "../core/raycaster"

const AUTO_ROTATE = 0.035 // Quay thuận chiều kim đồng hồ (Clockwise)
const PICK_RADIUS_MOUSE = 14
const NEBULA_STORAGE_KEY = "catspeak_galaxy_show_nebula"

function readStoredNebula() {
  try {
    const saved = localStorage.getItem(NEBULA_STORAGE_KEY)
    return saved === null ? true : saved === "true"
  } catch {
    return true
  }
}
const IDLE_RESUME_MS = 2500 // Tự động quay lại sau 2.5 giây không tương tác

/**
 * Quản lý vòng đời Canvas + requestAnimationFrame.
 * Các thứ đổi mỗi frame (vị trí tooltip, FPS) được ghi thẳng vào DOM qua ref
 * để không re-render React 60 lần/giây; React chỉ cập nhật khi sao hover đổi.
 *
 * @param {object} p
 * @param {Array} p.words
 * @param {Array} p.clusters
 * @param {React.RefObject<HTMLCanvasElement>} p.canvasRef
 * @param {React.RefObject<HTMLElement>} p.tooltipRef  được dịch chuyển bám theo sao hover
 * @param {React.RefObject<HTMLElement>} [p.statsRef]  hiển thị FPS (tùy chọn)
 */
export function useGalaxyEngine({ words, clusters, canvasRef, tooltipRef, statsRef }) {
  // Layout phụ thuộc id từ vựng.
  const idKey = useMemo(() => words.map((w) => w.id).join("|"), [words])
  const layout = useMemo(
    () => generateGalaxyLayout(words, clusters),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- idKey đại diện cho words
    [idKey, clusters],
  )
  const cameraRef = useRef(null)
  const draggingRef = useRef(false)
  const didDragRecentlyRef = useRef(false)
  const pointerRef = useRef(null) // {x, y} hoặc null
  const lastInteractRef = useRef(0)
  const rendererRef = useRef(null)
  const pickerRef = useRef(null)
  const selectedIndexRef = useRef(-1)
  const autoRotateRef = useRef(true)
  const [isAutoRotating, setIsAutoRotating] = useState(true)
  const [showNebula, setShowNebula] = useState(readStoredNebula)
  const showNebulaRef = useRef(showNebula)
  const [hoverIndex, setHoverIndex] = useState(-1)
  const [selectedStarIndex, setSelectedStarIndex] = useState(-1)

  const toggleAutoRotate = useCallback(() => {
    setIsAutoRotating((prev) => {
      const next = !prev
      autoRotateRef.current = next
      return next
    })
  }, [])

  const toggleNebula = useCallback(() => {
    setShowNebula((prev) => {
      const next = !prev
      showNebulaRef.current = next
      try {
        localStorage.setItem(NEBULA_STORAGE_KEY, String(next))
      } catch {
        // Ignore storage write errors in restricted browsing modes
      }
      return next
    })
  }, [])
  const [isWebGL, setIsWebGL] = useState(true)
  // Tăng lên khi WebGL context được trình duyệt trả lại -> dựng lại renderer (FE-04).
  const [contextGen, setContextGen] = useState(0)

  if (!cameraRef.current) cameraRef.current = new GalaxyCamera()

  const onHover = useCallback((x, y) => {
    pointerRef.current = { x, y }
  }, [])
  const onLeave = useCallback(() => {
    pointerRef.current = null
  }, [])
  const onInteract = useCallback(() => {
    lastInteractRef.current = performance.now()
  }, [])

  const resetView = useCallback(() => {
    selectedIndexRef.current = -1
    setSelectedStarIndex(-1)
    cameraRef.current?.reset()
  }, [])

  const setFaceOnView = useCallback(() => {
    selectedIndexRef.current = -1
    setSelectedStarIndex(-1)
    cameraRef.current?.setFaceOn()
  }, [])

  const setEdgeOnView = useCallback(() => {
    selectedIndexRef.current = -1
    setSelectedStarIndex(-1)
    cameraRef.current?.setEdgeOn()
  }, [])

  const zoomIn = useCallback((step = 5) => {
    lastInteractRef.current = performance.now()
    cameraRef.current?.zoomInStep(step)
  }, [])

  const zoomOut = useCallback((step = 5) => {
    lastInteractRef.current = performance.now()
    cameraRef.current?.zoomOutStep(step)
  }, [])

  const selectStar = useCallback((index) => {
    selectedIndexRef.current = index
    setSelectedStarIndex(index)
    if (rendererRef.current) rendererRef.current.selected = index
  }, [])

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return undefined
    const camera = cameraRef.current
    const motionQuery = window.matchMedia?.("(prefers-reduced-motion: reduce)")
    let reducedMotion = motionQuery?.matches ?? false
    const renderer = new GalaxyRenderer(canvas, layout, { quality: detectQuality(), reducedMotion })
    const picker = new StarPicker(layout.positions, layout.states)
    rendererRef.current = renderer
    pickerRef.current = picker
    setIsWebGL(renderer.isWebGL)

    let firstSize = true
    const resize = () => {
      renderer.resize()
      camera.setViewport(renderer.width, renderer.height)
      if (firstSize) {
        camera.dist = camera.baseDist()
        camera.targetDist = camera.dist
        firstSize = false
      }
      picker.invalidate()
    }
    resize()
    const ro = new ResizeObserver(resize)
    ro.observe(canvas)

    let raf = 0
    let last = performance.now()
    let hovered = -1
    let frames = 0
    let fpsStart = last

    const frame = (now) => {
      const dt = Math.min(0.05, (now - last) / 1000)
      last = now

      // Nút Play/Pause điều khiển việc tự quay liên tục (kể cả khi đang giữ chuột)
      const idleRotate = !autoRotateRef.current || reducedMotion ? 0 : AUTO_ROTATE
      camera.update(dt, draggingRef.current, idleRotate)
      picker.invalidate()

      // Hover: chỉ pick khi con trỏ nằm trong canvas và không đang kéo.
      let next = -1
      const ptr = pointerRef.current
      if (ptr && !draggingRef.current) next = picker.pick(camera, ptr.x, ptr.y, PICK_RADIUS_MOUSE)
      if (next !== hovered) {
        hovered = next
        setHoverIndex(next)
      }

      renderer.hover = hovered
      renderer.selected = selectedIndexRef.current
      renderer.showNebula = showNebulaRef.current
      renderer.update(dt)

      renderer.render(camera, now)

      // Tooltip chỉ bám theo sao được click/ghim (không hiện khi hover)
      const activeIdx = selectedIndexRef.current
      const tip = tooltipRef.current
      if (tip) {
        const s =
          activeIdx >= 0
            ? camera.worldToScreen(layout.positions[activeIdx * 3], layout.positions[activeIdx * 3 + 1], layout.positions[activeIdx * 3 + 2])
            : null
        if (s) {
          tip.style.transform = `translate3d(${s.x}px, ${s.y}px, 0)`
          tip.dataset.side = s.x > renderer.width - 264 ? "left" : "right"
          tip.dataset.vert = s.y < 220 ? "below" : "above"
          tip.style.opacity = "1"
          tip.style.pointerEvents = selectedIndexRef.current >= 0 ? "auto" : "none"
        } else {
          tip.style.opacity = "0"
          tip.style.pointerEvents = "none"
        }
      }

      // FPS
      if (statsRef?.current && !statsRef.current.textContent) {
        statsRef.current.textContent = `-- FPS · ${layout.n} stars`
      }
      frames++
      if (now - fpsStart >= 500) {
        const fps = Math.round((frames * 1000) / (now - fpsStart))
        if (statsRef?.current) statsRef.current.textContent = `${fps} FPS · ${layout.n} stars`
        frames = 0
        fpsStart = now
      }
      raf = requestAnimationFrame(frame)
    }

    // FE-04: chỉ vẽ khi tab đang hiện VÀ canvas nằm trong khung nhìn. rAF tự dừng khi tab ẩn
    // ở hầu hết trình duyệt, nhưng không dừng khi canvas bị cuộn khuất (mini Galaxy).
    let onScreen = true
    const start = () => {
      if (raf || document.hidden || !onScreen) return
      last = performance.now() // không cộng dồn dt của quãng dừng
      fpsStart = last
      frames = 0
      raf = requestAnimationFrame(frame)
    }
    const stop = () => {
      cancelAnimationFrame(raf)
      raf = 0
    }
    const sync = () => (document.hidden || !onScreen ? stop() : start())
    document.addEventListener("visibilitychange", sync)
    const io =
      typeof IntersectionObserver !== "undefined"
        ? new IntersectionObserver(([entry]) => {
            onScreen = entry.isIntersecting
            sync()
          })
        : null
    io?.observe(canvas)

    // Reduce Motion đổi khi đang mở trang: áp dụng ngay, không cần tải lại.
    const onMotion = (e) => {
      reducedMotion = e.matches
      renderer.opts.reducedMotion = e.matches
    }
    motionQuery?.addEventListener?.("change", onMotion)

    // GPU reset / tab nền lâu: giữ canvas, chờ context về rồi dựng lại.
    const onLost = (e) => {
      e.preventDefault()
      stop()
    }
    const onRestored = () => setContextGen((n) => n + 1)
    canvas.addEventListener("webglcontextlost", onLost)
    canvas.addEventListener("webglcontextrestored", onRestored)

    start()

    return () => {
      stop()
      ro.disconnect()
      io?.disconnect()
      document.removeEventListener("visibilitychange", sync)
      motionQuery?.removeEventListener?.("change", onMotion)
      canvas.removeEventListener("webglcontextlost", onLost)
      canvas.removeEventListener("webglcontextrestored", onRestored)
      renderer.dispose()
      rendererRef.current = null
      pickerRef.current = null
    }
  }, [layout, canvasRef, tooltipRef, statsRef, contextGen])

  // Đồng bộ trạng thái học vào buffer GPU mỗi khi `words` đổi.
  // Chỉ ghi buffer `states` — không dựng lại renderer, nên camera giữ nguyên.
  const stateKey = useMemo(() => {
    let sum = 0
    for (let i = 0; i < words.length; i++) sum = (sum * 5 + (words[i].aState ?? 0)) | 0
    return `${words.length}_${sum}`
  }, [words])
  useEffect(() => {
    const renderer = rendererRef.current
    if (!renderer) return
    const states = new Float32Array(words.length)
    words.forEach((w, i) => {
      states[i] = w.aState ?? 0
    })
    renderer.setStates(states)
    pickerRef.current?.setStates(states)
    // eslint-disable-next-line react-hooks/exhaustive-deps -- stateKey đại diện cho words
  }, [stateKey, layout, contextGen])

  const pickAt = useCallback((screenX, screenY, radius = 24) => {
    if (!pickerRef.current || !cameraRef.current) return -1
    return pickerRef.current.pick(cameraRef.current, screenX, screenY, radius)
  }, [])

  const focusStar = useCallback(
    (index, dist) => {
      if (index < 0 || index >= layout.n || !cameraRef.current) return
      const px = layout.positions[index * 3]
      const py = layout.positions[index * 3 + 1]
      const pz = layout.positions[index * 3 + 2]
      cameraRef.current.focusOn([px, py, pz], dist)
      selectedIndexRef.current = index
      setSelectedStarIndex(index)
      if (rendererRef.current) rendererRef.current.selected = index
      lastInteractRef.current = performance.now()
    },
    [layout],
  )

  // Khi layout đổi:
  useEffect(() => {
    if (rendererRef.current) {
      rendererRef.current.updateLayout(layout)
      pickerRef.current = new StarPicker(layout.positions, layout.states)
    }
  }, [layout])

  return {
    layout,
    cameraRef,
    hoverIndex,
    selectedStarIndex,
    selectStar,
    isAutoRotating,
    toggleAutoRotate,
    showNebula,
    toggleNebula,
    isWebGL,
    resetView,
    setFaceOnView,
    setEdgeOnView,
    zoomIn,
    zoomOut,
    controls: { onHover, onLeave, onInteract, draggingRef, didDragRecentlyRef },
    pickAt,
    focusStar,
  }
}

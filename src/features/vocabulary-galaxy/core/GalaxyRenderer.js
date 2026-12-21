// Vẽ galaxy:
// 1. Nebula nền (fullscreen quad)
// 2. Đường nối chòm sao 12 cung Hoàng đạo (gl.LINES)
// 3. Sao từ vựng tương tác 100% có thể click được (gl.POINTS với glow tròn liên tục êm dịu)
// WebGL2; nếu không có thì fallback Canvas 2D.
// NOTE: Design guidelines & baseline: docs/GALAXY_DESIGN_GUIDELINES.md
// NOTE: Design guidelines & baseline: docs/GALAXY_DESIGN_GUIDELINES.md

import {
  LINE_FS,
  LINE_VS,
  NEBULA_FS,
  NEBULA_VS,
  STAR_FS,
  STAR_VS,
} from "./shaders"
import { BACKGROUND_LIFT } from "./galaxyConfig"
import { M3_MOTION } from "@/shared/constants/motion"

function solveCubicBezier(x1, y1, x2, y2) {
  return function (t) {
    if (t <= 0) return 0
    if (t >= 1) return 1
    let s = t
    for (let i = 0; i < 6; i++) {
      const currentX =
        3 * (1 - s) * (1 - s) * s * x1 + 3 * (1 - s) * s * s * x2 + s * s * s
      const dx =
        3 * (1 - s) * (1 - s) * x1 +
        6 * (1 - s) * s * (x2 - x1) +
        3 * s * s * (1 - x2)
      if (Math.abs(currentX - t) < 1e-4 || Math.abs(dx) < 1e-6) break
      s -= (currentX - t) / dx
    }
    s = Math.max(0, Math.min(1, s))
    return 3 * (1 - s) * (1 - s) * s * y1 + 3 * (1 - s) * s * s * y2 + s * s * s
  }
}

const FAST_EFFECTS = M3_MOTION?.standard?.effects?.fast || {
  duration: 0.15,
  ease: [0.31, 0.94, 0.34, 1.0],
}
const HOVER_DURATION = FAST_EFFECTS.duration || 0.15
const easeM3Fast = solveCubicBezier(
  FAST_EFFECTS.ease[0],
  FAST_EFFECTS.ease[1],
  FAST_EFFECTS.ease[2],
  FAST_EFFECTS.ease[3],
)

function compile(gl, type, src) {
  const s = gl.createShader(type)
  gl.shaderSource(s, src)
  gl.compileShader(s)
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
    const log = gl.getShaderInfoLog(s)
    gl.deleteShader(s)
    throw new Error(log || "shader compile failed")
  }
  return s
}

function createProgram(gl, vsSrc, fsSrc) {
  const vs = compile(gl, gl.VERTEX_SHADER, vsSrc)
  const fs = compile(gl, gl.FRAGMENT_SHADER, fsSrc)
  const p = gl.createProgram()
  gl.attachShader(p, vs)
  gl.attachShader(p, fs)
  gl.linkProgram(p)
  gl.deleteShader(vs)
  gl.deleteShader(fs)
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
    const log = gl.getProgramInfoLog(p)
    gl.deleteProgram(p)
    throw new Error(log || "program link failed")
  }
  return p
}

export class GalaxyRenderer {
  /**
   * @param {HTMLCanvasElement} canvas
   * @param {ReturnType<import("./layoutGenerator").generateGalaxyLayout>} layout
   * @param {{ quality: "high"|"low", reducedMotion: boolean }} opts
   */
  constructor(canvas, layout, opts) {
    this.canvas = canvas
    this.layout = layout
    this.opts = opts
    this.showNebula = opts.showNebula ?? true
    this.hover = -1
    this.selected = -1
    this.currentHover = -1
    this.hoverT = 0
    this.prevHover = -1
    this.prevHoverT = 0
    this.currentSelected = -1
    this.selectedT = 0
    this.prevSelected = -1
    this.prevSelectedT = 0
    this.dpr = 1
    this.width = 1
    this.height = 1
    this.introStart = opts.reducedMotion ? -1e9 : performance.now()
    this.gl = null
    this.ctx2d = null
    this.res = { programs: [], buffers: [], vaos: [] }

    const gl = canvas.getContext("webgl2", {
      antialias: true,
      alpha: false,
      powerPreference: "high-performance",
    })
    if (gl) {
      try {
        this.initGL(gl)
        this.gl = gl
      } catch (err) {
        console.warn(
          "[Galaxy] WebGL2 init failed, using Canvas 2D fallback",
          err,
        )
        this.freeGL(gl)
      }
    }
    if (!this.gl) this.ctx2d = canvas.getContext("2d")
  }

  get isWebGL() {
    return !!this.gl
  }

  buffer(gl, data, usage = gl.STATIC_DRAW, target = gl.ARRAY_BUFFER) {
    const b = gl.createBuffer()
    gl.bindBuffer(target, b)
    gl.bufferData(target, data, usage)
    this.res.buffers.push(b)
    return b
  }

  bindAttr(gl, program, name, buf, size) {
    const loc = gl.getAttribLocation(program, name)
    if (loc < 0) return
    gl.bindBuffer(gl.ARRAY_BUFFER, buf)
    gl.enableVertexAttribArray(loc)
    gl.vertexAttribPointer(loc, size, gl.FLOAT, false, 0, 0)
  }

  initGL(gl) {
    const L = this.layout
    this.starProg = createProgram(gl, STAR_VS, STAR_FS)
    this.lineProg = createProgram(gl, LINE_VS, LINE_FS)
    this.nebProg = createProgram(gl, NEBULA_VS, NEBULA_FS)
    this.res.programs.push(this.starProg, this.lineProg, this.nebProg)

    // 1. Buffer cho các ngôi sao từ vựng tương tác (100% clickable)
    const posBuf = this.buffer(gl, L.positions)
    const colBuf = this.buffer(gl, L.colors)
    const seedBuf = this.buffer(gl, L.seeds)
    const stateBuf = this.buffer(gl, L.states)
    this.posBuf = posBuf
    this.colBuf = colBuf
    this.seedBuf = seedBuf
    this.stateBuf = stateBuf

    this.starVao = gl.createVertexArray()
    this.res.vaos.push(this.starVao)
    gl.bindVertexArray(this.starVao)
    this.bindAttr(gl, this.starProg, "aPos", posBuf, 3)
    this.bindAttr(gl, this.starProg, "aColor", colBuf, 3)
    this.bindAttr(gl, this.starProg, "aSeed", seedBuf, 1)
    this.bindAttr(gl, this.starProg, "aState", stateBuf, 1)

    // 2. Đường nối chòm sao 12 cung Hoàng đạo
    this.lineVao = gl.createVertexArray()
    this.res.vaos.push(this.lineVao)
    gl.bindVertexArray(this.lineVao)
    this.bindAttr(gl, this.lineProg, "aPos", posBuf, 3)
    this.bindAttr(gl, this.lineProg, "aColor", colBuf, 3)
    this.buffer(gl, L.lineIndices, gl.STATIC_DRAW, gl.ELEMENT_ARRAY_BUFFER)
    this.lineCount = L.lineIndices.length
    gl.bindVertexArray(null)

    this.emptyVao = gl.createVertexArray()
    this.res.vaos.push(this.emptyVao)

    const u = (p, n) => gl.getUniformLocation(p, n)
    this.u = {
      sVP: u(this.starProg, "uVP"),
      sTime: u(this.starProg, "uTime"),
      sIntro: u(this.starProg, "uIntro"),
      sScale: u(this.starProg, "uScale"),
      sHover: u(this.starProg, "uHover"),
      sHoverT: u(this.starProg, "uHoverT"),
      sPrevHover: u(this.starProg, "uPrevHover"),
      sPrevHoverT: u(this.starProg, "uPrevHoverT"),
      sSelected: u(this.starProg, "uSelected"),
      sSelectedT: u(this.starProg, "uSelectedT"),
      sPrevSelected: u(this.starProg, "uPrevSelected"),
      sPrevSelectedT: u(this.starProg, "uPrevSelectedT"),
      sMotion: u(this.starProg, "uMotion"),
      sExposure: u(this.starProg, "uExposure"),
      sDpr: u(this.starProg, "uDpr"),
      lVP: u(this.lineProg, "uVP"),
      lIntro: u(this.lineProg, "uIntro"),
      lAlpha: u(this.lineProg, "uAlpha"),
      nTime: u(this.nebProg, "uTime"),
      nYaw: u(this.nebProg, "uYaw"),
      nAspect: u(this.nebProg, "uAspect"),
      nIntro: u(this.nebProg, "uIntro"),
      nOct: u(this.nebProg, "uOct"),
    }
  }

  freeGL(gl) {
    const { programs, buffers, vaos } = this.res
    programs.forEach((p) => gl.deleteProgram(p))
    buffers.forEach((b) => gl.deleteBuffer(b))
    vaos.forEach((v) => gl.deleteVertexArray(v))
    this.res = { programs: [], buffers: [], vaos: [] }
  }

  /** Cập nhật kích thước theo canvas; hạ DPR để giữ FPS trên màn hình Retina. */
  resize() {
    const rect = this.canvas.getBoundingClientRect()
    const cap = this.opts.quality === "low" ? 1 : 1.5
    this.dpr = Math.min(window.devicePixelRatio || 1, cap)
    this.width = Math.max(1, rect.width)
    this.height = Math.max(1, rect.height)
    this.canvas.width = Math.round(this.width * this.dpr)
    this.canvas.height = Math.round(this.height * this.dpr)
  }

  replayIntro() {
    if (!this.opts.reducedMotion) this.introStart = performance.now()
  }

  update(dt = 0.016) {
    if (this.opts.reducedMotion) {
      this.currentHover = this.hover
      this.hoverT = this.hover >= 0 ? 1 : 0
      this.prevHover = -1
      this.prevHoverT = 0
      this.currentSelected = this.selected
      this.selectedT = this.selected >= 0 ? 1 : 0
      this.prevSelected = -1
      this.prevSelectedT = 0
      return
    }

    const step = dt / HOVER_DURATION

    // Hover state transition
    if (this.hover !== this.currentHover) {
      if (this.currentHover >= 0) {
        this.prevHover = this.currentHover
        this.prevHoverT = this.hoverT
      }
      this.currentHover = this.hover
      this.hoverT = 0
    }

    if (this.currentHover >= 0) {
      this.hoverT = Math.min(1, this.hoverT + step)
    } else {
      this.hoverT = Math.max(0, this.hoverT - step)
    }

    if (this.prevHover >= 0) {
      this.prevHoverT = Math.max(0, this.prevHoverT - step)
      if (this.prevHoverT <= 0) {
        this.prevHover = -1
      }
    }

    // Selected state transition
    if (this.selected !== this.currentSelected) {
      if (this.currentSelected >= 0) {
        this.prevSelected = this.currentSelected
        this.prevSelectedT = this.selectedT
      }
      this.currentSelected = this.selected
      this.selectedT = 0
    }

    if (this.currentSelected >= 0) {
      this.selectedT = Math.min(1, this.selectedT + step)
    } else {
      this.selectedT = Math.max(0, this.selectedT - step)
    }

    if (this.prevSelected >= 0) {
      this.prevSelectedT = Math.max(0, this.prevSelectedT - step)
      if (this.prevSelectedT <= 0) {
        this.prevSelected = -1
      }
    }
  }

  /**
   * Cập nhật layout sao từ vựng khi danh sách từ thay đổi.
   */
  updateLayout(layout) {
    this.layout = layout
    if (this.gl && this.posBuf) {
      const gl = this.gl
      gl.bindBuffer(gl.ARRAY_BUFFER, this.posBuf)
      gl.bufferData(gl.ARRAY_BUFFER, layout.positions, gl.STATIC_DRAW)
      gl.bindBuffer(gl.ARRAY_BUFFER, this.colBuf)
      gl.bufferData(gl.ARRAY_BUFFER, layout.colors, gl.STATIC_DRAW)
      gl.bindBuffer(gl.ARRAY_BUFFER, this.seedBuf)
      gl.bufferData(gl.ARRAY_BUFFER, layout.seeds, gl.STATIC_DRAW)
      gl.bindBuffer(gl.ARRAY_BUFFER, this.stateBuf)
      gl.bufferData(gl.ARRAY_BUFFER, layout.states, gl.STATIC_DRAW)
    }
  }

  /**
   * Cập nhật trạng thái học của các sao (0..3) mà không cần dựng lại layout.
   */
  setStates(states) {
    if (!states || states.length !== this.layout.n) return
    // Fallback 2D đọc layout.states mỗi frame; renderer dựng lại (mất context) cũng lấy từ đây.
    this.layout.states.set(states)
    if (!this.gl || !this.stateBuf) return
    const gl = this.gl
    gl.bindBuffer(gl.ARRAY_BUFFER, this.stateBuf)
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, states)
  }

  intro(now) {
    return Math.min(1, (now - this.introStart) / 2600)
  }

  render(camera, now) {
    const t = (now - this.introStart) / 1000
    const intro = this.intro(now)
    if (this.gl) this.drawGL(camera, t, intro)
    else this.draw2D(camera, t, intro)
  }

  drawGL(camera, t, intro) {
    const gl = this.gl
    const u = this.u
    const motion = this.opts.reducedMotion ? 0 : 1
    gl.viewport(0, 0, this.canvas.width, this.canvas.height)

    // 1. Tinh vân nền không gian sâu (hoặc nền tối thuần khi tắt)
    if (this.showNebula) {
      gl.disable(gl.BLEND)
      gl.useProgram(this.nebProg)
      gl.uniform1f(u.nTime, motion ? t : 0)
      gl.uniform1f(u.nYaw, camera.yaw)
      gl.uniform1f(u.nAspect, this.width / this.height)
      gl.uniform1f(u.nIntro, intro)
      gl.uniform1i(u.nOct, this.opts.quality === "low" ? 3 : 5)
      gl.bindVertexArray(this.emptyVao)
      gl.drawArrays(gl.TRIANGLES, 0, 3)
    } else {
      gl.clearColor(
        0.012 + BACKGROUND_LIFT,
        0.016 + BACKGROUND_LIFT,
        0.035 + BACKGROUND_LIFT,
        1.0,
      )
      gl.clear(gl.COLOR_BUFFER_BIT)
    }

    // Blend cộng sáng
    gl.enable(gl.BLEND)
    gl.blendFunc(gl.ONE, gl.ONE)

    const scale = Math.min(this.width, this.height) / 520

    // 2. Pass đường nối chòm sao 12 cung Hoàng đạo (dịu nhẹ để không lấn át cấu trúc xoắn)
    gl.useProgram(this.lineProg)
    gl.uniformMatrix4fv(u.lVP, false, camera.vp)
    gl.uniform1f(u.lIntro, intro)
    gl.uniform1f(u.lAlpha, 0.1)
    gl.bindVertexArray(this.lineVao)
    gl.drawElements(gl.LINES, this.lineCount, gl.UNSIGNED_INT, 0)

    // 3. Pass sao từ vựng tương tác (100% clickable)
    gl.useProgram(this.starProg)
    gl.uniformMatrix4fv(u.sVP, false, camera.vp)
    gl.uniform1f(u.sTime, t)
    gl.uniform1f(u.sIntro, intro)
    gl.uniform1f(u.sScale, scale)
    gl.uniform1f(u.sDpr, this.dpr)
    gl.uniform1f(u.sHover, this.currentHover)
    gl.uniform1f(u.sHoverT, easeM3Fast(this.hoverT))
    gl.uniform1f(u.sPrevHover, this.prevHover)
    gl.uniform1f(u.sPrevHoverT, easeM3Fast(this.prevHoverT))
    gl.uniform1f(u.sSelected, this.currentSelected)
    gl.uniform1f(u.sSelectedT, easeM3Fast(this.selectedT))
    gl.uniform1f(u.sPrevSelected, this.prevSelected)
    gl.uniform1f(u.sPrevSelectedT, easeM3Fast(this.prevSelectedT))
    gl.uniform1f(u.sMotion, motion)
    const exposure = Math.max(
      1.15,
      Math.min(1.85, Math.sqrt(7000 / Math.max(1, this.layout.n))),
    )
    gl.uniform1f(u.sExposure, exposure)
    gl.bindVertexArray(this.starVao)
    gl.drawArrays(gl.POINTS, 0, this.layout.n)
    gl.bindVertexArray(null)
  }

  /** Fallback không có WebGL2: cùng layout & màu, glow đơn giản. */
  draw2D(camera, t, intro) {
    const g = this.ctx2d
    if (!g) return
    g.setTransform(this.dpr, 0, 0, this.dpr, 0, 0)
    const bg = g.createRadialGradient(
      this.width / 2,
      this.height / 2,
      0,
      this.width / 2,
      this.height / 2,
      Math.max(this.width, this.height) * 0.7,
    )
    // = #1b1d38 / #090c18 cộng BACKGROUND_LIFT (0.05 ≈ 13/255 mỗi kênh)
    bg.addColorStop(0, "#282a45")
    bg.addColorStop(1, "#161925")
    g.fillStyle = bg
    g.fillRect(0, 0, this.width, this.height)
    g.globalCompositeOperation = "lighter"
    const { positions, colors, states, n } = this.layout
    const exposure = Math.max(
      0.55,
      Math.min(1.35, Math.sqrt(2500 / Math.max(1, n))),
    )
    const hovT = easeM3Fast(this.hoverT)
    const prevHovT = easeM3Fast(this.prevHoverT)
    const selT = easeM3Fast(this.selectedT)
    const prevSelT = easeM3Fast(this.prevSelectedT)

    for (let i = 0; i < n; i++) {
      const s = camera.worldToScreen(
        positions[i * 3],
        positions[i * 3 + 1],
        positions[i * 3 + 2],
      )
      if (!s) continue
      const isSel =
        i === this.currentSelected
          ? selT
          : i === this.prevSelected
            ? prevSelT
            : 0
      const isHov =
        i === this.currentHover ? hovT : i === this.prevHover ? prevHovT : 0
      const st = states[i] ?? 0
      const sd = this.layout.seeds ? this.layout.seeds[i] : 0.5
      const tierScale = sd >= 0.95 ? 1.65 : sd >= 0.75 ? 1.25 : 1.0
      const stateScale =
        st > 2.5 ? 1.65 : st > 1.5 ? 1.35 : st > 0.5 ? 1.1 : 0.85
      const aSize = 3.2 * tierScale * stateScale
      const targetHoverPx = Math.max(aSize * 1.45, 14.0)
      const targetSelectPx = Math.max(aSize * 1.8, 18.0)
      let targetSize = aSize
      targetSize += (targetHoverPx - aSize) * isHov
      targetSize += (targetSelectPx - targetSize) * isSel
      const size = Math.max(
        1.5,
        (targetSize * Math.min(this.width, this.height)) / 520 / s.depth,
      )
      const alphaMult =
        st > 2.5 ? 1.15 : st > 1.5 ? 1.0 : st > 0.5 ? 0.88 : 0.72
      const a =
        (0.65 + 0.35 * Math.max(isHov, isSel)) * intro * exposure * alphaMult
      let r = colors[i * 3] * 255
      let gg = colors[i * 3 + 1] * 255
      let b = colors[i * 3 + 2] * 255
      if (isSel > 0) {
        r = Math.min(255, r * (1 + 0.25 * isSel))
        gg = Math.min(255, gg * (1 + 0.25 * isSel))
        b = Math.min(255, b * (1 + 0.25 * isSel))
      } else if (isHov > 0) {
        r = Math.min(255, r * (1 + 0.15 * isHov))
        gg = Math.min(255, gg * (1 + 0.15 * isHov))
        b = Math.min(255, b * (1 + 0.15 * isHov))
      }
      g.fillStyle = `rgba(${r | 0},${gg | 0},${b | 0},${Math.min(1, a)})`
      g.fillRect(s.x - size / 2, s.y - size / 2, size, size)
    }
    g.globalCompositeOperation = "source-over"
  }

  /** Giải phóng tài nguyên GPU. Gọi khi unmount. */
  dispose() {
    const gl = this.gl
    if (gl) {
      this.freeGL(gl)
      this.gl = null
    }
  }
}

/** Chọn mức chất lượng trước khung hình đầu tiên. */
export function detectQuality() {
  const small = Math.min(window.screen.width, window.screen.height) < 600
  if (
    (navigator.hardwareConcurrency ?? 8) <= 4 ||
    (navigator.deviceMemory ?? 8) <= 4 ||
    small
  )
    return "low"
  return "high"
}

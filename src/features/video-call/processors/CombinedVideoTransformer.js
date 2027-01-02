// src/features/video-call/processors/CombinedVideoTransformer.js
import { VideoTransformer, BackgroundTransformer } from "@livekit/track-processors"
import {
  FaceMeshProcessor,
  FACE_OVAL,
  LEFT_EYE,
  RIGHT_EYE,
  LIPS_INNER,
  MEDIAPIPE_ASSET_PATHS,
  supportsCanvasFilter,
  makeCanvas,
  createFeatheredMask,
} from "./FaceMeshProcessor"
import {
  MOBILE_BG_MAX_DIM,
  CPU_CONSTRAINED_MAX_DIM,
  ADAPTIVE_FPS_MIN_INTERVAL_MS,
  detectLowCoreDesktop,
  detectMobileDevice,
  capMaxDimension,
  resolveAdaptiveEffectsConfig,
  createEffectsTimingTracker,
  installCanvasResizeGuard,
  restoreCanvasResizeGuard,
} from "./effectsMetrics"
import { computeOrientedDraw, resolveOrientedSize } from "./orientationMath"

export const DEFAULT_BEAUTY_OPTIONS = {
  smoothing: 0,
  brightness: 0,
  warmth: 0,
  colorFilter: 0,
  faceSlim: 0,       // 0-100 — face-aware, requires MediaPipe
  eyeEnlarge: 0,     // 0-100 — face-aware, requires MediaPipe
  eyeBrighten: 0,
  teethWhiten: 0,
}

export const DEFAULT_BG_OPTIONS = {
  backgroundDisabled: true,
  blurRadius: undefined,
  imagePath: undefined,
}

// ── Global wasm init serialization + Module isolation ────────────────────
// mediapipe/face_mesh and @mediapipe/tasks-vision both use Emscripten
// Module globals on window. Concurrent or sequential instantiation without
// isolation leaves `Module.arguments` getter from the first wasm (which
// aborts on access) polluting the second init:
//   vision_wasm_internal.js:2807 Object.get Module.arguments → abort
// Chain + isolate window.Module for each init.
let wasmInitChain = Promise.resolve()
const chainWasmInit = (fn) => {
  const p = wasmInitChain.then(fn, fn)
  wasmInitChain = p.catch(() => {})
  return p
}
const withIsolatedModule = async (fn) => {
  const g = typeof window !== "undefined" ? window : typeof globalThis !== "undefined" ? globalThis : null
  if (!g) return fn()
  const prevModule = g.Module
  const hadModule = "Module" in g
  // Give each wasm a fresh Module to avoid cross-pollution
  g.Module = {}
  try {
    return await fn()
  } finally {
    if (!hadModule) {
      try { delete g.Module } catch {}
    } else {
      g.Module = prevModule
    }
  }
}

// Re-exported for existing imports (tests/UI) — canonical definitions live in
// effectsMetrics.js.
export { MOBILE_BG_MAX_DIM, CPU_CONSTRAINED_MAX_DIM, capMaxDimension }
export const MOBILE_BG_MIN_FRAME_INTERVAL_MS = ADAPTIVE_FPS_MIN_INTERVAL_MS // ~15 fps cap on mobile / CPU-constrained devices

/**
 * A single VideoTransformer that handles beauty effects (Canvas 2D filters +
 * face-aware targeted effects via MediaPipe Face Mesh) as a pre-processing step,
 * then optionally delegates to BackgroundTransformer for background blur / virtual
 * background.
 *
 * BackgroundTransformer and FaceMeshProcessor are lazy-initialized only when
 * actually needed, so basic beauty works independently of WebGL2 / MediaPipe CDN.
 */
export class CombinedVideoTransformer extends VideoTransformer {
  _beautyOptions = { ...DEFAULT_BEAUTY_OPTIONS }
  _bgOptions = { ...DEFAULT_BG_OPTIONS }

  // ── Portrait hint from caller (mobile vertical) ─────────────────────────
  // iPhone held portrait often still delivers landscape frames (e.g. 1280x720
  // rotation:0). When true and input is landscape with no rotation metadata,
  // bake a 90° rotation in canvas so output is true portrait (measured S=270
  // sensor content needs +90, not +270 — see transform()). Set via update().
  _forcePortrait = false
  _facingMode = "user"

  // ── [DIAG-v4 TEMP] per-frame orientation snapshot (plain assignment, no ──
  // console spam). Surfaced on window.__iphoneDiag only when ?iphonedbg=1 so
  // a phone without devtools can report: input dims, raw vs effective
  // rotation, output dims. REMOVE before closing the iPhone rotation issue.
  _lastDiag = null
  _diagEnabled = false

  // ── BackgroundTransformer (lazy) ──────────────────────────────────────────
  _bgTransformer = null
  _bgTransformerReady = false
  _bgInitializing = false
  _bgInitW = 0
  _bgInitH = 0
  // True when background segmentation is unsupported on this browser (e.g. iOS
  // Safari lacks WebGL2 / createImageBitmap). Once detected we stop trying so we
  // don't re-attempt init on every frame.
  _bgUnsupported = false

  // ── FaceMeshProcessor (lazy) ──────────────────────────────────────────────
  _faceMesh = null
  _faceMeshReady = false
  _faceMeshInitializing = false

  // ── Stored init options for lazy-init ─────────────────────────────────────
  _initOpts = null

  // ── Beauty intermediate canvas ────────────────────────────────────────────
  _beautyCanvas = null
  _beautyCtx = null

  // ── Scratch canvases for face-aware effects (allocated once) ──────────────
  _scratchCanvas = null
  _scratchCtx = null
  _maskCanvas = null
  _maskCtx = null
  _maskTempCanvas = null
  _maskTempCtx = null

  // ── Temporal smoothing for FaceMesh landmarks ─────────────────────────────
  // EMA of landmark positions across frames. Reduces per-frame jitter that
  // makes effect boundaries flicker and appear as a visible shape on the face.
  _smoothedLandmarks = null

  // ── Mobile Safari / DOM perf caches ───────────────────────────────────────
  _isMobile = detectMobileDevice()
  _isLowCoreDesktop = detectLowCoreDesktop()
  _targetMaxDimension = null
  _cpuConstrained = false
  _lastBgFrameTimeMs = 0
  _outputCanvasNodes = null
  _outputCanvasQueried = false
  _lastSyncedW = 0
  _lastSyncedH = 0

  // ── Adaptive effects config & timing metrics ──────────────────────────────
  _egressProfile = null
  _isScreenSharing = false
  _adaptiveEffectsCaps = true
  _onTimingUpdate = null
  _lastTimingEmitMs = 0
  _timingTracker = createEffectsTimingTracker({ windowSize: 30 })

  setTargetMaxDimension(maxDim) {
    this._targetMaxDimension =
      typeof maxDim === "number" && Number.isFinite(maxDim) && maxDim > 0
        ? Math.round(maxDim)
        : null
  }

  setCpuConstrained(constrained) {
    this._cpuConstrained = Boolean(constrained)
  }

  setEgressProfile(profile) {
    this._egressProfile = typeof profile === "string" ? profile : null
  }

  setScreenSharing(sharing) {
    this._isScreenSharing = Boolean(sharing)
  }

  setAdaptiveEffectsCaps(enabled = true) {
    this._adaptiveEffectsCaps = Boolean(enabled)
  }

  setOnTimingUpdate(cb) {
    this._onTimingUpdate = typeof cb === "function" ? cb : null
  }

  getTimingStats() {
    return this._timingTracker.getStats()
  }

  /**
   * Builds options for BackgroundTransformer with self-hosted asset paths and
   * timing hook always injected so external callers can never overwrite them.
   */
  _buildBgOptions() {
    return {
      ...this._bgOptions,
      assetPaths: {
        ...(this._bgOptions?.assetPaths || {}),
        ...MEDIAPIPE_ASSET_PATHS,
      },
      onFrameProcessed: (stats) => {
        this._timingTracker.recordBg(stats)
        this._emitTimingStats()
      },
    }
  }

  _emitTimingStats(force = false) {
    const cb = this._onTimingUpdate
    if (typeof cb !== "function") return
    const now =
      typeof performance !== "undefined" ? performance.now() : Date.now()
    if (!force && this._lastTimingEmitMs > 0 && now - this._lastTimingEmitMs < 500) {
      return
    }
    this._lastTimingEmitMs = now
    try {
      cb(this._timingTracker.getStats())
    } catch { /* ignore listener errors */ }
  }

  async init(opts) {
    // Deliberately bypass VideoTransformer.init(): upstream unconditionally
    // calls setupWebGL(outputCanvas), which is unnecessary when only Canvas 2D
    // beauty or passthrough is active and burns the WebGL context budget.
    const inputElement = opts?.inputElement || null
    if (
      inputElement &&
      typeof HTMLVideoElement !== "undefined" &&
      !(inputElement instanceof HTMLVideoElement) &&
      !inputElement.nodeType
    ) {
      throw new TypeError("Video transformer needs a HTMLVideoElement as input")
    }
    this.transformer = new TransformStream({
      transform: (frame, controller) => this.transform(frame, controller),
    })
    this.canvas = opts?.outputCanvas || null
    this.inputVideo = inputElement
    this.isDisabled = false
    this.gl = undefined
    this._initOpts = opts
    installCanvasResizeGuard(this.canvas)
    this._outputCanvasQueried = false
    this._lastSyncedW = 0
    this._lastSyncedH = 0
    this._bgInitW = 0
    this._bgInitH = 0
    // [DIAG-v4 TEMP] gate window mirror to explicit debug flag only.
    try {
      this._diagEnabled =
        typeof window !== "undefined" &&
        window.location?.search?.includes("iphonedbg") === true
    } catch {
      this._diagEnabled = false
    }
    this._initBeautyCanvas()
  }

  async restart(opts) {
    const prevCanvas = this.canvas
    const prevBgCanvas = this._bgTransformer?.canvas || null
    // Clean up any stale WebGL from a previous base init.
    if (this.gl) {
      try { this.gl.getExtension("WEBGL_lose_context")?.loseContext() } catch { /* ignore */ }
      try { this.gl.cleanup?.() } catch { /* ignore */ }
      this.gl = undefined
    }
    this.canvas = opts?.outputCanvas || null
    this.inputVideo = opts?.inputElement || null
    this.isDisabled = false
    this._initOpts = opts
    installCanvasResizeGuard(this.canvas)
    if (prevCanvas && prevCanvas !== this.canvas) {
      restoreCanvasResizeGuard(prevCanvas)
    }
    this._outputCanvasQueried = false
    this._lastSyncedW = 0
    this._lastSyncedH = 0
    this._bgTransformerReady = false
    this._faceMeshReady = false
    if (this._bgTransformer) {
      this._closeBgImageBitmap()
      await this._bgTransformer.restart(opts)
      await this._bgTransformer.update(this._buildBgOptions())
      const nextBgCanvas = this._bgTransformer.canvas || null
      if (nextBgCanvas && nextBgCanvas !== this.canvas) {
        installCanvasResizeGuard(nextBgCanvas)
      }
      if (prevBgCanvas && prevBgCanvas !== nextBgCanvas && prevBgCanvas !== this.canvas) {
        restoreCanvasResizeGuard(prevBgCanvas)
      }
      this._bgTransformerReady = true
      this._bgInitW = this.canvas?.width || 0
      this._bgInitH = this.canvas?.height || 0
    }
    if (this._faceMesh) {
      await this._faceMesh.restart()
      this._faceMeshReady = this._faceMesh.initialized
    }
    this._initBeautyCanvas()
  }

  _initBeautyCanvas() {
    const w = this.canvas?.width || 1280
    const h = this.canvas?.height || 720
    const ensureCanvas = (canvas) => {
      const c = canvas || makeCanvas(w, h)
      if (c.width !== w) c.width = w
      if (c.height !== h) c.height = h
      return c
    }
    this._beautyCanvas = ensureCanvas(this._beautyCanvas)
    this._beautyCtx = this._beautyCanvas.getContext("2d", { willReadFrequently: true })
    this._scratchCanvas = ensureCanvas(this._scratchCanvas)
    this._scratchCtx = this._scratchCanvas.getContext("2d")
    this._maskCanvas = ensureCanvas(this._maskCanvas)
    this._maskCtx = this._maskCanvas.getContext("2d", { willReadFrequently: true })
    this._maskTempCanvas = ensureCanvas(this._maskTempCanvas)
    this._maskTempCtx = this._maskTempCanvas.getContext("2d", { willReadFrequently: true })
  }

  // ── Lazy initializers ────────────────────────────────────────────────────

  /**
   * Lazy-initializes BackgroundTransformer using current _bgOptions, and
   * restarts its WebGL pipeline whenever the working frame size diverges from
   * the size allocated at init (setupWebGL allocates fixed-size mask
   * framebuffers once, so shrinking the canvas causes the mask/background to
   * render only into one corner).
   */
  async _ensureBgTransformer(targetW = 0, targetH = 0) {
    if (this._bgInitializing || this._bgUnsupported || !this._initOpts) return
    const hasTarget =
      typeof targetW === "number" &&
      targetW > 0 &&
      typeof targetH === "number" &&
      targetH > 0
    const needsResync =
      this._bgTransformerReady &&
      this._bgTransformer &&
      hasTarget &&
      (this._bgInitW !== targetW || this._bgInitH !== targetH)
    if (this._bgTransformerReady && !needsResync) return
    if (!BackgroundTransformer.isSupported) {
      this._bgUnsupported = true
      return
    }
    return chainWasmInit(() =>
      withIsolatedModule(async () => {
        if (this._bgInitializing || this._bgUnsupported || !this._initOpts) return
        const resync =
          this._bgTransformerReady &&
          this._bgTransformer &&
          hasTarget &&
          (this._bgInitW !== targetW || this._bgInitH !== targetH)
        if (this._bgTransformerReady && !resync) return
        this._bgInitializing = true
        try {
          if (hasTarget) {
            this._syncOutputCanvasSize(targetW, targetH)
          }
          // WHY (2027-01-02 / bg-webgl-init-race): BackgroundProcessor.init() allocates
          // WebGL mask/blur framebuffers synchronously at the pre-await canvas size
          // before yielding on WASM load. Capture size pre-await so mid-init canvas
          // shrinks still trigger needsResync on the next frame.
          const initW = this.canvas?.width || (hasTarget ? targetW : 0)
          const initH = this.canvas?.height || (hasTarget ? targetH : 0)
          if (resync) {
            const prevBgCanvas = this._bgTransformer.canvas || null
            this._closeBgImageBitmap()
            await this._bgTransformer.restart({
              ...this._initOpts,
              outputCanvas: this.canvas,
            })
            await this._bgTransformer.update(this._buildBgOptions())
            const nextBgCanvas = this._bgTransformer.canvas || null
            if (nextBgCanvas && nextBgCanvas !== this.canvas) {
              installCanvasResizeGuard(nextBgCanvas)
            }
            if (prevBgCanvas && prevBgCanvas !== nextBgCanvas && prevBgCanvas !== this.canvas) {
              restoreCanvasResizeGuard(prevBgCanvas)
            }
          } else {
            this._bgTransformer = new BackgroundTransformer(this._buildBgOptions())
            await this._bgTransformer.init(this._initOpts)
            installCanvasResizeGuard(this._bgTransformer.canvas)
            this._bgTransformerReady = true
          }
          this._bgInitW = initW
          this._bgInitH = initH
        } catch (err) {
          const msg = String(err?.message || err || "")
          const isTransient =
            msg.includes("Module.arguments") ||
            msg.includes("arguments_") ||
            msg.includes("Shader compile") ||
            msg.includes("Too many active WebGL")
          console.error(
            resync
              ? "[CombinedVideoTransformer] BackgroundTransformer resync failed:"
              : "[CombinedVideoTransformer] BackgroundTransformer init failed:",
            err,
          )
          if (isTransient || resync) {
            try {
              this._bgTransformer?.gl?.getExtension("WEBGL_lose_context")?.loseContext()
            } catch {}
            try {
              this.gl?.getExtension("WEBGL_lose_context")?.loseContext()
            } catch {}
          }
          try { restoreCanvasResizeGuard(this._bgTransformer?.canvas) } catch { /* ignore */ }
          this._bgTransformer = null
          this._bgTransformerReady = false
          this._bgInitW = 0
          this._bgInitH = 0
          if (!isTransient && !resync) {
            this._bgUnsupported = true
          }
        } finally {
          this._bgInitializing = false
        }
      })
    )
  }

  /**
   * Lazy-initializes FaceMeshProcessor.
   * Called only when a face-aware effect (faceSlim / eyeEnlarge / skin smoothing)
   * is actually active.
   */
  async _ensureFaceMesh() {
    if (this._faceMeshReady || this._faceMeshInitializing) return
    return chainWasmInit(() =>
      withIsolatedModule(async () => {
        if (this._faceMeshReady || !this) return
        if (this._faceMeshInitializing) return
        this._faceMeshInitializing = true
        try {
          this._faceMesh = new FaceMeshProcessor()
          await this._faceMesh.init()
          this._faceMeshReady = this._faceMesh.initialized
          if (!this._faceMeshReady) {
            console.warn(
              "[CombinedVideoTransformer] FaceMesh init failed — falling back to global filters"
            )
          }
        } catch (err) {
          console.error("[CombinedVideoTransformer] FaceMeshProcessor init error:", err)
          this._faceMesh = null
        } finally {
          this._faceMeshInitializing = false
        }
      })
    )
  }

  // ── Helpers ───────────────────────────────────────────────────────────────

  /**
   * Build a CSS filter string for global Canvas 2D effects.
   * All values are intensity-based (0–100), interpolated so higher
   * values produce stronger effects.
   *
   * @param {{ includeSmoothing?: boolean }} opts
   */
  _buildFilter({ includeSmoothing = true } = {}) {
    const parts = []
    const { smoothing, brightness, warmth, colorFilter } =
      this._beautyOptions

    // Skin smoothing fallback (face mesh unavailable): very subtle global softening.
    // Max 1.5 px — noticeably different from 0 but not a distracting blur.
    if (includeSmoothing && smoothing > 0) {
      parts.push(`blur(${(smoothing / 100 * 1.5).toFixed(1)}px)`)
    }

    // Brightness boost: 0→1.0, 50→1.5, 100→2.0
    if (brightness > 0) {
      parts.push(`brightness(${(1 + brightness / 100).toFixed(2)})`)
    }

    // Warm tone: mixed sepia + saturate
    if (warmth > 0) {
      parts.push(
        `sepia(${(warmth / 200).toFixed(3)}) saturate(${(1 + warmth / 200).toFixed(2)})`,
      )
    }

    // Color filter (vivid): saturate + contrast boost
    if (colorFilter > 0) {
      parts.push(
        `saturate(${(1 + colorFilter / 100).toFixed(2)}) contrast(${(1 + colorFilter / 200).toFixed(2)})`,
      )
    }

    // eyeBrighten and teethWhiten are handled as face-aware pixel effects
    // (_applyEyeBrighten / _applyTeethWhiten) — not as global CSS filters.

    return parts.length ? parts.join(" ") : "none"
  }

  _hasBeauty() {
    return Object.values(this._beautyOptions).some(Boolean)
  }

  /** True when any face-aware effect is active AND above zero. */
  _needsFaceMesh() {
    return (
      this._beautyOptions.faceSlim > 0 ||
      this._beautyOptions.eyeEnlarge > 0 ||
      this._beautyOptions.eyeBrighten > 0 ||
      this._beautyOptions.teethWhiten > 0
    )
  }

  _hasBg() {
    if (this._bgUnsupported) return false
    return (
      !this._bgOptions.backgroundDisabled &&
      (typeof this._bgOptions.imagePath === "string" ||
        typeof this._bgOptions.blurRadius === "number")
    )
  }

  // ── Face-aware effect implementations ─────────────────────────────────────

  /**
   * Skin smoothing: blur only inside the face oval (convex hull).
   * Falls back to global blur when landmarks unavailable.
   *
   * @param {CanvasRenderingContext2D} ctx — main beauty canvas context
   * @param {Array} landmarks — 468-point MediaPipe landmarks
   * @param {number} width
   * @param {number} height
   * @param {number} factor — 0-100
   */
  _applySkinSmoothing(ctx, landmarks, width, height, factor) {
    if (factor <= 0) return

    // blur() requires ctx.filter support; skip entirely on Safari < 18
    if (!supportsCanvasFilter) return

    // Reduced radius (max 4 px) — a lighter Gaussian preserves facial edges
    // while still smoothing fine skin texture.
    const blurPx = Math.max(1, Math.round((factor / 100) * 4))
    // Wider feather (min 30px) ensures the mask fades so gradually that the
    // oval boundary becomes invisible even on high-contrast skin edges.
    const featherPx = Math.max(30, blurPx * 8)

    if (!landmarks) {
      // No face mesh → subtle global blur handled by _buildFilter
      return
    }

    // 1. Build feathered face-oval mask
    const ovalPx = FACE_OVAL.map((i) => ({
      x: landmarks[i].x * width,
      y: landmarks[i].y * height,
    }))
    const maskCtx = createFeatheredMask(
      ovalPx,
      width,
      height,
      featherPx,
      this._maskCanvas,
      this._maskTempCanvas,
    )

    // 2. Create blurred copy of current canvas
    this._scratchCtx.clearRect(0, 0, width, height)
    this._scratchCtx.filter = `blur(${blurPx}px)`
    this._scratchCtx.drawImage(ctx.canvas, 0, 0, width, height)
    this._scratchCtx.filter = "none"
    // _scratchCanvas now holds the blurred full frame

    // 3. Apply mask to blurred copy → keep only blurred pixels inside oval
    this._scratchCtx.globalCompositeOperation = "destination-in"
    this._scratchCtx.drawImage(maskCtx.canvas, 0, 0)
    this._scratchCtx.globalCompositeOperation = "source-over"

    // 4. Draw the masked-blurred version at partial opacity on top of the
    //    original — frequency-separation style: blurred low-frequencies are
    //    blended in while some original skin texture (high-freq) is preserved.
    //    At factor=100 this gives 80% blurred + 20% original = natural result.
    //    No getImageData/putImageData round-trip: the canvas already holds the
    //    original frame untouched.
    ctx.globalCompositeOperation = "source-over"
    ctx.globalAlpha = (factor / 100) * 0.8
    ctx.drawImage(this._scratchCanvas, 0, 0)

    // Reset compositing
    ctx.globalAlpha = 1.0
    ctx.globalCompositeOperation = "source-over"
  }

  /**
   * Face slimming via reverse-map warp.
   * For each destination pixel inside the face oval, we sample from a source
   * position that is slightly *further* from the face centre horizontally.
   * This makes the face appear narrower without leaving gaps at the edges.
   * Works on all browsers — uses getImageData / putImageData, no ctx.filter.
   */
  _applyFaceSlim(ctx, landmarks, width, height, factor) {
    if (factor <= 0 || !landmarks) return

    const ovalPx = FACE_OVAL.map((i) => ({
      x: landmarks[i].x * width,
      y: landmarks[i].y * height,
    }))

    let cx = 0, cy = 0
    for (const p of ovalPx) { cx += p.x; cy += p.y }
    cx /= ovalPx.length
    cy /= ovalPx.length

    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity
    for (const p of ovalPx) {
      if (p.x < minX) minX = p.x; if (p.x > maxX) maxX = p.x
      if (p.y < minY) minY = p.y; if (p.y > maxY) maxY = p.y
    }

    const halfW = (maxX - minX) / 2
    const halfH = (maxY - minY) / 2
    if (halfW < 4 || halfH < 4) return

    // Expand factor: sample further from centre → face appears narrower.
    // Max 15 % at factor = 100.
    const expand = 1 + (factor / 100) * 0.15

    // The warp zone extends to dist=1.8 of the face ellipse. The rect must be
    // wide enough to contain all pixels that will be processed (1.8×halfW outside
    // the oval's bounding box on each side).
    const margin = Math.ceil(halfW * 0.8) + 8
    const rx = Math.max(0, Math.floor(minX - margin))
    const ry = Math.max(0, Math.floor(minY - margin))
    const rw = Math.min(width - rx, Math.ceil(maxX - minX + margin * 2))
    const rh = Math.min(height - ry, Math.ceil(maxY - minY + margin * 2))
    if (rw < 4 || rh < 4) return

    const srcData = ctx.getImageData(rx, ry, rw, rh)
    const src = srcData.data
    const out = new Uint8ClampedArray(src.length)

    const lcx = cx - rx
    const lcy = cy - ry

    for (let y = 0; y < rh; y++) {
      for (let x = 0; x < rw; x++) {
        const dx = x - lcx
        const dy = y - lcy
        const nx = dx / halfW
        const ny = dy / halfH
        const dist = Math.sqrt(nx * nx + ny * ny)
        const oi = (y * rw + x) * 4

        if (dist < 1.8) {
          // Smoothstep falloff starting from dist=0.5 to dist=1.8 — the extra-wide
          // transition zone (vs [0.7,1.5]) gives the warp so many pixels to fade
          // that the boundary becomes imperceptible, especially after landmark smoothing.
          const t = Math.max(0, Math.min(1, (dist - 0.5) / 1.3))
          const falloff = 1 - t * t * (3 - 2 * t)
          const eff = 1 + (expand - 1) * falloff

          // Reverse-map: read from further out in the horizontal axis
          const sx = lcx + dx * eff
          const sy = lcy + dy

          // Edge-clamp: prevents out-of-bounds reads from copying wrong pixels
          const rawFx = Math.floor(sx)
          const fx = Math.max(0, Math.min(rw - 2, rawFx))
          const wx = Math.max(0, Math.min(1, sx - rawFx))
          const fy = Math.max(0, Math.min(rh - 2, Math.floor(sy)))
          const wy = Math.max(0, Math.min(1, sy - Math.floor(sy)))
          for (let c = 0; c < 4; c++) {
            const i00 = (fy * rw + fx) * 4 + c
            const i10 = (fy * rw + fx + 1) * 4 + c
            const i01 = ((fy + 1) * rw + fx) * 4 + c
            const i11 = ((fy + 1) * rw + fx + 1) * 4 + c
            out[oi + c] = Math.round(
              src[i00] * (1 - wx) * (1 - wy) +
              src[i10] * wx * (1 - wy) +
              src[i01] * (1 - wx) * wy +
              src[i11] * wx * wy,
            )
          }
        } else {
          out[oi] = src[oi]; out[oi + 1] = src[oi + 1]
          out[oi + 2] = src[oi + 2]; out[oi + 3] = src[oi + 3]
        }
      }
    }

    ctx.putImageData(new ImageData(out, rw, rh), rx, ry)
  }

  /**
   * Eye enlargement via reverse-map warp.
   * For each destination pixel inside the eye warp radius, sample from a source
   * position closer to the eye centre — creating a magnifying-lens effect that
   * makes the eye appear larger.  Works without ctx.filter (Safari compatible).
   */
  _applyEyeEnlarge(ctx, landmarks, width, height, factor) {
    if (factor <= 0 || !landmarks) return

    const scale = 1 + (factor / 100) * 0.20 // up to 20 % magnification
    if (scale <= 1.001) return

    for (const eyeIndices of [LEFT_EYE, RIGHT_EYE]) {
      this._enlargeOneEye(ctx, landmarks, eyeIndices, width, height, scale)
    }
  }

  _enlargeOneEye(ctx, landmarks, eyeIndices, width, height, scale) {
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity
    for (const i of eyeIndices) {
      const lm = landmarks[i]
      if (!lm) continue
      const px = lm.x * width, py = lm.y * height
      if (px < minX) minX = px; if (px > maxX) maxX = px
      if (py < minY) minY = py; if (py > maxY) maxY = py
    }
    if (!isFinite(minX)) return

    const cx = (minX + maxX) / 2
    const cy = (minY + maxY) / 2
    const eyeSize = Math.max(maxX - minX, maxY - minY)
    const R = eyeSize * 1.4  // warp radius — slightly larger than the eye

    const margin = R + 2
    const rx = Math.max(0, Math.floor(cx - margin))
    const ry = Math.max(0, Math.floor(cy - margin))
    const rw = Math.min(width - rx, Math.ceil(margin * 2))
    const rh = Math.min(height - ry, Math.ceil(margin * 2))
    if (rw < 4 || rh < 4) return

    const srcData = ctx.getImageData(rx, ry, rw, rh)
    const src = srcData.data
    const out = new Uint8ClampedArray(src.length)

    const lcx = cx - rx
    const lcy = cy - ry

    for (let y = 0; y < rh; y++) {
      for (let x = 0; x < rw; x++) {
        const dx = x - lcx
        const dy = y - lcy
        const r = Math.sqrt(dx * dx + dy * dy)
        const oi = (y * rw + x) * 4

        if (r < R) {
          // Smoothstep falloff: full magnification at centre, zero derivative at
          // edge R — eliminates the visible ring left by the old quadratic falloff.
          const t = r / R
          const falloff = 1 - t * t * (3 - 2 * t) // smoothstep: 1 at t=0, 0 at t=1
          const eff = 1 + (scale - 1) * falloff

          // Reverse-map: dest pixel reads from source closer to eye centre
          const sx = lcx + dx / eff
          const sy = lcy + dy / eff

          const fx = Math.floor(sx)
          const fy = Math.floor(sy)
          const wx = sx - fx
          const wy = sy - fy

          if (fx >= 0 && fx < rw - 1 && fy >= 0 && fy < rh - 1) {
            for (let c = 0; c < 4; c++) {
              const i00 = (fy * rw + fx) * 4 + c
              const i10 = (fy * rw + fx + 1) * 4 + c
              const i01 = ((fy + 1) * rw + fx) * 4 + c
              const i11 = ((fy + 1) * rw + fx + 1) * 4 + c
              out[oi + c] = Math.round(
                src[i00] * (1 - wx) * (1 - wy) +
                src[i10] * wx * (1 - wy) +
                src[i01] * (1 - wx) * wy +
                src[i11] * wx * wy,
              )
            }
          } else {
            out[oi] = src[oi]; out[oi + 1] = src[oi + 1]
            out[oi + 2] = src[oi + 2]; out[oi + 3] = src[oi + 3]
          }
        } else {
          out[oi] = src[oi]; out[oi + 1] = src[oi + 1]
          out[oi + 2] = src[oi + 2]; out[oi + 3] = src[oi + 3]
        }
      }
    }

    ctx.putImageData(new ImageData(out, rw, rh), rx, ry)
  }

  /**
   * Eye brightening: boost brightness + contrast in a localised region around
   * each eye using pixel manipulation (no ctx.filter — Safari compatible).
   * A radial weight ensures a smooth, natural-looking blend.
   */
  _applyEyeBrighten(ctx, landmarks, width, height, factor) {
    if (factor <= 0 || !landmarks) return

    for (const eyeIndices of [LEFT_EYE, RIGHT_EYE]) {
      this._brightenEyeRegion(ctx, landmarks, eyeIndices, width, height, factor)
    }
  }

  _brightenEyeRegion(ctx, landmarks, eyeIndices, width, height, factor) {
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity
    for (const i of eyeIndices) {
      const lm = landmarks[i]
      if (!lm) continue
      const px = lm.x * width, py = lm.y * height
      if (px < minX) minX = px; if (px > maxX) maxX = px
      if (py < minY) minY = py; if (py > maxY) maxY = py
    }
    if (!isFinite(minX)) return

    const cx = (minX + maxX) / 2
    const cy = (minY + maxY) / 2
    const eyeW = (maxX - minX) * 1.8
    const eyeH = (maxY - minY) * 1.8

    const rx = Math.max(0, Math.floor(cx - eyeW / 2))
    const ry = Math.max(0, Math.floor(cy - eyeH / 2))
    const rw = Math.min(width - rx, Math.ceil(eyeW))
    const rh = Math.min(height - ry, Math.ceil(eyeH))
    if (rw < 4 || rh < 4) return

    const imageData = ctx.getImageData(rx, ry, rw, rh)
    const data = imageData.data

    // factor 0→1, 100→1.3 brightness (reduced from 1.5 — subtler = less visible boundary)
    const brightF = 1 + (factor / 100) * 0.3
    const contrastF = 1 + (factor / 100) * 0.1

    const halfW = rw / 2
    const halfH = rh / 2

    for (let y = 0; y < rh; y++) {
      for (let x = 0; x < rw; x++) {
        const nx = (x - halfW) / halfW
        const ny = (y - halfH) / halfH
        // Smoothstep radial weight: 1 at centre, 0 at ellipse boundary with
        // zero derivative at the boundary — no visible ring
        const d = Math.sqrt(nx * nx + ny * ny)
        const weight = d >= 1 ? 0 : (1 - d * d * (3 - 2 * d))
        if (weight <= 0) continue

        const i = (y * rw + x) * 4
        let r = data[i], g = data[i + 1], b = data[i + 2]

        // Apply contrast then brightness
        r = (r - 127.5) * contrastF + 127.5
        g = (g - 127.5) * contrastF + 127.5
        b = (b - 127.5) * contrastF + 127.5
        r *= brightF; g *= brightF; b *= brightF

        // Blend with original based on radial weight
        data[i]     = Math.min(255, Math.max(0, data[i]     + (r - data[i])     * weight))
        data[i + 1] = Math.min(255, Math.max(0, data[i + 1] + (g - data[i + 1]) * weight))
        data[i + 2] = Math.min(255, Math.max(0, data[i + 2] + (b - data[i + 2]) * weight))
      }
    }

    ctx.putImageData(imageData, rx, ry)
  }

  /**
   * Teeth whitening: brighten and desaturate the mouth interior region using
   * pixel manipulation (no ctx.filter — Safari compatible).
   */
  _applyTeethWhiten(ctx, landmarks, width, height, factor) {
    if (factor <= 0 || !landmarks) return

    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity
    for (const i of LIPS_INNER) {
      const lm = landmarks[i]
      if (!lm) continue
      const px = lm.x * width, py = lm.y * height
      if (px < minX) minX = px; if (px > maxX) maxX = px
      if (py < minY) minY = py; if (py > maxY) maxY = py
    }
    if (!isFinite(minX)) return

    const cx = (minX + maxX) / 2
    const cy = (minY + maxY) / 2
    const mouthW = (maxX - minX) * 1.8
    const mouthH = (maxY - minY) * 1.8

    const rx = Math.max(0, Math.floor(cx - mouthW / 2))
    const ry = Math.max(0, Math.floor(cy - mouthH / 2))
    const rw = Math.min(width - rx, Math.ceil(mouthW))
    const rh = Math.min(height - ry, Math.ceil(mouthH))
    if (rw < 4 || rh < 4) return

    const imageData = ctx.getImageData(rx, ry, rw, rh)
    const data = imageData.data

    // factor 0→1.0, 100→1.25 brightness; desat 0→0, 100→0.3 (subtler = less visible boundary)
    const brightF = 1 + (factor / 100) * 0.25
    const desat = (factor / 100) * 0.3

    const halfW = rw / 2
    const halfH = rh / 2

    for (let y = 0; y < rh; y++) {
      for (let x = 0; x < rw; x++) {
        const nx = (x - halfW) / halfW
        const ny = (y - halfH) / halfH
        const d = Math.sqrt(nx * nx + ny * ny)
        const weight = d >= 1 ? 0 : (1 - d * d * (3 - 2 * d))
        if (weight <= 0) continue

        const i = (y * rw + x) * 4
        let r = data[i] * brightF
        let g = data[i + 1] * brightF
        let b = data[i + 2] * brightF

        // Desaturate toward luminance (BT.709 weights)
        const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b
        r = r + (lum - r) * desat
        g = g + (lum - g) * desat
        b = b + (lum - b) * desat

        data[i]     = Math.min(255, Math.max(0, data[i]     + (r - data[i])     * weight))
        data[i + 1] = Math.min(255, Math.max(0, data[i + 1] + (g - data[i + 1]) * weight))
        data[i + 2] = Math.min(255, Math.max(0, data[i + 2] + (b - data[i + 2]) * weight))
      }
    }

    ctx.putImageData(imageData, rx, ry)
  }

  /**
   * Pixel-level fallback for global filters when ctx.filter is unsupported
   * (Safari < 18).  Handles brightness, warmth, and colorFilter.
   */
  _applyPixelFilters(ctx, width, height) {
    const { brightness, warmth, colorFilter } = this._beautyOptions
    if (brightness === 0 && warmth === 0 && colorFilter === 0) return

    const imageData = ctx.getImageData(0, 0, width, height)
    const data = imageData.data

    const bFactor = brightness > 0 ? 1 + brightness / 100 : 1
    const wSepia = warmth / 200          // partial sepia factor (0–0.5)
    const wSat = warmth > 0 ? 1 + warmth / 200 : 1
    const cSat = colorFilter > 0 ? 1 + colorFilter / 100 : 1
    const cCon = colorFilter > 0 ? 1 + colorFilter / 200 : 1

    for (let i = 0; i < data.length; i += 4) {
      let r = data[i], g = data[i + 1], b = data[i + 2]

      // Brightness
      if (brightness > 0) { r *= bFactor; g *= bFactor; b *= bFactor }

      // Warmth: partial sepia then saturate
      if (warmth > 0) {
        const sr = 0.393 * r + 0.769 * g + 0.189 * b
        const sg = 0.349 * r + 0.686 * g + 0.168 * b
        const sb = 0.272 * r + 0.534 * g + 0.131 * b
        r = r + (sr - r) * wSepia
        g = g + (sg - g) * wSepia
        b = b + (sb - b) * wSepia
        const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b
        r = lum + (r - lum) * wSat
        g = lum + (g - lum) * wSat
        b = lum + (b - lum) * wSat
      }

      // Color filter: saturate + contrast
      if (colorFilter > 0) {
        const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b
        r = lum + (r - lum) * cSat
        g = lum + (g - lum) * cSat
        b = lum + (b - lum) * cSat
        r = (r - 127.5) * cCon + 127.5
        g = (g - 127.5) * cCon + 127.5
        b = (b - 127.5) * cCon + 127.5
      }

      data[i]     = Math.min(255, Math.max(0, Math.round(r)))
      data[i + 1] = Math.min(255, Math.max(0, Math.round(g)))
      data[i + 2] = Math.min(255, Math.max(0, Math.round(b)))
    }

    ctx.putImageData(imageData, 0, 0)
  }

  // ── Main transform ─────────────────────────────────────────────────────────

  /**
   * Draws a VideoFrame onto a canvas applying the frame's reported rotation
   * (0/90/180/270 degrees) so portrait webcams / phones are shown upright.
   * Only rotation is baked in here — horizontal mirror stays a display-side
   * concern (CSS scaleX(-1)) so the processed track shared with other
   * participants remains non-mirrored. Returns the working [width, height].
   *
   * Geometry comes from computeOrientedDraw (orientationMath.js): rotate()
   * itself swaps the axes for 90/270, so the frame is drawn at NATIVE dims.
   * Drawing at swapped dims double-swaps — mapped rect overflows the canvas
   * (hard crop = zoom) and under-fills the other axis (letterbox), which any
   * downstream cover-fit then stretches into wide faces.
   */
  _drawFrameOriented(ctx, frame, cw, ch, rotationOverride) {
    const rotation = rotationOverride !== undefined ? rotationOverride : (Number(frame.rotation) || 0)
    const fw = Math.max(1, Math.round(frame.displayWidth))
    const fh = Math.max(1, Math.round(frame.displayHeight))
    const d = computeOrientedDraw(rotation, fw, fh, cw, ch)

    ctx.save()
    ctx.filter = "none"
    ctx.clearRect(0, 0, cw, ch)

    ctx.translate(d.translate[0], d.translate[1])
    if (d.rotate) ctx.rotate(d.rotate)
    ctx.drawImage(frame, d.dx, d.dy, d.dw, d.dh)

    ctx.restore()
  }

  /**
   * Keeps every output canvas at the rotated size (w/h).
   * iOS Safari lacks MediaStreamTrackProcessor, so LiveKit's ProcessorWrapper
   * falls back to a hidden displayCanvas sized ONCE from the source track
   * (1280x720) and every enqueue() does
   *   drawImage(processedFrame, 0, 0, displayCanvas.width, displayCanvas.height)
   * which squeezes a portrait 720x1280 frame back into landscape = wide faces.
   * Resizing that canvas (found via its data-livekit-processor marker) before
   * enqueue makes the fallback draw 1:1. No-op on the modern stream path,
   * which carries VideoFrame dims directly. Guarded so a missing DOM never throws.
   */
  _syncOutputCanvasSize(w, h) {
    try {
      if (this.canvas && (this.canvas.width !== w || this.canvas.height !== h)) {
        this.canvas.width = w
        this.canvas.height = h
      }
    } catch { /* ignore */ }

    const cached = this._outputCanvasNodes
    const needsQuery =
      !this._outputCanvasQueried ||
      (Array.isArray(cached) && cached.length > 0 && cached.some((c) => !c?.isConnected))
    if (needsQuery) {
      try {
        if (typeof document !== "undefined" && typeof document.querySelectorAll === "function") {
          this._outputCanvasNodes = Array.from(
            document.querySelectorAll("canvas[data-livekit-processor]"),
          )
        } else if (!cached) {
          this._outputCanvasNodes = []
        }
      } catch {
        if (!cached) this._outputCanvasNodes = []
      }
      // Mark queried even when 0 nodes were found so the modern stream path
      // only runs querySelectorAll once per init/restart, not every frame.
      this._outputCanvasQueried = true
    }

    if (this._lastSyncedW === w && this._lastSyncedH === h) return
    const nodes = this._outputCanvasNodes
    if (Array.isArray(nodes) && nodes.length > 0) {
      for (const c of nodes) {
        try {
          if (c && (c.width !== w || c.height !== h)) {
            c.width = w
            c.height = h
          }
        } catch { /* ignore per-canvas */ }
      }
      this._lastSyncedW = w
      this._lastSyncedH = h
    }
  }

  /** Builds a fresh VideoFrame from the beauty canvas with a safe fallback. */
  _frameFromCanvas(canvas, ts) {
    try {
      return new VideoFrame(canvas, { timestamp: ts })
    } catch {
      const fb = document.createElement("canvas")
      fb.width = canvas.width
      fb.height = canvas.height
      fb.getContext("2d").drawImage(canvas, 0, 0)
      return new VideoFrame(fb, { timestamp: ts })
    }
  }

  async transform(frame, controller) {
    const hasBeauty = this._hasBeauty()
    const hasBg = this._hasBg()

    const ts = frame.timestamp
    const fw = Math.max(1, Math.round(frame.displayWidth))
    const fh = Math.max(1, Math.round(frame.displayHeight))

    if (!isFinite(fw) || !isFinite(fh)) {
      controller.enqueue(frame)
      return
    }

    // Effective rotation: trust frame metadata first; if none but caller
    // hinted mobile portrait and sensor delivered landscape (iPhone 1280x720
    // rotation:0 in portrait hold), synthesize the missing rotation here so
    // output is true portrait.
    // ?iphonedbg evidence: eff:270 on front camera rendered upside-down
    // (S=270 sensor content + 270 = 540 = 180), so the content needs +90,
    // not +270. Proven by scripts/diag-orient-v6.cjs matrix check.
    const rawRotation = Number(frame.rotation) || 0
    let effectiveRotation = rawRotation
    if (rawRotation === 0 && this._forcePortrait && fw > fh) {
      effectiveRotation = 90
    }

    // [DIAG-v4 TEMP] snapshot before branching (cheap, no logging).
    this._lastDiag = {
      fw, fh,
      rawRot: rawRotation,
      effRot: effectiveRotation,
      fp: this._forcePortrait,
      fm: this._facingMode,
      outW: effectiveRotation === 90 || effectiveRotation === 270 ? fh : fw,
      outH: effectiveRotation === 90 || effectiveRotation === 270 ? fw : fh,
      beauty: hasBeauty,
      bg: hasBg,
    }
    if (this._diagEnabled) {
      try { window.__iphoneDiag = this._lastDiag } catch { /* ignore */ }
    }

    // Passthrough only when no effects AND no orientation to fix.
    // NOTE: must use effectiveRotation (not raw) — otherwise the iPhone
    // landscape-in-portrait case skips the bake and stays sideways.
    if (!hasBeauty && !hasBg) {
      if (effectiveRotation === 0) {
        controller.enqueue(frame)
        return
      }
      // Non-zero rotation (90/180/270): fall through to bake rotation into canvas.
    }

    // For 90/270 rotations the working canvas dims are swapped so the frame
    // is stored upright regardless of source orientation. The fallback
    // displayCanvas (iOS Safari) must follow the same size or it stretches
    // the portrait frame back into landscape (wide faces).
    const oriented = resolveOrientedSize(fw, fh, effectiveRotation)
    const {
      maxDim: effectiveMaxDim,
      throttle15Fps,
    } = resolveAdaptiveEffectsConfig({
      hasBeauty,
      hasBg,
      adaptiveEffectsCaps: this._adaptiveEffectsCaps,
      egressProfile: this._egressProfile,
      isScreenSharing: this._isScreenSharing,
      isMobile: this._isMobile,
      isLowCoreDesktop: this._isLowCoreDesktop,
      cpuConstrained: this._cpuConstrained,
      targetMaxDimension: this._targetMaxDimension,
    })

    // Throttle segmentation/beauty work to ~15 fps on mobile and
    // CPU-constrained desktops so audio and WebRTC pacing never starve the
    // main thread.
    if (throttle15Fps) {
      const now = typeof performance !== "undefined" ? performance.now() : Date.now()
      if (
        this._lastBgFrameTimeMs > 0 &&
        now - this._lastBgFrameTimeMs < ADAPTIVE_FPS_MIN_INTERVAL_MS
      ) {
        try { frame.close() } catch { /* ignore */ }
        return
      }
      this._lastBgFrameTimeMs = now
    }

    // Fast-path: when only virtual background is active on desktop with no
    // rotation fix or dimension/CPU cap needed, pass the VideoFrame straight
    // to BackgroundTransformer to avoid an extra canvas draw + copy.
    if (
      !hasBeauty &&
      effectiveRotation === 0 &&
      hasBg &&
      !throttle15Fps &&
      !effectiveMaxDim
    ) {
      await this._ensureBgTransformer(oriented.w, oriented.h)
      if (this._bgTransformerReady) {
        this._syncOutputCanvasSize(oriented.w, oriented.h)
        await this._bgTransformer.transform(frame, controller)
        return
      }
    }

    // Resize working canvases dynamically to match the effective target
    // dimension (e.g. 640x360 co-publish, 480p CPU-constrained, 320x180 Tier 2).
    const { w, h } = effectiveMaxDim
      ? capMaxDimension(oriented.w, oriented.h, effectiveMaxDim)
      : oriented
    this._syncOutputCanvasSize(w, h)

    // Ensure canvases are the correct size
    if (this._beautyCanvas.width !== w) this._beautyCanvas.width = w
    if (this._beautyCanvas.height !== h) this._beautyCanvas.height = h
    if (this._scratchCanvas.width !== w) this._scratchCanvas.width = w
    if (this._scratchCanvas.height !== h) this._scratchCanvas.height = h
    if (this._maskCanvas.width !== w) this._maskCanvas.width = w
    if (this._maskCanvas.height !== h) this._maskCanvas.height = h

    // ── Step 1: Draw raw frame (oriented) onto beauty canvas ───────────────
    this._drawFrameOriented(this._beautyCtx, frame, w, h, effectiveRotation)
    frame.close()

    if (hasBeauty) {
      const beautyStartMs =
        typeof performance !== "undefined" ? performance.now() : Date.now()
      // ── Step 2: Face-aware effects (if mesh available) ────────────────────
      let faceMeshUsed = false
      const needsMesh = this._needsFaceMesh()
      const smoothingOn = this._beautyOptions.smoothing > 0

      // Only spin up MediaPipe when we have a face-aware effect active.
      // Smoothing also benefits from the face mask, so we try to use it.
      if (needsMesh || smoothingOn) {
        await this._ensureFaceMesh()
      }

      let landmarks = null
      if (this._faceMeshReady) {
        landmarks = await this._faceMesh.detect(this._beautyCanvas)
      }

      // Temporal EMA smoothing: blend 35% new / 65% previous landmark positions.
      // This eliminates per-frame jitter that makes effect boundaries flicker as
      // a visible oval/circle outline. Lower alpha = more stable but slightly
      // behind fast head movements (0.35 is a good balance).
      if (landmarks) {
        if (this._smoothedLandmarks && this._smoothedLandmarks.length === landmarks.length) {
          const alpha = 0.35
          this._smoothedLandmarks = landmarks.map((lm, i) => {
            const prev = this._smoothedLandmarks[i]
            return {
              x: alpha * lm.x + (1 - alpha) * prev.x,
              y: alpha * lm.y + (1 - alpha) * prev.y,
              z: alpha * lm.z + (1 - alpha) * prev.z,
            }
          })
        } else {
          this._smoothedLandmarks = landmarks
        }
      } else {
        this._smoothedLandmarks = null
      }
      const smoothedLandmarks = this._smoothedLandmarks

      if (smoothedLandmarks) {
        // Face mesh is available — apply face-aware effects in order:
        // 1. Skin smoothing (face oval blur — skipped if ctx.filter unsupported)
        // 2. Face slimming (reverse-map warp)
        // 3. Eye enlargement (reverse-map warp)
        // 4. Eye brightening (pixel brightness around eyes)
        // 5. Teeth whitening (pixel brighten/desaturate in mouth region)
        this._applySkinSmoothing(
          this._beautyCtx, smoothedLandmarks, w, h, this._beautyOptions.smoothing
        )
        this._applyFaceSlim(
          this._beautyCtx, smoothedLandmarks, w, h, this._beautyOptions.faceSlim
        )
        this._applyEyeEnlarge(
          this._beautyCtx, smoothedLandmarks, w, h, this._beautyOptions.eyeEnlarge
        )
        this._applyEyeBrighten(
          this._beautyCtx, smoothedLandmarks, w, h, this._beautyOptions.eyeBrighten
        )
        this._applyTeethWhiten(
          this._beautyCtx, smoothedLandmarks, w, h, this._beautyOptions.teethWhiten
        )
        faceMeshUsed = true
      }

      // ── Step 3: Global filters (brightness, warmth, colorFilter) ─────────
      // When face mesh handled smoothing, skip the global blur fallback.
      const includeSmoothing = !faceMeshUsed || !smoothingOn
      const filter = this._buildFilter({ includeSmoothing })

      if (supportsCanvasFilter && filter !== "none") {
        // Use CSS canvas filter (Chrome, Firefox, Safari 18+)
        this._scratchCtx.clearRect(0, 0, w, h)
        this._scratchCtx.globalCompositeOperation = "source-over"
        this._scratchCtx.filter = filter
        this._scratchCtx.drawImage(this._beautyCanvas, 0, 0, w, h)
        this._scratchCtx.filter = "none"
        this._beautyCtx.clearRect(0, 0, w, h)
        this._beautyCtx.drawImage(this._scratchCanvas, 0, 0)
      } else if (!supportsCanvasFilter) {
        // Safari < 18: use pixel-level fallback for brightness / warmth / colorFilter
        this._applyPixelFilters(this._beautyCtx, w, h)
      }

      const beautyEndMs =
        typeof performance !== "undefined" ? performance.now() : Date.now()
      this._timingTracker.recordBeauty(Math.max(0, beautyEndMs - beautyStartMs))
      this._emitTimingStats()
    }

    // ── Step 4: Background (if requested & supported) ──────────────────────
    if (hasBg) {
      await this._ensureBgTransformer(w, h)
      if (this._bgTransformerReady) {
        let workingFrame
        try {
          workingFrame = this._frameFromCanvas(this._beautyCanvas, ts)
        } catch (e) {
          console.error("[CombinedVideoTransformer] Failed to build bg input frame", e)
          controller.enqueue(new VideoFrame(this._beautyCanvas, { timestamp: ts }))
          return
        }
        await this._bgTransformer.transform(workingFrame, controller)
        return
      }
    }

    // No background applied — enqueue the (optionally beautified) canvas frame.
    try {
      controller.enqueue(this._frameFromCanvas(this._beautyCanvas, ts))
    } catch (e) {
      console.error("[CombinedVideoTransformer] Failed to enqueue processed frame", e)
    }
  }

  // ── Configuration update ──────────────────────────────────────────────────

  update(opts) {
    if (!opts || typeof opts !== "object") return
    if (opts.targetMaxDimension !== undefined) {
      this.setTargetMaxDimension(opts.targetMaxDimension)
    }
    if (opts.cpuConstrained !== undefined) {
      this.setCpuConstrained(opts.cpuConstrained)
    }
    if (opts.egressProfile !== undefined) {
      this.setEgressProfile(opts.egressProfile)
    }
    if (opts.isScreenSharing !== undefined) {
      this.setScreenSharing(opts.isScreenSharing)
    }
    if (opts.adaptiveEffectsCaps !== undefined) {
      this.setAdaptiveEffectsCaps(opts.adaptiveEffectsCaps)
    }
    if (opts.onTimingUpdate !== undefined) {
      this.setOnTimingUpdate(opts.onTimingUpdate)
    }
    if (opts.forcePortrait !== undefined) {
      this._forcePortrait = !!opts.forcePortrait
    }
    if (opts.facingMode !== undefined && typeof opts.facingMode === "string") {
      this._facingMode = opts.facingMode
    }
    if (opts.beautyOptions !== undefined) {
      this._beautyOptions = { ...this._beautyOptions, ...opts.beautyOptions }
    }
    if (opts.bgOptions !== undefined) {
      this._bgOptions = { ...this._bgOptions, ...opts.bgOptions }
      const nextImagePath = this._bgOptions.imagePath
      const currentImagePath = this._bgTransformer?.backgroundImageAndPath?.path
      if (this._bgTransformerReady) {
        if (nextImagePath !== currentImagePath) {
          this._closeBgImageBitmap()
        }
        // Always pass sanitized options so assetPaths/onFrameProcessed are
        // never overwritten by callers.
        this._bgTransformer.update(this._buildBgOptions()).catch((err) => {
          console.error("[CombinedVideoTransformer] BackgroundTransformer update failed:", err)
        })
      } else if (this._hasBg() && this._initOpts && !this._bgInitializing && !this._bgUnsupported) {
        // Eagerly start init when bg becomes enabled before the next frame.
        // Previously we only lazy-initialized inside transform(), so the first
        // frame after enabling bg would still show no background. Triggering
        // early reduces that flicker and also handles the re-enter case where
        // the processor is created with bg already enabled.
        this._ensureBgTransformer().catch(() => {})
      }
    }
  }

  // ── Cleanup helpers ───────────────────────────────────────────────────────

  _closeBgImageBitmap() {
    const bg = this._bgTransformer
    if (!bg) return
    try { bg.backgroundImageAndPath?.imageData?.close?.() } catch { /* ignore */ }
    try { bg.backgroundImageAndPath = null } catch { /* ignore */ }
  }

  _disposeCanvas(canvas) {
    try {
      if (canvas) {
        canvas.width = 0
        canvas.height = 0
      }
    } catch { /* ignore */ }
  }

  // ── Cleanup ───────────────────────────────────────────────────────────────

  async destroy() {
    // Serialize destroy with wasm chain to avoid concurrent init/destroy abort
    return chainWasmInit(async () => {
      if (this._faceMesh) {
        await this._faceMesh.destroy().catch(() => {})
        this._faceMesh = null
        this._faceMeshReady = false
        this._faceMeshInitializing = false
      }
      // Always destroy _bgTransformer if it exists, even when init failed
      // halfway (shader compile / Module.arguments abort leaves half GL state
      // that would cause next init to fail with Shader compile failed: null).
      if (this._bgTransformer) {
        try {
          // Explicitly lose WebGL context to avoid "Too many active WebGL
          // contexts" warning (browser limit ~16). BackgroundTransformer
          // holds its own gl, CombinedVideoTransformer holds this.gl.
          const gls = [this._bgTransformer.gl, this.gl].filter(Boolean)
          for (const gl of gls) {
            try {
              gl.getExtension("WEBGL_lose_context")?.loseContext()
            } catch {}
          }
          this._closeBgImageBitmap()
          restoreCanvasResizeGuard(this._bgTransformer.canvas)
          await this._bgTransformer.destroy().catch(() => {})
        } catch {}
      } else if (this.gl) {
        // No bg transformer but base VideoTransformer still has a gl — lose it explicitly.
        try {
          this.gl.getExtension("WEBGL_lose_context")?.loseContext()
        } catch {}
      }
      this._bgTransformer = null
      this._bgTransformerReady = false
      this._bgInitializing = false
      this._bgInitW = 0
      this._bgInitH = 0
      // Keep _bgUnsupported false for transient Module.arguments aborts;
      // only hard unsupported (isSupported false) stays sticky.
      // Transient flag is per-instance, so reset here is safe.
      this._bgUnsupported = false
      this._initOpts = null
      this._smoothedLandmarks = null
      this._outputCanvasNodes = null
      this._outputCanvasQueried = false
      this._lastSyncedW = 0
      this._lastSyncedH = 0
      this._lastBgFrameTimeMs = 0
      this._lastTimingEmitMs = 0
      this._onTimingUpdate = null
      restoreCanvasResizeGuard(this.canvas)
      this._disposeCanvas(this._beautyCanvas)
      this._disposeCanvas(this._scratchCanvas)
      this._disposeCanvas(this._maskCanvas)
      this._disposeCanvas(this._maskTempCanvas)
      this._beautyCanvas = null
      this._beautyCtx = null
      this._scratchCanvas = null
      this._scratchCtx = null
      this._maskCanvas = null
      this._maskCtx = null
      this._maskTempCanvas = null
      this._maskTempCtx = null
      this._timingTracker.reset()
      await super.destroy()
      // Double-lose after super.destroy in case it recreated gl
      try {
        this.gl?.getExtension("WEBGL_lose_context")?.loseContext()
      } catch {}
    })
  }
}

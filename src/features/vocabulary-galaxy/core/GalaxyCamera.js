// Orbit camera (yaw/pitch/dist quanh target) + Universe Sandbox style controls:
// - Khóa mục tiêu (Focus & Lock onto star): click vào sao để camera lướt tới và khóa tâm quay quanh sao.
// - Tách rời tự do (Free Pan / Detach): kéo chuột phải hoặc pan làm mất khóa mục tiêu để khám phá tự do.
// - Zoom logarit + Zoom-to-cursor: zoom hướng về vị trí con trỏ chuột trên mặt phẳng thiên hà.
// - Cự ly zoom sâu (MIN_DIST = 0.035) gấp 7 lần trước đây.

const FOV = 0.75
const NEAR = 0.005
const FAR = 120
const MIN_DIST = 0.05
const MAX_DIST = 45.0
const MAX_PITCH = 1.569

function perspective(fovy, aspect, near, far) {
  const f = 1 / Math.tan(fovy / 2)
  const nf = 1 / (near - far)
  return new Float32Array([
    f / aspect, 0, 0, 0,
    0, f, 0, 0,
    0, 0, (far + near) * nf, -1,
    0, 0, 2 * far * near * nf, 0,
  ])
}

function lookAt(ex, ey, ez, cx, cy, cz) {
  let zx = ex - cx
  let zy = ey - cy
  let zz = ez - cz
  let l = Math.hypot(zx, zy, zz) || 1
  zx /= l
  zy /= l
  zz /= l
  let xx = zz
  let xz = -zx
  let l2 = Math.hypot(xx, xz) || 1
  xx /= l2
  xz /= l2
  const yx = zy * xz
  const yy = zz * xx - zx * xz
  const yz = -zy * xx
  return new Float32Array([
    xx, yx, zx, 0,
    0, yy, zy, 0,
    xz, yz, zz, 0,
    -(xx * ex + xz * ez), -(yx * ex + yy * ey + yz * ez), -(zx * ex + zy * ey + zz * ez), 1,
  ])
}

function multiply(a, b) {
  const o = new Float32Array(16)
  for (let c = 0; c < 4; c++) {
    for (let r = 0; r < 4; r++) {
      let s = 0
      for (let k = 0; k < 4; k++) s += a[k * 4 + r] * b[c * 4 + k]
      o[c * 4 + r] = s
    }
  }
  return o
}

export class GalaxyCamera {
  constructor() {
    this.yaw = 0.6
    this.pitch = Math.PI / 4
    this.dist = 8.8
    this.targetDist = 8.8
    this.target = [0, 0, 0]
    this.targetGoal = null
    this.lockedTarget = null // Mục tiêu sao đang bị khóa (Universe Sandbox)
    // Vận tốc quán tính
    this.vYaw = 0
    this.vPitch = 0
    this.vDist = 0
    this.vPan = [0, 0, 0]
    this.vp = new Float32Array(16)
    this.width = 1
    this.height = 1
    this.goal = null
  }

  setViewport(w, h) {
    this.width = Math.max(1, w)
    this.height = Math.max(1, h)
  }

  /** Khoảng cách mặc định: bao quát toàn bộ đĩa thiên hà (~80% khung nhìn). */
  baseDist() {
    const aspect = this.width / this.height
    return aspect < 1 ? (8.8 / Math.max(0.55, aspect)) * 0.88 : 8.8
  }

  /** Khóa mục tiêu vào một ngôi sao (Universe Sandbox focus) */
  focusOn(pos, dist) {
    this.lockedTarget = [...pos]
    this.targetGoal = null
    const targetDist = dist !== undefined ? dist : this.dist
    this.flyTo(pos, targetDist)
  }

  /** Mở khóa mục tiêu để tự do pan */
  unlock() {
    this.lockedTarget = null
  }

  orbit(dx, dy) {
    this.goal = null
    this.yaw -= dx * 0.005
    this.pitch = clamp(this.pitch + dy * 0.005, -MAX_PITCH, MAX_PITCH)
    this.vYaw = -dx * 0.005
    this.vPitch = dy * 0.005
  }

  /** Pan theo mặt phẳng màn hình: ngắt khóa mục tiêu (Universe Sandbox detach). */
  pan(dx, dy) {
    this.goal = null
    this.targetGoal = null
    this.unlock()
    const scale = (this.dist * Math.tan(FOV / 2) * 2) / this.height
    const rx = Math.cos(this.yaw)
    const rz = -Math.sin(this.yaw)
    const sp = Math.sin(this.pitch)
    const cp = Math.cos(this.pitch)
    const ux = -sp * Math.sin(this.yaw)
    const uz = -sp * Math.cos(this.yaw)
    const mx = -dx * scale * rx + dy * scale * ux
    const my = dy * scale * cp
    const mz = -dx * scale * rz + dy * scale * uz
    this.target[0] += mx
    this.target[1] += my
    this.target[2] += mz
    this.vPan = [mx, my, mz]
    this.clampTarget()
  }

  /** Bắn tia từ con trỏ màn hình xuống mặt phẳng đĩa Y = 0 (cho Zoom-to-cursor). */
  raycastPlane(normX, normY) {
    const [tx, ty, tz] = this.target
    const ex = tx + this.dist * Math.cos(this.pitch) * Math.sin(this.yaw)
    const ey = ty + this.dist * Math.sin(this.pitch)
    const ez = tz + this.dist * Math.cos(this.pitch) * Math.cos(this.yaw)

    let fx = tx - ex, fy = ty - ey, fz = tz - ez
    const fl = Math.hypot(fx, fy, fz) || 1
    fx /= fl; fy /= fl; fz /= fl

    const rx = Math.cos(this.yaw), rz = -Math.sin(this.yaw)
    const ux = -Math.sin(this.pitch) * Math.sin(this.yaw)
    const uy = Math.cos(this.pitch)
    const uz = -Math.sin(this.pitch) * Math.cos(this.yaw)

    const aspect = this.width / this.height
    const halfH = Math.tan(FOV / 2)
    const halfW = halfH * aspect

    let dx = fx + normX * halfW * rx + normY * halfH * ux
    let dy = fy + normY * halfH * uy
    let dz = fz + normX * halfW * rz + normY * halfH * uz
    const dl = Math.hypot(dx, dy, dz) || 1
    dx /= dl; dy /= dl; dz /= dl

    if (Math.abs(dy) < 1e-4) return null
    const t = (0 - ey) / dy
    if (t <= 0) return null
    return [ex + dx * t, 0, ez + dz * t]
  }

  /**
   * Logarithmic Zoom mượt mà (Exponential Lerp + Asymmetric Zoom-to-Cursor không giật):
   * @param {number} factor tỉ lệ thu phóng
   * @param {number} [cursorNormX] tọa độ chuẩn hóa màn hình [-1, 1]
   * @param {number} [cursorNormY] tọa độ chuẩn hóa màn hình [-1, 1]
   */
  zoom(factor, cursorNormX, cursorNormY) {
    this.goal = null
    this.vDist = 0
    this.targetDist = clamp(this.targetDist * factor, MIN_DIST, MAX_DIST)

    // Smooth zoom-to-cursor with Horizon Guard & Zoom-in/Zoom-out Asymmetry
    if (!this.lockedTarget) {
      if (factor < 1.0 && cursorNormX !== undefined && cursorNormY !== undefined) {
        // ZOOM-IN: Glide smoothly toward cursor intersection on galactic disk
        const hit = this.raycastPlane(cursorNormX, cursorNormY)
        if (hit) {
          const hitRadius = Math.hypot(hit[0], hit[2])
          // Horizon & disk boundary guard: only nudge if hit is within galactic domain (R <= 6.5)
          if (hitRadius <= 6.5) {
            const ratio = Math.min(0.22, (1.0 - factor) * 0.45)
            const curTarget = this.targetGoal || this.target
            this.targetGoal = [
              curTarget[0] + (hit[0] - curTarget[0]) * ratio,
              curTarget[1],
              curTarget[2] + (hit[2] - curTarget[2]) * ratio,
            ]
          }
        }
      } else if (factor > 1.0) {
        // ZOOM-OUT: Asymmetric neutral behavior. When pulling back high above disk,
        // gently relax target back toward galactic center [0, 0, 0] instead of drifting.
        if (this.targetDist > 8.5) {
          const relaxRate = Math.min(0.12, (factor - 1.0) * 0.25)
          const curTarget = this.targetGoal || this.target
          this.targetGoal = [
            curTarget[0] * (1.0 - relaxRate),
            curTarget[1] * (1.0 - relaxRate),
            curTarget[2] * (1.0 - relaxRate),
          ]
        }
      }
    }
  }

  /**
   * Tính phần trăm zoom từ khoảng cách (0% = xa nhất MAX_DIST, 100% = gần nhất MIN_DIST).
   */
  getZoomPercent(dist = this.targetDist) {
    const clamped = clamp(dist, MIN_DIST, MAX_DIST)
    const ratio = Math.log(clamped / MAX_DIST) / Math.log(MIN_DIST / MAX_DIST)
    return clamp(ratio * 100, 0, 100)
  }

  /**
   * Tính khoảng cách camera từ phần trăm zoom [0, 100].
   */
  distFromZoomPercent(percent) {
    const p = clamp(percent, 0, 100) / 100
    return MAX_DIST * Math.pow(MIN_DIST / MAX_DIST, p)
  }

  /**
   * Thu phóng từng bước có mốc phần trăm (bước nhảy 5% = 20 bước từ 0 đến 100).
   * Lướt êm ái bằng goal animation, không bị trôi quán tính vô tận.
   * @param {number} [step=5] độ rộng mỗi nấc (ví dụ 5% hoặc 10%)
   */
  zoomInStep(step = 5) {
    this.stopInertia()
    const currentDist = this.goal ? this.goal.dist : this.targetDist
    const currentLevel = this.getZoomPercent(currentDist)
    const nextLevel = Math.min(100, Math.floor((currentLevel + 0.05) / step) * step + step)
    const targetDist = this.distFromZoomPercent(nextLevel)
    this.targetDist = targetDist
    this.goal = {
      target: [...this.target],
      dist: targetDist,
      pitch: this.pitch,
    }
  }

  zoomOutStep(step = 5) {
    this.stopInertia()
    const currentDist = this.goal ? this.goal.dist : this.targetDist
    const currentLevel = this.getZoomPercent(currentDist)
    const nextLevel = Math.max(0, Math.ceil((currentLevel - 0.05) / step) * step - step)
    const targetDist = this.distFromZoomPercent(nextLevel)
    this.targetDist = targetDist
    this.goal = {
      target: [...this.target],
      dist: targetDist,
      pitch: this.pitch,
    }
  }

  release() {}

  stopInertia() {
    this.vYaw = this.vPitch = this.vDist = 0
    this.vPan = [0, 0, 0]
    this.targetGoal = null
    this.targetDist = this.dist
  }

  flyTo(target, dist) {
    const targetDist = dist !== undefined ? dist : this.targetDist
    this.targetDist = targetDist
    this.targetGoal = null
    this.goal = { target: [...target], dist: targetDist }
  }

  reset() {
    this.unlock()
    this.stopInertia()
    const bDist = this.baseDist()
    this.targetDist = bDist
    this.goal = { target: [0, 0, 0], dist: bDist, pitch: Math.PI / 4 }
  }

  /** Face-on perspective: true top-down onto the galactic plane (89.9°, avoids lookAt gimbal singularity) */
  setFaceOn() {
    this.unlock()
    this.stopInertia()
    const bDist = this.baseDist()
    this.targetDist = bDist
    this.goal = { target: [0, 0, 0], dist: bDist, pitch: 1.569 }
  }

  /** Edge-on perspective: true 0° side profile from the current viewing angle */
  setEdgeOn() {
    this.unlock()
    this.stopInertia()
    const bDist = this.baseDist() * 1.05
    this.targetDist = bDist
    this.goal = { target: [0, 0, 0], dist: bDist, pitch: 0 }
  }

  clampTarget() {
    const r = Math.hypot(this.target[0], this.target[2])
    if (r > 12.0) {
      this.target[0] *= 12.0 / r
      this.target[2] *= 12.0 / r
    }
    this.target[1] = clamp(this.target[1], -6.0, 6.0)
  }

  /**
   * @param {number} dt giây
   * @param {boolean} dragging đang kéo -> không áp quán tính
   * @param {number} autoRotate rad/giây khi rảnh
   */
  update(dt, dragging, autoRotate = 0) {
    if (this.goal) {
      const k = Math.min(1, dt * 4.8)
      this.target = this.target.map((v, i) => v + (this.goal.target[i] - v) * k)
      this.dist += (this.goal.dist - this.dist) * k
      this.targetDist = this.dist
      if (this.goal.pitch !== undefined) this.pitch += (this.goal.pitch - this.pitch) * k
      let yawSettled = true
      if (this.goal.yaw !== undefined) {
        const TWO_PI = Math.PI * 2
        let dYaw = (this.goal.yaw - this.yaw) % TWO_PI
        if (dYaw > Math.PI) dYaw -= TWO_PI
        if (dYaw < -Math.PI) dYaw += TWO_PI
        this.yaw += dYaw * k
        yawSettled = Math.abs(dYaw) < 1e-3
      }
      const pitchSettled =
        this.goal.pitch === undefined || Math.abs(this.goal.pitch - this.pitch) < 1e-3
      if (
        Math.abs(this.goal.dist - this.dist) < 1e-4 &&
        Math.hypot(this.target[0] - this.goal.target[0], this.target[2] - this.goal.target[2]) < 1e-4 &&
        pitchSettled &&
        yawSettled
      ) {
        this.target = [...this.goal.target]
        this.dist = this.goal.dist
        this.targetDist = this.goal.dist
        if (this.goal.pitch !== undefined) this.pitch = this.goal.pitch
        this.goal = null
      }
    } else {
      // 1. Mượt mà thu phóng (exponential smoothing lerp)
      if (Math.abs(this.targetDist - this.dist) > 1e-4) {
        const zoomLerp = 1.0 - Math.exp(-11.0 * dt)
        this.dist += (this.targetDist - this.dist) * zoomLerp
      } else {
        this.dist = this.targetDist
      }

      // 2. Mượt mà trượt tâm khi zoom-to-cursor
      if (this.targetGoal && !this.lockedTarget) {
        const targetLerp = 1.0 - Math.exp(-9.0 * dt)
        this.target[0] += (this.targetGoal[0] - this.target[0]) * targetLerp
        this.target[2] += (this.targetGoal[2] - this.target[2]) * targetLerp
        this.clampTarget()
        if (Math.hypot(this.targetGoal[0] - this.target[0], this.targetGoal[2] - this.target[2]) < 1e-4) {
          this.targetGoal = null
        }
      }

      // 3. Khóa mục tiêu hoặc quán tính tự do
      if (this.lockedTarget) {
        // Giữ tâm cố định chính xác vào ngôi sao mục tiêu
        this.target[0] = this.lockedTarget[0]
        this.target[1] = this.lockedTarget[1]
        this.target[2] = this.lockedTarget[2]

        if (!dragging) {
          const damp = Math.pow(0.92, dt * 60)
          const f = dt * 60
          this.yaw += this.vYaw * f
          this.pitch = clamp(this.pitch + this.vPitch * f, -MAX_PITCH, MAX_PITCH)
          this.vYaw *= damp
          this.vPitch *= damp
        }
      } else if (!dragging) {
        const damp = Math.pow(0.92, dt * 60)
        const f = dt * 60
        this.yaw += this.vYaw * f
        this.pitch = clamp(this.pitch + this.vPitch * f, -MAX_PITCH, MAX_PITCH)
        this.target[0] += this.vPan[0] * f
        this.target[1] += this.vPan[1] * f
        this.target[2] += this.vPan[2] * f
        this.clampTarget()
        this.vYaw *= damp
        this.vPitch *= damp
        this.vPan = this.vPan.map((v) => v * damp)
      }
      this.yaw += autoRotate * dt
    }
    this.updateMatrix()
  }

  updateMatrix() {
    const [tx, ty, tz] = this.target
    const ex = tx + this.dist * Math.cos(this.pitch) * Math.sin(this.yaw)
    const ey = ty + this.dist * Math.sin(this.pitch)
    const ez = tz + this.dist * Math.cos(this.pitch) * Math.cos(this.yaw)
    this.vp = multiply(perspective(FOV, this.width / this.height, NEAR, FAR), lookAt(ex, ey, ez, tx, ty, tz))
  }

  /** Tọa độ thế giới -> CSS px. null nếu nằm sau camera. */
  worldToScreen(x, y, z) {
    const m = this.vp
    const cw = m[3] * x + m[7] * y + m[11] * z + m[15]
    if (cw <= 0.005) return null
    const cx = (m[0] * x + m[4] * y + m[8] * z + m[12]) / cw
    const cy = (m[1] * x + m[5] * y + m[9] * z + m[13]) / cw
    return { x: (cx * 0.5 + 0.5) * this.width, y: (1 - (cy * 0.5 + 0.5)) * this.height, depth: cw }
  }
}

function clamp(v, a, b) {
  return Math.min(b, Math.max(a, v))
}

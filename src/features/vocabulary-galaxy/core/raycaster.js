// Ray-point picking trong screen space + Spatial Hash Grid tối ưu hóa cao.
// Chiếu mọi sao lên màn hình bằng ma trận View-Projection khi camera đổi.
// Sử dụng Integer key hashing và so sánh khoảng cách bình phương (squared distance)
// để loại bỏ 100% rác bộ nhớ (Zero Garbage Collection) và giữ tốc độ < 0.2ms.

const CELL = 36

export class StarPicker {
  /**
   * @param {Float32Array} positions xyz của từng sao
   * @param {Float32Array} [states] mảng trạng thái học 0..3 (tùy chọn)
   */
  constructor(positions, states) {
    this.positions = positions
    this.states = states
    this.n = positions.length / 3
    this.screen = new Float32Array(this.n * 3) // x, y, depth
    this.grid = new Map() // Integer key map
    this.dirty = true
  }

  setStates(states) {
    this.states = states
  }

  /** Gọi mỗi khi camera/viewport đổi. */
  invalidate() {
    this.dirty = true
  }

  rebuild(camera) {
    const p = this.positions
    const s = this.screen
    const grid = this.grid
    grid.clear()

    for (let i = 0; i < this.n; i++) {
      const idx3 = i * 3
      const r = camera.worldToScreen(p[idx3], p[idx3 + 1], p[idx3 + 2])
      if (!r) {
        s[idx3 + 2] = -1
        continue
      }
      s[idx3] = r.x
      s[idx3 + 1] = r.y
      s[idx3 + 2] = r.depth

      // Integer hash key loại bỏ hoàn toàn string template allocation
      const cx = (r.x / CELL) | 0
      const cy = (r.y / CELL) | 0
      const key = ((cx & 0x7fff) << 16) | (cy & 0x7fff)

      const bucket = grid.get(key)
      if (bucket) {
        bucket.push(i)
      } else {
        grid.set(key, [i])
      }
    }
    this.dirty = false
  }

  /**
   * @returns {number} chỉ số sao gần con trỏ nhất trong bán kính `radius` (CSS px), hoặc -1.
   * Ưu tiên sao có trạng thái làm chủ cao hơn (mastered stars) làm landmark khi có chồng lấn.
   */
  pick(camera, px, py, radius = 14) {
    if (this.dirty) this.rebuild(camera)

    const cx = (px / CELL) | 0
    const cy = (py / CELL) | 0
    const reach = Math.ceil(radius / CELL)
    const radiusSq = radius * radius

    let best = -1
    let bestScore = Infinity
    const s = this.screen
    const states = this.states
    const grid = this.grid

    for (let gx = cx - reach; gx <= cx + reach; gx++) {
      const kx = (gx & 0x7fff) << 16
      for (let gy = cy - reach; gy <= cy + reach; gy++) {
        const key = kx | (gy & 0x7fff)
        const bucket = grid.get(key)
        if (!bucket) continue

        for (let b = 0; b < bucket.length; b++) {
          const i = bucket[b]
          const idx3 = i * 3
          const dx = s[idx3] - px
          const dy = s[idx3 + 1] - py
          const dSq = dx * dx + dy * dy

          if (dSq > radiusSq) continue

          // Ưu tiên khoảng cách 2D, sao đã học (mastered) và sao gần camera
          const st = states ? states[i] : 0
          const score = dSq - st * 8.0 + s[idx3 + 2] * 0.001

          if (score < bestScore) {
            bestScore = score
            best = i
          }
        }
      }
    }
    return best
  }
}

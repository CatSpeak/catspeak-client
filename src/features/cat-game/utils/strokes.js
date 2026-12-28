/** Lưới của bộ nét chữ Hán: outlines lưu trục y hướng lên, tính từ đường chân 900 (prototype: matrix(1 0 0 -1 0 900)). */
const Y_UP_GRID = 1024
const Y_UP_BASELINE = 900
const SAMPLES = 16

/**
 * Outline theo toạ độ màn hình. Medians vốn đã đúng chiều; outlines của lưới 1024 thì ngược trục y. Outline chỉ dùng
 * lệnh tuyệt đối M, L, Q, C, Z nên cứ số thứ hai là y.
 */
export const toScreenOutline = (d, gridSize) => {
  if (gridSize !== Y_UP_GRID) return d
  let isY = false
  return d.replace(/-?\d+(?:\.\d+)?/g, (n) => {
    const out = isY ? String(Y_UP_BASELINE - Number(n)) : n
    isY = !isY
    return out
  })
}

/** Outline khép kín (chữ Hán) thì tô; outline mở (kana) là đường giữa nét, vẽ bằng stroke. */
export const isClosedOutline = (d) => /z\s*$/i.test(d)

const distance = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1])

export const polylineLength = (points) => points.slice(1).reduce((sum, p, i) => sum + distance(p, points[i]), 0)

/** Rải đều điểm dọc theo nét, để so được nét vẽ nhanh hay chậm. */
const resample = (points) => {
  const total = polylineLength(points)
  if (points.length < 2 || total === 0) return Array(SAMPLES).fill(points[0] || [0, 0])
  const travelled = [0]
  for (let i = 1; i < points.length; i++) travelled.push(travelled[i - 1] + distance(points[i], points[i - 1]))
  let j = 0
  return Array.from({ length: SAMPLES }, (_, i) => {
    const target = (total * i) / (SAMPLES - 1)
    while (j < travelled.length - 2 && travelled[j + 1] < target) j++
    const f = Math.min(1, (target - travelled[j]) / (travelled[j + 1] - travelled[j] || 1))
    return [points[j][0] + (points[j + 1][0] - points[j][0]) * f, points[j][1] + (points[j + 1][1] - points[j][1]) * f]
  })
}

const averageDistance = (a, b) => a.reduce((sum, p, i) => sum + distance(p, b[i]), 0) / a.length

/**
 * Chấm một nét vừa vẽ với đường giữa của nét cần viết (như prototype và app mobile): vị trí, chiều và độ dài.
 * Trả về ok | ignored (chạm nhầm, không tính lỗi) | reversed | short | long | position.
 */
export const judgeStroke = (drawn, median, gridSize, step) => {
  const expectedLength = polylineLength(median)
  const drawnLength = polylineLength(drawn)
  if (drawnLength < gridSize * 0.03 && expectedLength > gridSize * 0.08) return "ignored"

  const a = resample(drawn)
  const b = resample(median)
  const forward = averageDistance(a, b) / gridSize
  const backward = averageDistance(a, [...b].reverse()) / gridSize
  const tolerance = (step === "trace" ? 0.14 : 0.17) + (expectedLength < gridSize * 0.25 ? 0.04 : 0)
  const ratio = drawnLength / Math.max(expectedLength, 1)

  if (forward < tolerance && ratio > 0.4 && ratio < 2.2) return "ok"
  if (backward < tolerance && backward < forward) return "reversed"
  if (ratio <= 0.4) return "short"
  if (ratio >= 2.2) return "long"
  return "position"
}

/** Chữ của một mục trong bộ chữ server theo dạng đang luyện: phồn thể lấy `traditionalChar` nếu server có. */
export const charOf = (item, variant) => (variant === "traditional" && item.traditionalChar) || item.character

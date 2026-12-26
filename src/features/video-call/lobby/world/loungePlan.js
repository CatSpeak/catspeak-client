import { Path } from "three"

export const halfOpening = 2.72
export const radius = 4.55
export const depth = Math.sqrt(radius ** 2 - halfOpening ** 2)
export const sweep = Math.acos(-depth / radius)

// Every room shares the same circular pod profile, cut along the hub opening
// chord from the left jamb to the right, looking into the room.
function profile() {
  const p = new Path()
  p.moveTo(-halfOpening, 0)
  p.absarc(0, -depth, radius, -Math.PI / 2 - sweep, -Math.PI / 2 + sweep)
  return p.getPoints(24)
}

function doorway(key, yaw, distance) {
  const sin = Math.sin(yaw)
  const cos = Math.cos(yaw)
  const at = (u, v, w = 0, d = 0, rotation = 0) =>
    [u * cos + (v - distance) * sin, (v - distance) * cos - u * sin, w, d, yaw + rotation]
  const outline = profile()
  const edges = outline.slice(1).map((end, i) => {
    const start = outline[i]
    const normal = end.clone().sub(start).normalize()
    return (u, v) => (v - start.y) * normal.x - (u - start.x) * normal.y >= .27
  })
  const width = key === "learningResources" ? 2.29 : key === "exploreCourses" ? 2.12 : 1.98
  const halfDepth = key === "exploreCourses" ? .56 : .32
  function contains(u, v) {
    if (v > -halfDepth - .26 && Math.abs(u) > width - .26) return false
    if (key === "learningResources") {
      const angle = Math.atan2(u, -v - depth)
      if (Math.abs(angle) < .99 && Math.hypot(u, v + depth) > 2.94) return false
    }
    return edges.every(edge => edge(u, v))
  }
  const center = -depth
  const [x, z] = at(0, center)
  return { key, yaw, sin, cos, at, outline, width, halfDepth, contains, center, lamp: [x, 4.5, z] }
}

export function createPlan(keys) {
  const step = 2 * Math.PI / Math.max(1, keys.length)
  const distance = Math.max(8, 7.05 / Math.tan(Math.min(step / 2, Math.PI / 2)))
  const hubRadius = Math.hypot(distance, halfOpening)
  const rooms = keys.map((key, i) => doorway(key, (.5 - i) * step, distance))
  const clearRadius = distance - Math.max(0, ...rooms.map(room => room.halfDepth)) - .26
  const tableRadius = 1.6
  const seatRadius = tableRadius + .59
  const table = [0, 0, tableRadius, tableRadius, 0, "circle"]
  const stools = Array.from({ length: 8 }, (_, i) => {
    const yaw = (i + .5) * Math.PI / 4
    return [seatRadius * Math.sin(yaw), seatRadius * Math.cos(yaw), .33, .33, yaw, "circle"]
  })
  const obstacles = [table, ...stools]
  const limit = hubRadius + 11
  function inside(x, z) {
    const r = Math.hypot(x, z)
    if (r < clearRadius) return true
    for (const room of rooms) {
      const v = distance + x * room.sin + z * room.cos
      if (v >= room.halfDepth + .26) continue
      const u = x * room.cos - z * room.sin
      if (v <= 0 && Math.abs(u) < halfOpening - v * 1.4) return room.contains(u, v)
      if (Math.abs(u) < halfOpening + .26 && Math.abs(u) > room.width - .26) return false
    }
    return r < hubRadius - .28
  }
  return {
    spawn: [0, 4.65], pitch: -.055, yaw: 0, bounds: [-limit, limit, -limit, limit],
    lamp: [0, 4.6, 0], inside, obstacles, stools, table, rooms, distance, hubRadius, step,
  }
}

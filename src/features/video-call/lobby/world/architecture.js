import { BufferGeometry, Color, DoubleSide, Float32BufferAttribute, MeshBasicMaterial } from "three"
import { floorUV } from "./lighting"
import { halfOpening } from "./loungePlan"

// One vertex-painted mesh per shell. The profile can include both horizontal
// and vertical sections, so coves and door reveals need no extra draw calls.
export function surface() {
  const positions = []
  const colors = []
  const indices = []
  function strip(points, section, closed = false) {
    const first = positions.length / 3
    points.forEach((point, i) => {
      const column = section(point, i)
      const n = column.length
      column.forEach(([x, y, z, paint], j) => {
        const k = positions.length / 3
        positions.push(x, y, z)
        const color = paint.isColor ? paint : new Color(paint)
        colors.push(color.r, color.g, color.b)
        if (!j || (!i && !closed)) return
        const previous = i ? k - n : first + (points.length - 1) * n + j
        indices.push(previous - 1, previous, k, previous - 1, k, k - 1)
      })
    })
  }
  let floorStart, floorEnd
  function floor(points, section) {
    floorStart = positions.length / 3
    strip(points, section, true)
    floorEnd = positions.length / 3
  }
  function install(b, room, materialProps, mapUV = floorUV) {
    const geometry = new BufferGeometry()
    geometry.setAttribute("position", new Float32BufferAttribute(positions, 3))
    geometry.setAttribute("color", new Float32BufferAttribute(colors, 3))
    geometry.setIndex(indices)
    if (room) {
      const [x, z] = room.at(0, 0)
      geometry.rotateY(room.yaw).translate(x, 0, z)
    }
    const map = floorStart === undefined ? null : b.shadows
    if (map) mapUV(geometry, floorStart, floorEnd)
    return b.scenery(geometry, new MeshBasicMaterial({
      map, side: DoubleSide, vertexColors: true, ...materialProps,
    }), !materialProps?.transparent)
  }
  return { strip, floor, install }
}

const palettes = {
  // Door, walls, floor
  learningResources: ["#ef775e"],
  exploreCourses: ["#ffad19", "#5a4a82", "#7d5b49"],
  aiTutor: ["#8962ce", "#4b3b6b", "#574180"],
  catSpeak: ["#339bc4", "#2f5675", "#32526b"],
  workspace: ["#21a397", "#2a545d", "#345966"],
  community: ["#e25d80", "#6f3e5f", "#6b435a"],
}

export function entrance(mesh, room) {
  const { width: w, halfDepth, key } = room
  const paint = new Color(palettes[key][0])
  const shade = k => paint.clone().multiplyScalar(k * .78)
  const gold = key === "exploreCourses"
  const round = key === "learningResources" ? w : gold ? .78 : 1.22
  const spring = round === w ? 2.08 : 2.45
  const height = round === w ? 3.7 : 3.35
  const arch = [[-halfOpening, 0], [-w, 0]]
  for (const side of [-1, 1]) {
    for (let i = 0; i <= 12; i++) {
      const a = Math.PI / 2 * (side < 0 ? i : 12 - i) / 12
      arch.push([side * (w - round + round * Math.cos(a)), spring + (height - spring) * Math.sin(a)])
    }
  }
  arch.push([w, 0], [halfOpening, 0])
  const vertex = (u, y, v, color) => {
    const [x, z] = room.at(u, v)
    return [x, y, z, color]
  }
  // Seat the arch header flush under the dome ring beam (headerY - .05).
  const top = 4.37
  // Smooth height-based gradient avoids any vertical seam between pillars and arch header.
  const faceShade = y => shade(.76 + .16 * (y / top))
  const backShade = y => shade(.52 + .18 * (y / top))
  // Face, rounded lip, shaded soffit, dark hull collar, inner wall.
  const hull = new Color("#2b2540")
  mesh.strip(arch, ([u, y]) => [
    vertex(u, top, halfDepth, faceShade(top)),
    vertex(u, y, halfDepth, faceShade(y)),
    vertex(u, y, halfDepth - .06, shade(.55)),
    vertex(u, y, -halfDepth + .1, y ? hull : shade(.32)),
    vertex(u, y, -halfDepth, backShade(y)),
    vertex(u, top, -halfDepth, backShade(top)),
  ])
  for (const x of [-halfOpening, halfOpening]) {
    mesh.strip([halfDepth, -halfDepth], v => [vertex(x, 0, v, shade(.48)), vertex(x, top, v, shade(.68))])
  }
}

// Bake contact shadows from the same rotated rectangles that stop movement.
export function floorColor(footprints, base) {
  const shadows = footprints.map(([x, z, w, d, yaw = 0, shape]) => {
    const c = Math.cos(yaw)
    const s = Math.sin(yaw)
    return (px, pz) => {
      const u = Math.abs((px - x) * c - (pz - z) * s)
      const v = Math.abs((px - x) * s + (pz - z) * c)
      const distance = shape === "circle" ? Math.max(0, Math.hypot(u, v) - w) : Math.hypot(Math.max(0, u - w), Math.max(0, v - d))
      return 1 - .32 * Math.exp(-distance * 4.5)
    }
  })
  return (x, z) => {
    const color = new Color(base)
    for (const shadow of shadows) color.multiplyScalar(shadow(x, z))
    return color
  }
}

export function roomShell(b, room, furniture, glass) {
  const mesh = surface()
  const { outline, key } = room
  const palette = palettes[key]
  const wall = new Color(palette[1])
  const floor = floorColor(furniture, palette[2])
  const accent = lampColor
  const { center } = room
  const paint = k => wall.clone().multiplyScalar(k)
  mesh.strip(outline, ({ x, y: z }) => [
    [x, 0, z, paint(.32)], [x, .16, z, paint(.55)],
    [x, .16, z, paint(.72)], [x, 3.99, z, paint(1.17)],
    [x, 4.12, z, paint(.72)], [x, 4.12, z, accent], [x, 4.19, z, accent],
    [x, 4.19, z, paint(.7)], [x, 4.6, z, paint(.43)],
  ])
  const ring = subdivide(outline)
  mesh.floor(ring, ({ x, y: z }) => Array.from({ length: 8 }, (_, i) => {
    const u = x * i / 7
    const v = center + (z - center) * i / 7
    const edge = 1 - .28 * (i / 7) ** 12
    const threshold = .6 + .4 * Math.min(1, Math.abs(v) / 1.35)
    return [u, 0, v, floor(u, v).multiplyScalar(edge * threshold)]
  }))
  ceiling(mesh, room, wall, ring, glass)
  mesh.install(b, room)
}

const lampColor = "#ffcb90"

// The extra samples keep the light circular even along a long straight wall.
function subdivide(outline) {
  return outline.flatMap((p, i) => {
    const next = outline[(i + 1) % outline.length]
    const count = Math.max(1, Math.ceil(p.distanceTo(next) / 1))
    return Array.from({ length: count }, (_, j) => p.clone().lerp(next, j / count))
  })
}

export function ceiling(mesh, room, wall, ring = subdivide(room.outline), glass) {
  const { center } = room
  const paint = k => wall.clone().multiplyScalar(k)
  const hullDark = "#2a2540"
  const hullLit = "#544b78"
  // Open circular skylight bezel in the room ceiling, matching the main hub dome.
  mesh.strip(ring, ({ x, y: z }) => {
    const r = Math.hypot(x, z - center)
    const point = (size, y, color) => [x * size / r, y, center + (z - center) * size / r, color]
    return [[x, 4.6, z, paint(.74)], point(1.74, 4.6, hullLit),
      point(1.74, 4.49, hullDark), point(1.58, 4.49, hullDark),
      point(1.58, 4.5, lampColor)]
  }, true)

  // Slender mini-dome ribs arching over the skylight opening.
  const ribRadius = 1.58
  const ribRise = .62
  for (let i = 0; i < 6; i++) {
    const angle = i * Math.PI / 3
    const sin = Math.sin(angle)
    const cos = Math.cos(angle)
    const tx = cos
    const tz = -sin
    const hw = .042
    mesh.strip([0, .5, 1], t => {
      const a = t * Math.PI / 2
      const r = ribRadius * Math.cos(a)
      const y = 4.5 + ribRise * Math.sin(a)
      const cx = r * sin
      const cz = center + r * cos
      return [
        [cx - tx * hw, y + .04, cz - tz * hw, hullDark],
        [cx, y - .03, cz, hullLit],
        [cx + tx * hw, y + .04, cz + tz * hw, hullDark],
      ]
    })
  }

  // Transform skylight glass into world coordinates so all rooms share one glass draw call.
  if (glass) {
    const low = new Color("#5b9fd9")
    const high = new Color("#a6e2ff")
    const circle = Array.from({ length: 16 }, (_, i) => i * Math.PI / 8)
    const worldPt = (u, y, v, c) => {
      const [x, z] = room.at(u, v)
      return [x, y, z, c]
    }
    glass.strip(circle, angle => {
      const sin = Math.sin(angle)
      const cos = Math.cos(angle)
      return [0, .5, 1].map(t => {
        const a = t * Math.PI / 2
        const r = ribRadius * Math.cos(a)
        const y = 4.52 + ribRise * Math.sin(a)
        return worldPt(r * sin, y, center + r * cos, low.clone().lerp(high, t))
      })
    }, true)
  }
}

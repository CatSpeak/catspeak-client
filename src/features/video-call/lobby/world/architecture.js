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
  function install(b, room) {
    const geometry = new BufferGeometry()
    geometry.setAttribute("position", new Float32BufferAttribute(positions, 3))
    geometry.setAttribute("color", new Float32BufferAttribute(colors, 3))
    geometry.setIndex(indices)
    if (room) {
      const [x, z] = room.at(0, 0)
      geometry.rotateY(room.yaw).translate(x, 0, z)
    }
    const map = floorStart === undefined ? null : b.shadows
    if (map) floorUV(geometry, floorStart, floorEnd)
    b.scenery(geometry, new MeshBasicMaterial({ map, side: DoubleSide, vertexColors: true }), true)
  }
  return { strip, floor, install }
}

const palettes = {
  // Door, walls, floor, night walls, night floor
  learningResources: ["#ef775e"],
  exploreCourses: ["#ffad19", "#ad9be3", "#ffdb91", "#55467d", "#886049"],
  aiTutor: ["#8962ce", "#b5a0dc", "#bfa9ec", "#493968", "#584184"],
  catSpeak: ["#339bc4", "#91cfe0", "#a1d6de", "#305675", "#31536c"],
  workspace: ["#21a397", "#80c8ae", "#a5daca", "#28535b", "#325967"],
  community: ["#e25d80", "#f6a4a6", "#ffc6b5", "#763f60", "#73455b"],
}

export function entrance(mesh, room, dark) {
  const { width: w, halfDepth, key } = room
  const paint = new Color(palettes[key][0])
  const shade = k => paint.clone().multiplyScalar(k * (dark ? .65 : 1))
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
  // Face, rounded lip, shaded soffit, warm reflected edge, inner wall.
  mesh.strip(arch, ([u, y]) => [
    vertex(u, 4.6, halfDepth, shade(.85)),
    vertex(u, y, halfDepth, shade(y ? 1 : .74)),
    vertex(u, y, halfDepth - .06, shade(.55)),
    vertex(u, y, -halfDepth + .1, shade(.32)),
    vertex(u, y, -halfDepth, shade(.73)),
    vertex(u, 4.6, -halfDepth, shade(.52)),
  ])
  for (const x of [-halfOpening, halfOpening]) {
    mesh.strip([halfDepth, -halfDepth], v => [vertex(x, 0, v, shade(.48)), vertex(x, 4.6, v, shade(.68))])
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

export function roomShell(b, room, dark, furniture) {
  const mesh = surface()
  const { outline, key } = room
  const palette = palettes[key]
  const wall = new Color(palette[dark ? 3 : 1])
  const floor = floorColor(furniture, palette[dark ? 4 : 2])
  const accent = lampColor(dark)
  const { center } = room
  const paint = k => wall.clone().multiplyScalar(k)
  mesh.strip(outline, ({ x, y: z }) => [
    [x, 0, z, paint(.32)], [x, .16, z, paint(.55)],
    [x, .16, z, paint(.72)], [x, 3.99, z, paint(1.17)],
    [x, 4.12, z, paint(.72)], [x, 4.12, z, accent], [x, 4.19, z, accent],
    [x, 4.19, z, paint(.7)], [x, 4.6, z, paint(.43)],
  ])
  const ring = subdivide(outline)
  mesh.floor(ring, ({ x, y: z }) => Array.from({ length: 10 }, (_, i) => {
    const u = x * i / 9
    const v = center + (z - center) * i / 9
    const edge = 1 - .28 * (i / 9) ** 12
    const threshold = .6 + .4 * Math.min(1, Math.abs(v) / 1.35)
    return [u, 0, v, floor(u, v).multiplyScalar(edge * threshold)]
  }))
  ceiling(mesh, room, dark, wall, ring)
  mesh.install(b, room)
}

const lampColor = dark => dark ? "#ffc184" : "#fff0c3"

// The extra samples keep the light circular even along a long straight wall.
function subdivide(outline) {
  return outline.flatMap((p, i) => {
    const next = outline[(i + 1) % outline.length]
    const count = Math.max(1, Math.ceil(p.distanceTo(next) / .86))
    return Array.from({ length: count }, (_, j) => p.clone().lerp(next, j / count))
  })
}

export function ceiling(mesh, { center, outline }, dark, wall, ring = subdivide(outline)) {
  const paint = k => wall.clone().multiplyScalar(k)
  const accent = lampColor(dark)
  mesh.strip(ring, ({ x, y: z }) => {
    const r = Math.hypot(x, z - center)
    const point = (size, y, color) => [x * size / r, y, center + (z - center) * size / r, color]
    return [[x, 4.6, z, paint(.74)], point(1.71, 4.6, dark ? "#95799b" : "#fff2da"),
      point(1.71, 4.49, paint(.62)), point(1.58, 4.49, paint(.62)),
      point(1.58, 4.5, accent), point(0, 4.5, dark ? "#ffe2b7" : "#ffffed")]
  }, true)
}

import {
  BoxGeometry, Color, CylinderGeometry, Float32BufferAttribute,
  MultiplyBlending, SphereGeometry, TorusGeometry,
} from "three"
import { surface } from "../lobby/architecture"
import { floorTeleporter } from "../lobby/interiors"

const DEFAULT_ENTRY_HALF = 1.8
const DEFAULT_ENTRY_FRAME_IN = .12
const DEFAULT_LINTEL = 4.55

function clamp01(value) {
  return Math.min(1, Math.max(0, value))
}

function normalizeOutward(dx, dz, x, z) {
  const len = Math.hypot(dx, dz) || 1
  let nx = dz / len
  let nz = -dx / len
  if (nx * x + nz * z < 0) {
    nx = -nx
    nz = -nz
  }
  return [nx, nz]
}

function attachEntry(config) {
  const entryHalf = config.entryHalf ?? DEFAULT_ENTRY_HALF
  const entryFrameIn = config.entryFrameIn ?? DEFAULT_ENTRY_FRAME_IN
  const entryX = config.entryX
  const entryCenterX = entryX - 2.5
  const entryRadius = Math.hypot(entryX - entryFrameIn - entryCenterX, entryHalf)
  const entryBack = entryCenterX - entryRadius
  const spawn = [entryCenterX - 1.55, 0]
  return {
    ...config,
    entryHalf,
    entryFrameIn,
    entryCenterX,
    entryRadius,
    entryBack,
    spawn,
    bounds: [entryBack, config.maxX, config.minZ, config.maxZ],
  }
}

// Compute exact wall samples starting at the north jamb (-doorGap) and walking
// clockwise (N -> E -> S) to the south jamb (+doorGap), plus a closed ring for floor/ceiling.
function buildSamples(rawRing, entryX, doorGap, isInsideWest) {
  const n = rawRing.length
  const withAngle = rawRing.map(([x, z], i) => {
    const prev = rawRing[(i - 1 + n) % n]
    const next = rawRing[(i + 1) % n]
    const [nx, nz] = normalizeOutward(next[0] - prev[0], next[1] - prev[1], x, z)
    return { x, z, nx, nz, tx: -nz, tz: nx }
  })
  // Perimeter skips only points on the west doorway face strictly inside |z| < doorGap.
  const open = withAngle.filter(p => !(isInsideWest(p.x, p.z) && Math.abs(p.z) < doorGap - .01))
  // Rotate so the sequence starts at the point immediately after the doorway gap
  // (heading toward north) and ends immediately before the doorway gap (coming from south).
  let startIdx = 0
  let bestDist = Infinity
  for (let i = 0; i < open.length; i++) {
    const p = open[i]
    if (isInsideWest(p.x, p.z) && p.z < 0) {
      const d = Math.abs(p.z + doorGap)
      if (d < bestDist) {
        bestDist = d
        startIdx = i
      }
    }
  }
  const rotated = [...open.slice(startIdx), ...open.slice(0, startIdx)]
  // Guarantee exact flush jamb endpoints on x = entryX at z = ±doorGap.
  const first = rotated[0]
  const last = rotated[rotated.length - 1]
  const perimeter = []
  if (Math.hypot(first.x - entryX, first.z + doorGap) > .04) {
    perimeter.push({ x: entryX, z: -doorGap, nx: -1, nz: 0, tx: 0, tz: -1 })
  }
  for (const p of rotated) perimeter.push(p)
  if (Math.hypot(last.x - entryX, last.z - doorGap) > .04) {
    perimeter.push({ x: entryX, z: doorGap, nx: -1, nz: 0, tx: 0, tz: -1 })
  }
  // Ensure clockwise walk (north/negative z first, south/positive z last).
  if (perimeter[0].z > perimeter[perimeter.length - 1].z) perimeter.reverse()
  return { ring: withAngle, perimeter }
}

// Parametric rounded-rectangle / long pill hall (used for Resources and Workspace).
export function stadiumShape({
  rx, rz, cornerX = 3.2, cornerZ = 2.6, wallHeight = 5.65, domePeak = 7.15,
  oculusRx, oculusRz, segments = 64, ribCount = 10, gridStepX = 2.2, gridStepZ = 2.2,
}) {
  const oRx = oculusRx ?? Math.max(2.6, rx - 4.4)
  const oRz = oculusRz ?? Math.max(1.8, rz - 2.4)
  const doorGap = DEFAULT_ENTRY_HALF + .22

  function point(a, scaleX = rx, scaleZ = rz) {
    const s = Math.sin(a)
    const c = Math.cos(a)
    const t = Math.atan2(Math.abs(s), Math.abs(c)) * 32 / Math.PI
    const bend = clamp01((t - 6) / 6) * Math.PI / 2
    const x = (rx - cornerX) * clamp01(t / 6) + cornerX * Math.sin(bend)
    const z = (rz - cornerZ) * clamp01((16 - t) / 4) + cornerZ * Math.cos(bend)
    return [Math.sign(s) * x * scaleX / rx, Math.sign(c) * z * scaleZ / rz]
  }

  // Generate ordered clockwise points starting near north-west.
  const rawRing = []
  for (let i = 0; i < segments; i++) {
    const a = -Math.PI / 2 + i * Math.PI * 2 / segments
    rawRing.push(point(a))
  }
  // Also insert exact doorway jamb points on the west flat wall so belt/walls end flush.
  const ringWithJambs = rawRing.filter(([x, z]) => !(x < -rx + .2 && Math.abs(z) < doorGap + .05))
  ringWithJambs.push([-rx, -doorGap], [-rx, doorGap])
  ringWithJambs.sort((p1, p2) => Math.atan2(p1[1], p1[0]) - Math.atan2(p2[1], p2[0]))

  const { ring, perimeter } = buildSamples(
    ringWithJambs, -rx, doorGap, (x, z) => x < -rx + .18 && Math.abs(z) <= doorGap + .06,
  )

  function oculusAt(x, z) {
    const a = Math.atan2(x, z)
    return point(a, oRx, oRz)
  }

  function vaultYAt(x, z) {
    const a = Math.atan2(x, z)
    const [wx, wz] = point(a)
    const [ox, oz] = point(a, oRx, oRz)
    const dist = Math.hypot(x, z)
    const rOuter = Math.hypot(wx, wz)
    const rInner = Math.hypot(ox, oz)
    if (dist <= rInner) {
      const r = dist / Math.max(.001, rInner)
      return domePeak + .46 * (1 - r * r)
    }
    const cosAng = clamp01((dist - rInner) / Math.max(.001, rOuter - rInner))
    return wallHeight + (domePeak - wallHeight) * Math.sin(Math.acos(cosAng))
  }

  function insideHall(x, z, margin = .34) {
    const dx = Math.max(0, Math.abs(x) - (rx - cornerX))
    const dz = Math.max(0, Math.abs(z) - (rz - cornerZ))
    return Math.hypot(dx / (cornerX - margin), dz / (cornerZ - margin)) < 1
  }

  const ribAngles = Array.from({ length: ribCount }, (_, i) => i * Math.PI * 2 / ribCount)
  const gridXs = []
  for (let x = -Math.floor((rx - 1) / gridStepX) * gridStepX; x <= rx - 1; x += gridStepX) {
    const t = clamp01((Math.abs(x) - (rx - cornerX)) / cornerX)
    const zMax = rz - cornerZ + cornerZ * Math.sqrt(Math.max(0, 1 - t * t)) - .05
    if (zMax > .5) gridXs.push([x, -zMax, zMax])
  }
  const gridZs = []
  for (let z = -Math.floor((rz - 1) / gridStepZ) * gridStepZ; z <= rz - 1; z += gridStepZ) {
    const t = clamp01((Math.abs(z) - (rz - cornerZ)) / cornerZ)
    const xMax = rx - cornerX + cornerX * Math.sqrt(Math.max(0, 1 - t * t)) - .05
    if (xMax > .5) gridZs.push([z, -xMax, xMax])
  }

  return attachEntry({
    kind: "stadium",
    rx, rz, cornerX, cornerZ, oculusRx: oRx, oculusRz: oRz,
    minX: -rx, maxX: rx, minZ: -rz, maxZ: rz,
    entryX: -rx,
    wallHeight, domePeak,
    ring, perimeter, ribAngles,
    point, oculusAt, vaultYAt, gridXs, gridZs,
    inside(x, z) {
      const margin = .34
      const wallStop = -rx - DEFAULT_ENTRY_FRAME_IN
      if (x <= wallStop && Math.hypot(x - (-rx - 2.5), z) < Math.hypot(2.5 - DEFAULT_ENTRY_FRAME_IN, DEFAULT_ENTRY_HALF) - margin) return true
      if (x > wallStop && x < -rx + 1 && Math.abs(z) < DEFAULT_ENTRY_HALF - margin) return true
      return insideHall(x, z, margin)
    },
    // Clip helper for floor shadow baking in Node/Canvas.
    outlinePolygon: ring.map(p => [p.x, p.z]),
  })
}

// Parametric circular observatory rotunda (used for AI Tutor).
export function rotundaShape({
  radius = 9.2, wallHeight = 5.65, domePeak = 7.75, oculusRadius = 4.5, segments = 48, ribCount = 8,
}) {
  const doorGap = DEFAULT_ENTRY_HALF + .22
  const entryX = -radius * Math.cos(Math.asin(Math.min(.9, doorGap / radius)))
  // Keep a small flat entry throat meeting the circular wall cleanly at entryX.
  const rawRing = []
  for (let i = 0; i < segments; i++) {
    const a = -Math.PI + i * Math.PI * 2 / segments
    const x = Math.cos(a) * radius
    const z = Math.sin(a) * radius
    if (x < entryX && Math.abs(z) < doorGap + .05) continue
    rawRing.push([x, z])
  }
  rawRing.push([entryX, -doorGap], [entryX, doorGap])
  rawRing.sort((p1, p2) => Math.atan2(p1[1], p1[0]) - Math.atan2(p2[1], p2[0]))

  const { ring, perimeter } = buildSamples(
    rawRing, entryX, doorGap, (x, z) => x <= entryX + .16 && Math.abs(z) <= doorGap + .06,
  )

  function oculusAt(x, z) {
    const len = Math.hypot(x, z) || 1
    return [x * oculusRadius / len, z * oculusRadius / len]
  }

  function vaultYAt(x, z) {
    const dist = Math.hypot(x, z)
    if (dist <= oculusRadius) {
      const r = dist / Math.max(.001, oculusRadius)
      return domePeak + .55 * (1 - r * r)
    }
    const cosAng = clamp01((dist - oculusRadius) / Math.max(.001, radius - oculusRadius))
    return wallHeight + (domePeak - wallHeight) * Math.sin(Math.acos(cosAng))
  }

  const ribAngles = Array.from({ length: ribCount }, (_, i) => (i + .5) * Math.PI * 2 / ribCount)

  return attachEntry({
    kind: "rotunda",
    radius,
    minX: -radius, maxX: radius, minZ: -radius, maxZ: radius,
    entryX,
    wallHeight, domePeak,
    ring, perimeter, ribAngles,
    oculusAt, vaultYAt, gridXs: [], gridZs: [],
    inside(x, z) {
      const margin = .34
      const wallStop = entryX - DEFAULT_ENTRY_FRAME_IN
      if (x <= wallStop && Math.hypot(x - (entryX - 2.5), z) < Math.hypot(2.5 - DEFAULT_ENTRY_FRAME_IN, DEFAULT_ENTRY_HALF) - margin) return true
      if (x > wallStop && x < 0 && Math.abs(z) < DEFAULT_ENTRY_HALF - margin) return true
      return Math.hypot(x, z) < radius - margin
    },
    outlinePolygon: ring.map(p => [p.x, p.z]),
  })
}

// Parametric rounded-square courtyard plaza (used for Community).
export function courtyardShape({ half = 8.8, corner = 3.2, wallHeight = 5.65, domePeak = 7.35, oculusHalf = 4.6 }) {
  return stadiumShape({
    rx: half, rz: half, cornerX: corner, cornerZ: corner,
    oculusRx: oculusHalf, oculusRz: oculusHalf,
    wallHeight, domePeak, segments: 56, ribCount: 8, gridStepX: 2.4, gridStepZ: 2.4,
  })
}

// Parametric flared trapezoid amphitheater with rounded corners (used for Explore Courses).
// West side (entry) is narrower (westRz); east stage side is broad (eastRz).
export function amphitheaterShape({
  rx = 11, westRz = 5.8, eastRz = 8.6, bevel = 2.0, wallHeight = 5.9, domePeak = 7.65,
}) {
  const doorGap = DEFAULT_ENTRY_HALF + .22
  const halfZAtX = x => {
    const t = clamp01((x + rx) / (2 * rx))
    return westRz + (eastRz - westRz) * t
  }
  const rawVerts = [
    [-rx, -westRz + bevel],
    [-rx + bevel, -westRz],
    [rx - bevel, -eastRz],
    [rx, -eastRz + bevel],
    [rx, eastRz - bevel],
    [rx - bevel, eastRz],
    [-rx + bevel, westRz],
    [-rx, westRz - bevel],
  ]
  // Subdivide polygon edges into clean rounded corner segments.
  const sampled = []
  for (let i = 0; i < rawVerts.length; i++) {
    const [x1, z1] = rawVerts[i]
    const [x2, z2] = rawVerts[(i + 1) % rawVerts.length]
    const dist = Math.hypot(x2 - x1, z2 - z1)
    const steps = Math.max(2, Math.round(dist / 1.4))
    for (let s = 0; s < steps; s++) {
      const t = s / steps
      const x = x1 + (x2 - x1) * t
      const z = z1 + (z2 - z1) * t
      if (x < -rx + .05 && Math.abs(z) < doorGap + .05) continue
      sampled.push([x, z])
    }
  }
  sampled.push([-rx, -doorGap], [-rx, doorGap])
  sampled.sort((p1, p2) => Math.atan2(p1[1], p1[0]) - Math.atan2(p2[1], p2[0]))

  const { ring, perimeter } = buildSamples(
    sampled, -rx, doorGap, (x, z) => x < -rx + .16 && Math.abs(z) <= doorGap + .06,
  )

  function oculusAt(x, z) {
    return [x * .56, z * .56]
  }

  function vaultYAt(x, z) {
    const a = Math.atan2(z, x)
    const cos = Math.cos(a)
    const sin = Math.sin(a)
    // Approximate distance to outer boundary along ray (cos, sin) by scanning ring.
    let best = rx
    for (const p of ring) {
      const dot = p.x * cos + p.z * sin
      if (dot <= 0) continue
      const cross = Math.abs(p.x * sin - p.z * cos)
      if (cross < 1.5 && dot < best + 3) best = Math.hypot(p.x, p.z)
    }
    const r = Math.hypot(x, z)
    const rInner = best * .56
    if (r <= rInner) return domePeak + .48 * (1 - (r / Math.max(.001, rInner)) ** 2)
    const cosAng = clamp01((r - rInner) / Math.max(.001, best - rInner))
    return wallHeight + (domePeak - wallHeight) * Math.sin(Math.acos(cosAng))
  }

  const ribAngles = [0, .52, 1.05, Math.PI / 2, 2.09, 2.62, Math.PI, -2.62, -2.09, -Math.PI / 2, -1.05, -.52]

  const gridXs = []
  for (let x = -8; x <= 8; x += 2.6) {
    const hz = halfZAtX(x) - .35
    gridXs.push([x, -hz, hz])
  }

  // Exact convex half-space inside test from the clockwise polygon ring.
  const edges = ring.map((p, i) => {
    const q = ring[(i + 1) % ring.length]
    const ex = q.x - p.x
    const ez = q.z - p.z
    const len = Math.hypot(ex, ez) || 1
    // Signed inward normal toward (0,0).
    let nx = -ez / len
    let nz = ex / len
    if (nx * -p.x + nz * -p.z < 0) {
      nx = -nx
      nz = -nz
    }
    return [p.x, p.z, nx, nz]
  })

  return attachEntry({
    kind: "amphitheater",
    rx, westRz, eastRz,
    minX: -rx, maxX: rx, minZ: -eastRz, maxZ: eastRz,
    entryX: -rx,
    wallHeight, domePeak,
    ring, perimeter, ribAngles,
    oculusAt, vaultYAt, gridXs, gridZs: [],
    inside(x, z) {
      const margin = .34
      const wallStop = -rx - DEFAULT_ENTRY_FRAME_IN
      if (x <= wallStop && Math.hypot(x - (-rx - 2.5), z) < Math.hypot(2.5 - DEFAULT_ENTRY_FRAME_IN, DEFAULT_ENTRY_HALF) - margin) return true
      if (x > wallStop && x < -rx + 1 && Math.abs(z) < DEFAULT_ENTRY_HALF - margin) return true
      return edges.every(([px, pz, nx, nz]) => (x - px) * nx + (z - pz) * nz >= margin)
    },
    outlinePolygon: ring.map(p => [p.x, p.z]),
  })
}

export function makeRoomFloorUV(shape, shadowBounds) {
  const { minX, maxX, minZ, maxZ } = shadowBounds
  const { entryX, entryRadius } = shape
  return (geometry, start = 0, end = geometry.attributes.position.count) => {
    const { position } = geometry.attributes
    const uv = new Float32BufferAttribute(new Float32Array(position.count * 2), 2)
    for (let i = start; i < end; i++) {
      uv.setXY(i,
        clamp01((position.getX(i) - minX) / (maxX - minX)),
        clamp01(1 - (position.getZ(i) - minZ) / (maxZ - minZ)),
      )
    }
    // Map only flat horizontal spawn-pod floor triangles so walls and jambs never stretch shadows.
    const index = geometry.index?.array
    if (index) {
      for (let t = 0; t < index.length; t += 3) {
        const i0 = index[t], i1 = index[t + 1], i2 = index[t + 2]
        if (i0 >= start && i0 < end) continue
        if (Math.abs(position.getY(i0)) < .001 && Math.abs(position.getY(i1)) < .001 && Math.abs(position.getY(i2)) < .001) {
          for (const i of [i0, i1, i2]) {
            const x = position.getX(i), z = position.getZ(i)
            if (x <= entryX + .02 && Math.abs(z) <= entryRadius + .02) {
              uv.setXY(i,
                clamp01((x - minX) / (maxX - minX)),
                clamp01(1 - (z - minZ) / (maxZ - minZ)),
              )
            }
          }
        }
      }
    }
    geometry.setAttribute("uv", uv)
  }
}

export function makeRoomShade(lights, skyHex = 0xa0bff5, groundHex = 0x6d6488, ambientGain = 1.38) {
  const sky = new Color(skyHex)
  const ground = new Color(groundHex)
  const amb = new Color()
  const tint = new Color()
  return (geometry, paint) => {
    const { position, normal } = geometry.attributes
    const colors = new Float32Array(position.count * 3)
    const color = new Color(paint)
    for (let i = 0; i < position.count; i++) {
      const x = position.getX(i), y = position.getY(i), z = position.getZ(i)
      const nx = normal.getX(i), ny = normal.getY(i), nz = normal.getZ(i)
      amb.lerpColors(ground, sky, .5 + .5 * ny).multiplyScalar(ambientGain)
      let lr = amb.r, lg = amb.g, lb = amb.b
      for (const light of lights) {
        const dx = light.pos[0] - x
        const dy = light.pos[1] - y
        const dz = light.pos[2] - z
        const dist = Math.hypot(dx, dy, dz) || .001
        if (dist > light.radius) continue
        const direct = Math.max(0, (dx * nx + dy * ny + dz * nz) / dist)
        const falloff = (1 - dist / light.radius) ** 1.45
        tint.set(light.color)
        const k = light.intensity * (direct * .9 + .18) * falloff * 1.1
        lr += tint.r * k
        lg += tint.g * k
        lb += tint.b * k
      }
      const contact = 1 - .3 * Math.exp(-y * 3)
      colors[i * 3] = Math.min(1, color.r * lr * contact / Math.PI)
      colors[i * 3 + 1] = Math.min(1, color.g * lg * contact / Math.PI)
      colors[i * 3 + 2] = Math.min(1, color.b * lb * contact / Math.PI)
    }
    geometry.setAttribute("color", new Float32BufferAttribute(colors, 3))
    geometry.deleteAttribute("normal")
    geometry.deleteAttribute("uv")
  }
}

export function buildEntryPod(mesh, shape, palette) {
  const { entryX, entryCenterX, entryRadius, entryHalf, entryFrameIn, wallHeight } = shape
  const lintel = Math.min(DEFAULT_LINTEL, wallHeight - .75)
  const front = entryX
  const frameOut = .16
  const trim = .22
  const wallStop = front - entryFrameIn
  const { slate, wall, wood, woodDark, woodLit, glow, gold } = palette
  const jambAngle = Math.atan2(entryHalf, wallStop - entryCenterX)
  const arcSegs = 24
  const arcAngles = Array.from({ length: arcSegs + 1 }, (_, i) =>
    jambAngle + (2 * Math.PI - 2 * jambAngle) * i / arcSegs)
  const arcPt = (a, r = entryRadius) => [entryCenterX + r * Math.cos(a), r * Math.sin(a)]
  const beltY = 3.0

  mesh.strip(arcAngles, a => {
    const [wx, wz] = arcPt(a)
    return [[entryCenterX, 0, 0, "#5c6075"], [wx, 0, wz, "#565a6e"]]
  })
  mesh.strip([-entryHalf, entryHalf], z => [[entryCenterX, 0, 0, "#5c6075"], [wallStop, 0, z, "#565a6e"]])
  mesh.strip([-entryHalf, entryHalf], z => [[wallStop, 0, z, "#565a6e"], [front, 0, z, "#5f6377"]])
  mesh.strip([-entryHalf, entryHalf], z => [[front - .07, .004, z, "#2a2e42"], [front + .07, .004, z, "#2a2e42"]])

  const wallTint = new Color(wall)
  const lowTint = wallTint.clone().multiplyScalar(.92)
  const hiTint = wallTint.clone().multiplyScalar(1.12)
  mesh.strip(arcAngles, a => {
    const [x, z] = arcPt(a)
    const edge = Math.min(1, Math.min(a - jambAngle, 2 * Math.PI - jambAngle - a) / .14)
    const [ix, iz] = arcPt(a, entryRadius - .1 * edge)
    return [
      [x, 0, z, slate],
      [x, .18, z, woodDark],
      [x, .18, z, lowTint],
      [x, beltY - .14, z, wallTint],
      [ix, beltY - .14, iz, woodDark],
      [ix, beltY, iz, woodLit],
      [ix, beltY + .14, iz, woodDark],
      [x, beltY + .14, z, wallTint],
      [x, lintel - .14, z, hiTint],
      [x, lintel, z, glow],
    ]
  })

  mesh.strip(arcAngles, a => {
    const [wx, wz] = arcPt(a)
    return [[wx, lintel, wz, "#4c5168"], [entryCenterX, lintel, 0, "#525770"]]
  })
  mesh.strip([-entryHalf, entryHalf], z => [[wallStop, lintel, z, "#4c5168"], [entryCenterX, lintel, 0, "#525770"]])

  const lightR = .6
  const lightSegs = 20
  const lightAngles = Array.from({ length: lightSegs + 1 }, (_, i) => i * 2 * Math.PI / lightSegs)
  mesh.strip(lightAngles, a => [
    [entryCenterX, lintel - .032, 0, "#fff2cf"],
    [entryCenterX + lightR * Math.cos(a), lintel - .032, lightR * Math.sin(a), glow],
  ])
  mesh.strip(lightAngles, a => [
    [entryCenterX + lightR * Math.cos(a), lintel - .044, lightR * Math.sin(a), gold],
    [entryCenterX + (lightR + .08) * Math.cos(a), lintel - .044, (lightR + .08) * Math.sin(a), slate],
    [entryCenterX + (lightR + .08) * Math.cos(a), lintel - .002, (lightR + .08) * Math.sin(a), slate],
  ])

  const collarPts = [
    [-entryHalf, 0, -entryHalf - trim, 0],
    [-entryHalf, lintel, -entryHalf - trim, lintel + trim],
    [entryHalf, lintel, entryHalf + trim, lintel + trim],
    [entryHalf, 0, entryHalf + trim, 0],
  ]
  mesh.strip(collarPts, ([iz, iy, oz, oy]) => [
    [wallStop, iy, iz, wood],
    [front + frameOut, iy, iz, wood],
    [front + frameOut, oy, oz, wood],
    [front, oy, oz, wood],
  ])
  mesh.strip(collarPts, ([iz, iy, oz, oy]) => [
    [wallStop, iy, iz, wood],
    [wallStop, oy, oz, wood],
  ])

  mesh.strip([-entryHalf - trim, entryHalf + trim], z => [
    [front, lintel + trim, z, wallTint.clone().multiplyScalar(.98)],
    [front, wallHeight - .29, z, wallTint.clone().multiplyScalar(1.16)],
    [front, wallHeight - .28, z, slate],
    [front + .15, wallHeight - .13, z, slate],
    [front + .15, wallHeight - .12, z, glow],
    [front, wallHeight, z, slate],
  ])
  for (const z of [-entryHalf - trim, entryHalf + trim]) {
    mesh.strip([0, 1], t => [
      [front, wallHeight - .28 * (1 - t), z, slate],
      [front + .15, wallHeight - (.13 - .01 * t), z, t ? glow : slate],
    ])
  }
}

export function buildRoomShell(b, shape, opts, glass) {
  const { palette, shadowBounds, pools = [], sconces = [], accentPilasters = [] } = opts
  const { wallHeight, domePeak, ring, perimeter, oculusAt, gridXs, gridZs } = shape
  const { slate, wall, floor, wood, woodDark, woodLit, glow, hullMid = "#413a60", hullLit = "#595080" } = palette
  const mesh = surface()
  const wallTint = new Color(wall)
  const shade = k => wallTint.clone().multiplyScalar(k)
  const beltY = 3.0

  // Continuous perimeter wall with baseboard, lower band, projecting belt rail, upper band, and amber cove.
  mesh.strip(perimeter, p => {
    const xi = p.x - p.nx * .14
    const zi = p.z - p.nz * .14
    const boost = sconces.reduce((sum, [sx, sz]) =>
      sum + .24 * Math.exp(-((p.x - sx) ** 2 + (p.z - sz) ** 2) / 4.2), 0)
    return [
      [p.x, 0, p.z, slate],
      [p.x, .2, p.z, slate],
      [p.x, .2, p.z, shade(.82 + boost)],
      [p.x, beltY - .14, p.z, shade(1.06 + boost)],
      [xi, beltY - .14, zi, woodDark],
      [xi, beltY, zi, woodLit],
      [xi, beltY + .15, zi, wood],
      [p.x, beltY + .15, p.z, shade(.86)],
      [p.x, wallHeight - .29, p.z, shade(1.16)],
      [p.x, wallHeight - .28, p.z, slate],
      [xi, wallHeight - .13, zi, slate],
      [xi, wallHeight - .12, zi, glow],
      [p.x, wallHeight, p.z, slate],
    ]
  })

  // Optional decorative vertical walnut/timber pilaster strips framing room bays.
  for (const [px, pz, nx, nz] of accentPilasters) {
    const tx = -nz, tz = nx
    for (const s of [-.22, 0, .22]) {
      const cx = px + tx * s, cz = pz + tz * s
      mesh.strip([.2, wallHeight - .3], y => [
        [cx - tx * .045, y, cz - tz * .045, woodDark],
        [cx - tx * .03 - nx * .075, y, cz - tz * .03 - nz * .075, wood],
        [cx + tx * .03 - nx * .075, y, cz + tz * .03 - nz * .075, wood],
        [cx + tx * .045, y, cz + tz * .045, woodDark],
      ])
    }
  }

  // Floor with soft light pools and baked shadow map reception.
  const baseFloor = new Color(b.shadows ? floor : new Color(floor).multiplyScalar(.78))
  const poolData = pools.map(([px, pz, hex, strength, spread]) => [px, pz, new Color(hex), strength, spread])
  mesh.floor(ring, p => Array.from({ length: 8 }, (_, i) => {
    const t = i / 7
    const x = p.x * t, z = p.z * t
    const paint = baseFloor.clone().multiplyScalar(1 - .2 * t ** 8)
    for (const [px, pz, tint, strength, spread] of poolData) {
      const k = strength * Math.exp(-((x - px) ** 2 + (z - pz) ** 2) / spread)
      if (k > .004) paint.lerp(tint, k)
    }
    return [x, 0, z, paint]
  }))

  // Subtle floor grid seams staggered in Y so intersections never z-fight.
  const seam = new Color(floor).multiplyScalar(.66)
  for (const [x, z0, z1] of gridXs) {
    mesh.strip([z0, z1], z => [-.008, .008].map(w => [x + w, .002, z, seam]))
  }
  for (const [z, x0, x1] of gridZs) {
    mesh.strip([x0, x1], x => [-.008, .008].map(w => [x, .003, z + w, seam]))
  }

  // Entry pod + skylight dome.
  buildEntryPod(mesh, shape, palette)
  buildSkylight(mesh, glass, ring, oculusAt, wallHeight, domePeak, slate, hullMid, hullLit, shape.ribCount)
  mesh.install(b, null, null, makeRoomFloorUV(shape, shadowBounds))
}

function buildSkylight(mesh, glass, ring, oculusAt, wallHeight, domePeak, slate, hullMid, hullLit) {
  const steps = [0, .5, 1]
  // Soffit ring beam sitting flush above the amber cove strip.
  mesh.strip(ring, p => {
    const [ix, iz] = [p.x - p.nx * .28, p.z - p.nz * .28]
    const [ox, oz] = [p.x + p.nx * .08, p.z + p.nz * .08]
    return [
      [ox, wallHeight + .06, oz, slate],
      [ix, wallHeight + .06, iz, hullMid],
      [ix, wallHeight - .05, iz, hullLit],
      [ox, wallHeight - .05, oz, slate],
    ]
  }, true)

  // Pick 8 evenly spaced ring vertices for crisp structural skylight ribs.
  const ribIndices = []
  const ribCount = Math.min(8, Math.max(6, Math.round(ring.length / 8)))
  for (let i = 0; i < ribCount; i++) {
    ribIndices.push(Math.floor(i * ring.length / ribCount))
  }
  for (const idx of ribIndices) {
    const p = ring[idx]
    const [ox, oz] = oculusAt(p.x, p.z)
    const dx = p.x - ox, dz = p.z - oz
    const len = Math.hypot(dx, dz) || 1
    const tx = -dz / len, tz = dx / len
    const hw = .09
    mesh.strip(steps, t => {
      const ang = t * Math.PI / 2
      const rx = ox + (p.x - ox) * Math.cos(ang)
      const rz = oz + (p.z - oz) * Math.cos(ang)
      const y = wallHeight + (domePeak - wallHeight) * Math.sin(ang)
      return [
        [rx - tx * hw, y + .04, rz - tz * hw, slate],
        [rx, y - .12, rz, hullLit],
        [rx + tx * hw, y + .04, rz + tz * hw, slate],
      ]
    })
  }

  // Oculus compression ring framing the open zenith glass.
  mesh.strip(ring, p => {
    const [cx, cz] = oculusAt(p.x, p.z)
    const len = Math.hypot(cx, cz) || 1
    const ux = cx / len, uz = cz / len
    return [
      [cx + ux * .15, domePeak + .08, cz + uz * .15, hullMid],
      [cx - ux * .11, domePeak + .08, cz - uz * .11, hullLit],
      [cx - ux * .11, domePeak - .1, cz - uz * .11, slate],
      [cx + ux * .15, domePeak - .1, cz + uz * .15, hullMid],
    ]
  }, true)

  // Single merged translucent glass dome across the vaulted bays + zenith oculus.
  const lowGlass = new Color("#5b9fd9")
  const highGlass = new Color("#a6e2ff")
  const sheen = new Color("#e2f5ff")
  glass.strip(ring, (p, i) => {
    const [ox, oz] = oculusAt(p.x, p.z)
    const streak = Math.pow(Math.max(0, Math.sin(i * .25 + .6)), 6)
    const rows = steps.map(t => {
      const ang = t * Math.PI / 2
      const rx = ox + (p.x - ox) * Math.cos(ang)
      const rz = oz + (p.z - oz) * Math.cos(ang)
      const y = wallHeight + (domePeak - wallHeight) * Math.sin(ang)
      return [rx, y, rz, lowGlass.clone().lerp(highGlass, t * .65).lerp(sheen, streak * .4)]
    })
    rows.push([0, domePeak + .46, 0, highGlass])
    return rows
  }, true)
}

export function rugShadows(b, obstacles, skipSet = new Set()) {
  const shadows = surface()
  const circle = Array.from({ length: 16 }, (_, i) => i * Math.PI / 8)
  for (const footprint of obstacles) {
    const [x, z, w, d, yaw = 0] = footprint
    if (d < .2 || skipSet.has(footprint)) continue
    const c = Math.cos(yaw), s = Math.sin(yaw)
    shadows.strip(circle, angle => {
      const u = Math.sin(angle), v = Math.cos(angle)
      return [[0, "#a0a0a0"], [.82, "#c2c2c2"], [1.48, "#ffffff"]].map(([scale, color]) => [
        x + scale * (u * w * c + v * d * s), .036,
        z + scale * (v * d * c - u * w * s), color,
      ])
    }, true)
  }
  shadows.install(b, null, {
    blending: MultiplyBlending, premultipliedAlpha: true, transparent: true, depthWrite: false,
  })
}

// Reusable clean low-poly props (prioritizing proportion, readability & low triangle count).
export function returnPad(batch, shape, accent = "#5ce1e6") {
  batch.furnish("lobby", [shape.entryCenterX, 0, 1.04, 1.04, 0, "circle"], ({ add }) => {
    add(new CylinderGeometry(1.18, 1.22, .006, 20), "#2c3148", 0, .003, 0)
    floorTeleporter({
      add: (geometry, paint, px, py, pz) => add(geometry, paint, px, py + .006, pz),
    }, accent)
  })
}

export function floorMat(batch, [x, z], w, d, color, border, yaw = 0) {
  batch.furnish(null, [x, z, 0, 0, yaw], ({ box }) => {
    box(border, 0, .012, 0, w, .018, d)
    box(color, 0, .024, 0, w - .18, .012, d - .18)
  })
}

export function roundMat(batch, [x, z], rx, rz, color, border, baseY = 0) {
  batch.furnish(null, [x, z, 0, 0, 0], ({ add }) => {
    add(new CylinderGeometry(1, 1, .008, 28).scale(rx, 1, rz), border, 0, baseY + .004, 0)
    add(new CylinderGeometry(1, 1, .006, 28).scale(rx - .14, 1, rz - .14), color, 0, baseY + .011, 0)
  })
}

export function pottedPlant(palette) {
  return ({ add }) => {
    add(new CylinderGeometry(.32, .22, .56, 10), palette.cream, 0, .28, 0)
    add(new CylinderGeometry(.33, .33, .05, 10), palette.gold, 0, .54, 0)
    for (let i = 0; i < 5; i++) {
      const a = i * Math.PI * 2 / 5
      const leaf = new SphereGeometry(1, 5, 4).scale(.14, i % 2 ? .46 : .64, .07)
      leaf.rotateX(i % 2 ? .68 : .32).rotateY(a)
      add(leaf, i % 2 ? "#5eb885" : "#2f7a62", .17 * Math.sin(a), i % 2 ? .86 : 1.08, .17 * Math.cos(a))
    }
  }
}

export function wallSconce(palette) {
  return ({ box, add }) => {
    box(palette.woodDark, 0, 1.85, -.05, .18, .5, .12)
    add(new CylinderGeometry(.095, .095, .32, 8), palette.glow, 0, 1.85, .06)
    box(palette.gold, 0, 2.02, .05, .16, .04, .12)
    box(palette.gold, 0, 1.68, .05, .16, .04, .12)
  }
}

export function pendantLamp(palette, topY, lampY) {
  return ({ add }) => {
    const cordLen = Math.max(.3, topY - lampY)
    add(new CylinderGeometry(.08, .08, .04, 8), palette.slate, 0, topY - .02, 0)
    add(new CylinderGeometry(.012, .012, cordLen, 5), palette.woodDark, 0, lampY + cordLen / 2, 0)
    add(new CylinderGeometry(.09, .3, .18, 12), palette.gold, 0, lampY, 0)
    add(new SphereGeometry(.1, 8, 6), palette.glow, 0, lampY - .08, 0)
  }
}

// Clean modular workstation / bay kiosk (facing local +Z).
export function kioskBay(palette, accent, width = 2.6, screenAccent = "#7adfd0") {
  return ({ box }) => {
    // Low backdrop panel & overhead canopy fascia.
    box(palette.woodDark, 0, 1.48, -.58, width, 2.96, .12)
    box(accent, 0, 2.86, -.12, width + .16, .14, 1.06)
    box(palette.slate, 0, 1.82, -.48, width - .4, 1.08, .08)
    box(screenAccent, -width * .18, 1.84, -.42, width * .36, .64, .03)
    box(palette.cream, width * .2, 1.98, -.42, width * .26, .22, .03)
    for (const y of [1.74, 1.64]) box(palette.cream, width * .2, y, -.42, width * .26, .045, .03)
    // Counter desk with recessed accent front panel.
    box(palette.wood, 0, .48, .12, width - .14, .96, .74)
    box(accent, 0, .46, .5, width - .42, .68, .04)
    box(palette.woodLit, 0, 1.0, .12, width, .09, .86)
    box(palette.cream, -.35, 1.09, .14, .42, .08, .28)
    box(palette.slate, .45, 1.24, .02, .44, .32, .06)
  }
}

// Tall scalable bookshelf / archive bay (facing local +Z).
export function shelfBay(palette, accent, width = 2.6) {
  return ({ box }) => {
    box(palette.woodDark, 0, 1.42, -.34, width, 2.84, .12)
    for (const side of [-1, 1]) {
      box(palette.wood, side * (width / 2 - .08), 1.42, 0, .16, 2.84, .76)
    }
    box(accent, 0, 2.78, .04, width + .12, .16, .84)
    const books = [accent, palette.gold, palette.cream, "#6ec6e6", "#74ba8b"]
    for (let row = 0; row < 3; row++) {
      const y = .22 + row * .8
      box(palette.woodLit, 0, y, 0, width - .18, .1, .68)
      for (let i = 0; i < 6; i++) {
        const h = .42 + (i + row) % 3 * .09
        box(books[(i + row) % books.length], (i - 2.5) * ((width - .48) / 5.4), y + .05 + h / 2, .08, .24, h, .36)
      }
    }
  }
}

export function benchSeat(palette, accent, width = 2.6, seats = 2) {
  return ({ box, seat }) => {
    for (let i = 0; i < seats; i++) {
      const sx = seats === 1 ? 0 : (i / (seats - 1) - .5) * (width - .9)
      seat(sx, .18, 0, .52)
    }
    box(palette.woodDark, 0, .18, 0, width, .36, .74)
    box(accent, 0, .44, .06, width - .12, .18, .64)
    box(palette.cream, 0, .82, -.28, width - .12, .68, .2)
    for (const side of [-1, 1]) {
      box(palette.woodLit, side * (width / 2 - .08), .61, 0, .16, .5, .72)
    }
  }
}

// Crisp framed physical plaque mounted behind a b.sign() label so text never floats bare.
// Must be called inside a room furnish() using batch + b in the SAME local frame as the sign.
export function signPlaque(b, batch, text, [x, z, yaw = 0], {
  y, w, h, zOff = 0, ink = "#fff1d2", bg = "#241e3b", frame = "#ffca63", depth = .1,
}) {
  batch.furnish(null, [x, z, 0, 0, yaw], ({ box }) => {
    box(frame, 0, y, zOff, w, h, depth)
    box(bg, 0, y, zOff + .015, w - .08, h - .08, depth - .01)
  })
  b.sign(text, 0, y, zOff + depth / 2 + .018, w - .16, h - .12, ink)
}

export function stoolChair(palette, accent) {
  return ({ add, seat }) => {
    seat(0, 0, 0, .52, () => {
      add(new CylinderGeometry(.32, .28, .14, 12), accent, 0, .45, 0)
      add(new CylinderGeometry(.1, .2, .38, 10), palette.woodDark, 0, .19, 0)
    })
  }
}

// Low-poly sculpted lounge chair with angled backrest & cushion accent (facing local +Z).
export function cozyChair(palette, seatColor, pillowColor) {
  return ({ add, box, seat }) => {
    seat(0, .02, 0, .48, () => {
      // Base seat block & soft legs.
      box(seatColor, 0, .34, 0, .72, .22, .68, .05)
      box(seatColor, 0, .68, -.26, .72, .58, .18, .05)
      for (const side of [-1, 1]) {
        box(seatColor, side * .33, .48, -.02, .12, .28, .62, .04)
      }
      box(pillowColor, 0, .58, -.12, .42, .28, .1, .03)
      for (const [lx, lz] of [[-.26, -.24], [.26, -.24], [-.26, .24], [.26, .24]]) {
        add(new CylinderGeometry(.035, .024, .24, 6), palette.woodDark, lx, .12, lz)
      }
    })
  }
}

// True deep recessed sub-room alcove bay with protruding side walls, soffit ceiling,
// warm overhead light strip, chamfered portal frame, upper spandrel wall, and desk inside.
// Front portal frame sits at local z = +depth/2; inner room recedes to z = -depth/2.
export function workspaceAlcove(palette, accent, screenColor, opts = {}) {
  const { width = 3.2, depth = 1.9, height = 3.35, hasCabinet = true, hasGlobe = false } = opts
  const halfW = width / 2
  const fz = depth / 2
  const bz = -depth / 2
  return ({ add, box }) => {
    // Sub-room interior floor slightly tinted for crisp zone separation.
    box("#31424b", 0, .014, 0, width - .24, .02, depth)
    // Back wall (warm cream lower + dark teal upper) & full-depth side divider walls.
    box(palette.cream, 0, height / 2, bz + .06, width, height, .12)
    for (const side of [-1, 1]) {
      box("#23434b", side * (halfW - .14), height / 2, 0, .28, height, depth)
      // Thick chamfered outer teal portal jambs & angled upper corner gussets.
      box(accent, side * (halfW - .12), height * .46, fz - .08, .22, height * .92, .2)
      box(accent, side * (halfW - .28), height - .28, fz - .08, .44, .18, .18, 0, -side * .78)
      // Solid outer wall wing filler connecting cleanly between adjacent bays.
      box(palette.wall, side * (halfW + .36), height * .56, fz - .04, .74, height * 1.12, .22)
    }
    // Recessed ceiling cap & bright overhead cubicle light strip.
    box(palette.slate, 0, height, 0, width, .16, depth)
    box("#fff3d4", 0, height - .09, -.05, width * .58, .04, .42)
    // Top teal portal lintel framing the chamfered doorway opening.
    box(accent, 0, height - .1, fz - .08, width - .42, .22, .22)
    // Continuous upper spandrel wall above the bay portal bridging toward the cove.
    box(palette.wall, 0, height + .82, fz - .04, width + 1.44, 1.56, .22)
    // Tucked-in workstation desk, drawers & monitor inside the sub-room.
    box(palette.wood, 0, .42, bz + .52, width - .68, .82, .72)
    box(palette.woodDark, -halfW + .64, .42, bz + .54, .48, .78, .68)
    box(palette.woodLit, 0, .86, bz + .52, width - .6, .08, .8)
    // Dual sleek monitors against the recessed back wall.
    box(palette.slate, -.44, 1.24, bz + .32, .74, .5, .07)
    box(screenColor, -.44, 1.24, bz + .36, .64, .4, .02)
    box(palette.slate, .42, 1.24, bz + .32, .68, .48, .07)
    box(palette.cream, .42, 1.32, bz + .36, .54, .14, .02)
    box(palette.cream, .42, 1.14, bz + .36, .54, .05, .02)
    if (hasCabinet) {
      box(palette.wood, -.65, 2.28, bz + .28, .92, .64, .34)
      box(palette.woodLit, -.65, 2.28, bz + .46, .86, .56, .04)
    }
    if (hasGlobe) {
      add(new SphereGeometry(.22, 10, 8), "#8cc9f5", .82, 1.22, bz + .62)
      add(new TorusGeometry(.34, .022, 4, 16).scale(1, .35, 1).rotateZ(-.35), palette.gold, .82, 1.22, bz + .62)
    }
  }
}

// Deep recessed wooden bookshelf alcove separated by bold slate structural pilasters.
export function archiveAlcove(palette, accent, width = 3.2, depth = 1.65, height = 3.25) {
  const halfW = width / 2
  const fz = depth / 2
  const bz = -depth / 2
  return ({ box }) => {
    box("#38314b", 0, .014, 0, width, .02, depth)
    box("#5d3e2e", 0, height / 2, bz + .06, width, height, .12)
    // Deep recessed side cheek walls & protruding dark-slate structural pilasters.
    for (const side of [-1, 1]) {
      box(palette.woodDark, side * (halfW - .14), height / 2, 0, .28, height, depth)
      box(palette.slate, side * (halfW + .2), height / 2 + .55, fz - .02, .44, height + 1.1, .38)
      box(palette.wall, side * (halfW + .64), height * .62, fz - .06, .95, height * 1.24, .22)
    }
    // Recessed shelf ceiling & warm overhead strip.
    box(palette.woodDark, 0, height, 0, width, .14, depth)
    box("#ffe8be", 0, height - .08, -.1, width * .7, .04, .34)
    // Bold coral header sign board fascia proud above the alcove opening.
    box(accent, 0, height + .46, fz + .12, width - .06, .66, .22)
    box(palette.wall, 0, height + 1.32, fz - .06, width + 1.8, 1.15, .22)
    // Five rich shelf tiers recessed smoothly inside the back wall.
    const books = [accent, palette.gold, palette.cream, "#6ec6e6", "#74ba8b", "#d9a97c"]
    for (let row = 0; row < 4; row++) {
      const y = .24 + row * .7
      box(palette.woodLit, 0, y, bz + .42, width - .42, .08, .66)
      for (let i = 0; i < 8; i++) {
        const h = .36 + ((i + row) % 3) * .09
        box(books[(i + row * 2) % books.length], (i - 3.5) * ((width - .78) / 7.2), y + .04 + h / 2, bz + .46, .22, h, .36)
      }
    }
  }
}

// Arched cream-framed cozy wooden alcove (Community chat booths, concierge & gallery).
export function archedAlcove(palette, variant, width = 3.4, depth = 1.9, height = 3.35) {
  const halfW = width / 2
  const fz = depth / 2
  const bz = -depth / 2
  return ({ add, box, seat }) => {
    box(variant === "booth" ? "#452f3d" : "#5e3d52", 0, .014, 0, width, .02, depth)
    // Warm slatted back wall for booths, dusty rose gallery wall for profile/concierge.
    const backHex = variant === "booth" ? "#6b4432" : "#7e4d67"
    box(backHex, 0, height / 2, bz + .06, width, height, .12)
    for (const side of [-1, 1]) {
      box(variant === "booth" ? "#5c392a" : "#6c4258", side * (halfW - .14), height / 2, 0, .28, height, depth)
      // Clean ivory arch jambs & curved top corner gussets.
      box(palette.cream, side * (halfW - .12), height * .47, fz - .06, .18, height * .94, .18)
      box(palette.cream, side * (halfW - .28), height - .24, fz - .06, .4, .16, .16, 0, -side * .78)
      box(palette.wall, side * (halfW + .52), height * .64, fz - .08, 1.05, height * 1.28, .22)
    }
    box(palette.slate, 0, height, 0, width, .14, depth)
    box("#ffebc4", 0, height - .08, -.08, width * .56, .04, .32)
    box(palette.cream, 0, height - .06, fz - .06, width - .4, .18, .18)
    box(palette.wall, 0, height + .95, fz - .08, width + 1.8, 1.72, .22)

    if (variant === "booth") {
      // Horizontal wood slats + facing cushioned booth benches + center table + tiny lamp.
      for (let i = 0; i < 7; i++) box("#85563e", 0, .55 + i * .36, bz + .14, width - .52, .12, .04)
      for (const side of [-1, 1]) {
        box(palette.woodDark, side * (halfW - .56), .24, -.04, .68, .48, 1.32)
        box(palette.rose, side * (halfW - .56), .52, -.04, .66, .16, 1.3)
        box(palette.rose, side * (halfW - .3), .92, -.04, .18, .72, 1.3)
      }
      box(palette.woodDark, 0, .38, -.04, .16, .74, .16)
      box(palette.cream, 0, .78, -.04, .82, .08, 1.08)
      add(new CylinderGeometry(.09, .12, .2, 10), "#ffefc8", 0, .92, -.12)
      seat(0, .28, 0, .5)
    } else if (variant === "gallery") {
      // Minimalist framed artworks arranged cleanly on the recessed dusty-rose back wall.
      const frames = [[-.88, 1.85, .58, .74], [0, 1.98, .74, .96], [.88, 1.85, .58, .74], [-.88, 1.02, .48, .5], [.88, 1.02, .48, .5]]
      for (const [fx, fy, fw, fh] of frames) {
        box(palette.cream, fx, fy, bz + .15, fw + .1, fh + .1, .05)
        box("#3d2d52", fx, fy, bz + .18, fw, fh, .03)
        box("#d88fa0", fx, fy - fh * .18, bz + .2, fw * .75, fh * .32, .02)
      }
      box(palette.wood, 0, .44, .18, width - .9, .86, .58)
      box(palette.cream, 0, .9, .18, width - .82, .08, .66)
    } else {
      // Curved-style cream & gold concierge desk recessed cleanly under the arch.
      box(palette.cream, 0, .5, .14, width - .82, .96, .72)
      box(palette.gold, 0, .92, .51, width - .82, .08, .06)
      box(palette.gold, 0, .14, .51, width - .82, .08, .06)
      box(palette.woodLit, 0, 1.02, .14, width - .74, .09, .8)
      box(palette.slate, -.38, 1.28, .05, .56, .38, .06)
      box("#ffe0b0", -.38, 1.28, .09, .46, .28, .02)
    }
  }
}

// Angled golden-framed sub-room wing for Explore Courses amphitheater.
export function wingAlcove(palette, accent, width = 3.8, depth = 1.9, height = 3.35) {
  const halfW = width / 2
  const fz = depth / 2
  const bz = -depth / 2
  return ({ box }) => {
    // Low timber deck floor inside the wing.
    box("#7d523c", 0, .035, 0, width, .07, depth)
    box(palette.cream, 0, .014, fz - .02, width + .1, .03, .14)
    box("#42365e", 0, height / 2, bz + .06, width, height, .12)
    for (const side of [-1, 1]) {
      box("#352c4e", side * (halfW - .14), height / 2, 0, .28, height, depth)
      // Angled gold-rimmed chamfer portal ribs.
      box(palette.woodDark, side * (halfW - .1), height * .46, fz - .06, .24, height * .92, .24)
      box(accent, side * (halfW - .22), height * .46, fz + .04, .08, height * .9, .08)
      box(accent, side * (halfW - .34), height - .24, fz + .04, .42, .08, .08, 0, -side * .78)
    }
    box(palette.slate, 0, height, 0, width, .14, depth)
    box("#ffe9bd", 0, height - .08, -.08, width * .62, .04, .34)
    box(accent, 0, height - .06, fz + .04, width - .44, .1, .1)
    // Desk tucked inside the wing.
    box(palette.wood, 0, .48, .08, width - 1.15, .92, .72)
    box(palette.cream, 0, .98, .08, width - 1.0, .1, .84)
    box(palette.gold, 0, .48, .45, width - 1.35, .56, .04)
    // Wall display / portrait accents on back wall.
    box(palette.slate, 0, 1.98, bz + .18, width - 1.1, 1.15, .08)
    box(accent, -width * .16, 1.98, bz + .23, width * .26, .74, .03)
    box(palette.cream, width * .16, 2.08, bz + .23, width * .22, .48, .03)
  }
}

// Low-poly space-window panel embedded flush on the east focal wall.
export function spaceWindow({ add, box }, width, height, frameColor, frameDark, centerY = 0) {
  box(frameDark, 0, centerY, -.08, width + .28, height + .28, .16)
  box(frameColor, 0, centerY, -.02, width + .14, height + .14, .1)
  box("#0d1533", 0, centerY, .02, width, height, .04)
  // Soft nebula bands & glowing moon inside the window.
  box("#252d63", -width * .18, centerY - height * .16, .045, width * .56, height * .46, .01)
  box("#164366", width * .22, centerY - height * .2, .048, width * .48, height * .36, .01)
  add(new SphereGeometry(Math.min(width, height) * .19, 14, 10).scale(1, 1, .16), "#e8f3ff", -width * .24, centerY + height * .16, .06)
  add(new TorusGeometry(Math.min(width, height) * .28, .025, 5, 20).scale(1, .32, .2).rotateZ(-.22), "#ffe3b0", -width * .24, centerY + height * .16, .07)
  for (const [sx, sy] of [[.28, .22], [.1, .3], [.38, -.02], [-.05, .06], [-.38, -.28]]) {
    add(new SphereGeometry(.035, 5, 4), "#f5f8ff", sx * width, centerY + sy * height, .06)
  }
}

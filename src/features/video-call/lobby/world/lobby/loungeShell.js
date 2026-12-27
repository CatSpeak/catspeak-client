import { Color, LineCurve3, Vector3 } from "three"
import { entrance, floorColor, surface } from "./architecture"
import { halfOpening } from "./loungePlan"

export const ringRadius = 4.05
const domeBaseY = 4.6
const domeHeight = 4.35
const oculusRadius = 2.15
const domeSteps = 3
const kneeHeight = .95
const headerY = 4.42
const windowBays = 3

export function routeTo(room) {
  const [x, z] = room.at(0, room.halfDepth)
  return new LineCurve3(
    new Vector3(-ringRadius * room.sin, .01, -ringRadius * room.cos),
    new Vector3(x, .01, z),
  )
}

function wayfinding(mesh, rooms) {
  const gold = "#ffca63"
  const edge = "#ffeec0"
  const circle = Array.from({ length: 64 }, (_, i) => Math.PI * i / 32)
  mesh.strip(circle, a => {
    const point = (r, color) => [r * Math.sin(a), .012, r * Math.cos(a), color]
    return [point(ringRadius - .27, edge), point(ringRadius - .22, edge),
      point(ringRadius - .22, gold), point(ringRadius + .035, gold)]
  }, true)
  for (const room of rooms) {
    const path = routeTo(room)
    const tangent = path.getTangent(0)
    mesh.strip(path.getPoints(1), p =>
      [-.135, .135].map(w => [p.x - w * tangent.z, p.y, p.z + w * tangent.x, gold]))
    // Join the stripe flush to a full-width sill centered on the floor seam.
    mesh.strip([-room.halfDepth, room.halfDepth], v => [-room.width, room.width].map(u => {
      const [x, z] = room.at(u, v)
      return [x, .01, z, gold]
    }))
  }
}

function domeProfile(radius, t) {
  const angle = t * Math.PI / 2
  return [oculusRadius + (radius - oculusRadius) * Math.cos(angle), domeBaseY + domeHeight * Math.sin(angle)]
}

function mullion(mesh, x, z, y0, y1, halfW, depth, color, sideColor) {
  const r = Math.hypot(x, z)
  const nx = -x / r
  const nz = -z / r
  const tx = -nz
  const tz = nx
  const pt = (s, d, y, c) => [x + tx * s + nx * d, y, z + tz * s + nz * d, c]
  mesh.strip([y0, y1], y => [
    pt(-halfW, 0, y, sideColor),
    pt(0, depth, y, color),
    pt(halfW, 0, y, sideColor),
  ])
}

function glassDome(mesh, glass, radius, distance, ribAngles) {
  const hullDark = "#2a2540"
  const hullMid = "#413a60"
  const hullLit = "#595080"
  const glow = "#ffd08a"
  const circle = Array.from({ length: 32 }, (_, i) => Math.PI * i / 16)

  // Continuous soffit beam bridges both the flat doorway chords and curved viewport arcs.
  const innerRim = Math.min(radius, distance) - .14
  mesh.strip(circle, a => {
    const p = (r, y, c) => [r * Math.sin(a), y, r * Math.cos(a), c]
    return [
      p(radius + .1, domeBaseY, hullDark),
      p(innerRim, domeBaseY, hullDark),
      p(innerRim, headerY, hullMid),
      p(innerRim + .06, headerY, glow),
      p(innerRim + .06, headerY - .05, glow),
      p(innerRim + .06, headerY - .05, hullDark),
      p(radius + .08, headerY - .05, hullDark),
    ]
  }, true)

  // Concentric latitude purlin rings.
  for (const t of [.36, .68]) {
    const [r, y] = domeProfile(radius, t)
    const halfH = .055
    mesh.strip(circle, a => {
      const p = (rad, py, c) => [rad * Math.sin(a), py, rad * Math.cos(a), c]
      return [
        p(r, y + halfH, hullMid),
        p(r - .12, y + halfH, hullLit),
        p(r - .12, y - halfH, hullDark),
        p(r, y - halfH, hullDark),
      ]
    }, true)
  }

  // Top oculus compression ring framing the open zenith glass.
  const [, oculusY] = domeProfile(radius, 1)
  mesh.strip(circle, a => {
    const p = (rad, py, c) => [rad * Math.sin(a), py, rad * Math.cos(a), c]
    return [
      p(oculusRadius + .12, oculusY + .08, hullMid),
      p(oculusRadius - .14, oculusY + .08, hullLit),
      p(oculusRadius - .14, oculusY - .12, hullDark),
      p(oculusRadius + .12, oculusY - .12, hullDark),
    ]
  }, true)

  // Radial meridian ribs rising from doorway corners and viewport mullions to the oculus.
  for (const angle of ribAngles) {
    const sin = Math.sin(angle)
    const cos = Math.cos(angle)
    const tx = cos
    const tz = -sin
    const steps = Array.from({ length: domeSteps + 1 }, (_, i) => i / domeSteps)
    mesh.strip(steps, t => {
      const [r, y] = domeProfile(radius, t)
      const ny = Math.cos(t * Math.PI / 2)
      const nr = Math.sin(t * Math.PI / 2)
      const depth = .13
      const hw = .065
      const ox = r * sin
      const oz = r * cos
      const ix = (r - nr * depth) * sin
      const iz = (r - nr * depth) * cos
      const iy = y - ny * depth
      return [
        [ox - tx * hw, y, oz - tz * hw, hullDark],
        [ix, iy, iz, hullLit],
        [ox + tx * hw, y, oz + tz * hw, hullDark],
      ]
    })
  }

  // Single merged translucent glass surface spanning the curved dome and zenith oculus.
  const lowGlass = new Color("#5b9fd9")
  const highGlass = new Color("#a6e2ff")
  const sheen = new Color("#e2f5ff")
  const domeRings = Array.from({ length: domeSteps + 1 }, (_, i) => i / domeSteps)
  glass.strip(circle, a => {
    const sin = Math.sin(a)
    const cos = Math.cos(a)
    const streak = Math.pow(Math.max(0, Math.sin(a * 2 + .8)), 6)
    const rows = domeRings.map(t => {
      const [r, y] = domeProfile(radius, t)
      const paint = lowGlass.clone().lerp(highGlass, t * .65).lerp(sheen, streak * .5)
      return [r * sin, y, r * cos, paint]
    })
    rows.push([0, oculusY + .18, 0, highGlass])
    return rows
  }, true)
}

export function loungeShell(b, plan, glass = surface()) {
  const { hubRadius: radius, distance, rooms, step, obstacles } = plan
  const mesh = surface()
  const halfAngle = Math.asin(halfOpening / radius)
  const ring = []
  const ribAngles = []

  const wall = "#463f66"
  const shade = "#2b2540"
  const sill = "#6f6491"
  const light = "#72648f"
  const lowWin = new Color("#4f88c2")
  const midWin = new Color("#9ad8ff")
  const topWin = new Color("#6ca6db")

  for (const room of rooms) {
    if (room.key !== "exploreCourses") entrance(mesh, room)
    for (let i = 0; i < 8; i++) {
      ring.push(room.at(halfOpening * (i / 4 - 1), 0))
    }
    const span = step - 2 * halfAngle
    const startYaw = room.yaw - halfAngle
    const segs = windowBays * 2
    const arc = Array.from({ length: segs + 1 }, (_, i) => {
      const yaw = startYaw - span * i / segs
      return [-radius * Math.sin(yaw), -radius * Math.cos(yaw)]
    })

    // Low opaque hull knee wall with beveled sill and upper lintel rim.
    mesh.strip(arc, ([x, z]) => {
      const r = Math.hypot(x, z)
      const s = (r - .07) / r
      return [
        [x, 0, z, shade],
        [x, .18, z, shade],
        [x, .18, z, wall],
        [x, kneeHeight - .06, z, wall],
        [x * s, kneeHeight - .06, z * s, sill],
        [x * s, kneeHeight, z * s, sill],
        [x, kneeHeight, z, shade],
      ]
    })

    // Vertical structural mullions dividing each curved observation bay.
    for (let i = 0; i <= windowBays; i++) {
      const yaw = startYaw - span * i / windowBays
      const x = -radius * Math.sin(yaw)
      const z = -radius * Math.cos(yaw)
      mullion(mesh, x, z, kneeHeight, headerY, .055, .09, "#5b5180", shade)
      ribAngles.push(Math.atan2(x, z))
    }

    // Translucent viewport glass band between the knee wall and dome ring beam.
    glass.strip(arc, ([x, z], i) => {
      const glint = Math.pow(Math.max(0, Math.sin(i * .9 + room.yaw)), 4) * .4
      const bottom = lowWin.clone().lerp(midWin, glint)
      const mid = midWin.clone().lerp(new Color("#d8f2ff"), glint * .5)
      const top = topWin.clone().lerp(midWin, glint)
      return [
        [x, kneeHeight, z, bottom],
        [x, (kneeHeight + headerY) * .5, z, mid],
        [x, headerY, z, top],
      ]
    })

    ring.push(...arc.slice(0, -1))
  }

  const floor = floorColor(obstacles, "#ffffff")
  const base = new Color("#3c3554")
  const pool = new Color(light)
  mesh.floor(ring, ([x, z]) => Array.from({ length: 10 }, (_, i) => {
    const t = i / 9
    const u = x * t
    const v = z * t
    const beam = (u * u + v * v) / ringRadius ** 2
    const paint = base.clone().lerp(pool, 1 / (1 + Math.exp(6 * (beam - 1))))
    paint.multiply(floor(u, v)).multiplyScalar(1 - .42 * t ** 10)
    return [u, 0, v, paint]
  }))

  glassDome(mesh, glass, radius, distance, ribAngles)
  wayfinding(mesh, rooms)
  // Compact beveled hull flange directly under the central dome hub so bridges
  // and detached pods visibly extend out over open space with no flat ground plane.
  const deckCircle = Array.from({ length: 32 }, (_, i) => Math.PI * i / 16)
  const innerR = radius - .06
  const outerR = radius + .52
  mesh.strip(deckCircle, a => {
    const sin = Math.sin(a), cos = Math.cos(a)
    return [
      [innerR * sin, -.04, innerR * cos, "#2b2540"],
      [outerR * sin, -.04, outerR * cos, "#3e375e"],
      [outerR * sin, -.32, outerR * cos, "#201c33"],
      [(innerR - .4) * sin, -.48, (innerR - .4) * cos, "#161326"],
    ]
  }, true)
  mesh.install(b)
  return glass
}

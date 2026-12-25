import { LineCurve3, Color, Vector3 } from "three"
import { entrance, floorColor, surface } from "./architecture"
import { halfOpening } from "./loungePlan"

export const ringRadius = 3.25

export function routeTo(room) {
  const [x, z] = room.at(0, room.halfDepth)
  return new LineCurve3(
    new Vector3(-ringRadius * room.sin, .01, -ringRadius * room.cos),
    new Vector3(x, .01, z),
  )
}

function wayfinding(mesh, rooms, dark) {
  const gold = dark ? "#ffca63" : "#f99d0b"
  const edge = dark ? "#ffe7b3" : "#fff2be"
  const circle = Array.from({ length: 128 }, (_, i) => Math.PI * i / 64)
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

export function loungeShell(b, plan, dark) {
  const { hubRadius: radius, rooms, step, obstacles } = plan
  const mesh = surface()
  const halfAngle = Math.asin(halfOpening / radius)
  const ring = []
  const wall = dark ? "#73608d" : "#ffe2bb"
  const shade = dark ? "#443754" : "#c19174"
  const light = dark ? "#907ca6" : "#ffeccb"
  const rim = dark ? "#f69e77" : "#f78d55"
  for (const room of rooms) {
    if (room.key !== "exploreCourses") entrance(mesh, room, dark)
    for (let i = 0; i < 8; i++) {
      ring.push(room.at(halfOpening * (i / 4 - 1), 0))
    }
    const span = step - 2 * halfAngle
    const n = Math.ceil(span * radius / .7)
    const arc = Array.from({ length: n + 1 }, (_, i) => {
      const yaw = room.yaw - halfAngle - span * i / n
      return [-radius * Math.sin(yaw), -radius * Math.cos(yaw)]
    })
    mesh.strip(arc, ([x, z]) => [
      [x, 0, z, shade], [x, .19, z, shade], [x, .19, z, wall], [x, 3.95, z, wall], [x, 4.6, z, shade],
    ])
    ring.push(...arc.slice(0, -1))
  }
  const floor = floorColor(obstacles, "#ffffff")
  const base = new Color(dark ? "#514460" : "#e8bea0")
  const sun = new Color(light)
  mesh.floor(ring, ([x, z]) => Array.from({ length: 24 }, (_, i) => {
    const t = i / 23
    const u = x * t
    const v = z * t
    const beam = (u * u + v * v) / ringRadius ** 2
    const paint = base.clone().lerp(sun, 1 / (1 + Math.exp(6 * (beam - 1))))
    paint.multiply(floor(u, v)).multiplyScalar(1 - .48 * t ** 10)
    return [u, 0, v, paint]
  }))
  mesh.strip(ring, ([x, z]) => {
    const r = Math.hypot(x, z)
    const oval = (scale, y, color) => [x / r * ringRadius * scale, y, z / r * ringRadius * scale, color]
    return [[x, 4.6, z, shade], oval(1.07, 4.6, light), oval(1.07, 4.6, rim),
      oval(1, 4.6, rim), oval(1, 4.6, wall), oval(1, 5.02, shade)]
  }, true)
  wayfinding(mesh, rooms, dark)
  mesh.install(b)
}

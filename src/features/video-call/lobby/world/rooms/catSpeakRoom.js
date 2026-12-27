import {
  BoxGeometry, Color, CylinderGeometry, DoubleSide, Float32BufferAttribute,
  MultiplyBlending, SphereGeometry, SRGBColorSpace, TextureLoader, TorusGeometry,
} from "three"
import { createBuilder } from "../core/builder"
import { furnitureBatch } from "../core/furniture"
import { surface } from "../lobby/architecture"
import { atlas, floorTeleporter } from "../lobby/interiors"
import { spaceBackdrop } from "../core/horizon"
import atriumShadows from "./shadows-atrium.png"

const cream = "#fff1d2"
const walnut = "#85533d"
const walnutLit = "#9e684b"
const walnutDark = "#523222"
const slate = "#2a2540"
const slateLit = "#433d63"
const wallTeal = "#345568"
const teal = "#387c86"
const ink = "#242c4a"
const gold = "#ffca63"
const coral = "#ff6454"
const amberGlow = "#ffd99a"

// Plan view: +X runs from the west entrance to Reels, +Z points south.
// Keep a circular west spawn pod off the 23 × 14.2 m hall, centered on the teleporter.
const roomRx = 11.5
const roomRz = 7.1
const cornerX = 4
const cornerZ = 2.6
const entryHalf = 1.8
const entryFrameIn = .12
const entryCenterX = -14
const entryRadius = Math.hypot(-roomRx - entryFrameIn - entryCenterX, entryHalf)
const entryBack = entryCenterX - entryRadius
const spawn = [-15.55, 0]
const wallHeight = 5.85
const oculusRx = 6.2
const oculusRz = 3.8
const domePeak = 7.45
const beltY = 3.05
const ringSegments = 64

// Shadow map coverage for shadows-atrium.png: [-18.5, 14.5] x [-9.5, 9.5] m.
export const shadowBounds = { minX: -18.5, maxX: 14.5, minZ: -9.5, maxZ: 9.5 }

// Canonical light source positions used by both the baked light/shadow map
// and the baked vertex shading on walls, ribs, and furniture.
export const atriumLights = [
  { name: "skylight", pos: [0, 8.2, 0], color: "#b6d8ff", intensity: 1.2, radius: 19 },
  { name: "globePendant", pos: [-4.65, 3.44, -4.96], color: "#ffda9e", intensity: .9, radius: 7.5 },
  { name: "newsPendant", pos: [6.68, 2.26, -5.86], color: "#ffd896", intensity: .78, radius: 6.5 },
  { name: "sofaPendant", pos: [8.65, 4.22, 0], color: "#ffe0b0", intensity: .7, radius: 7.5 },
  { name: "lettersLamp", pos: [4.78, 1.38, 5.45], color: "#ffcc80", intensity: .62, radius: 5.5 },
  { name: "eventsPendant", pos: [-4.65, 3.52, 5.7], color: "#ffd896", intensity: .72, radius: 6.5 },
  { name: "spawnCeiling", pos: [entryCenterX, 4.35, 0], color: "#ffe2b8", intensity: .68, radius: 5.8 },
  { name: "teleporter", pos: [entryCenterX, .65, 0], color: "#6ef0ff", intensity: .52, radius: 4.2 },
  { name: "reelsSconceN", pos: [10.88, 1.85, -1.62], color: "#ffd48c", intensity: .3, radius: 4.2 },
  { name: "reelsSconceS", pos: [10.88, 1.85, 1.62], color: "#ffd48c", intensity: .3, radius: 4.2 },
]

function atriumFloorUV(geometry, start = 0, end = geometry.attributes.position.count) {
  const { position } = geometry.attributes
  const { minX, maxX, minZ, maxZ } = shadowBounds
  const uv = new Float32BufferAttribute(new Float32Array(position.count * 2), 2)
  // Non-floor geometry defaults to UV (0, 0) in the white corner of the texture.
  for (let i = start; i < end; i++) {
    const u = (position.getX(i) - minX) / (maxX - minX)
    const v = 1 - (position.getZ(i) - minZ) / (maxZ - minZ)
    uv.setXY(i, Math.min(1, Math.max(0, u)), Math.min(1, Math.max(0, v)))
  }
  // Map only truly flat horizontal spawn-pod floor triangles (all 3 vertices at y ≈ 0, x <= -roomRx)
  // so vertical baseboards, walls, and doorway jambs NEVER stretch floor shadow-map UVs upward.
  const index = geometry.index?.array
  if (index) {
    for (let t = 0; t < index.length; t += 3) {
      const i0 = index[t], i1 = index[t + 1], i2 = index[t + 2]
      if (i0 >= start && i0 < end) continue
      if (Math.abs(position.getY(i0)) < .001 && Math.abs(position.getY(i1)) < .001 && Math.abs(position.getY(i2)) < .001) {
        for (const i of [i0, i1, i2]) {
          const x = position.getX(i), z = position.getZ(i)
          if (x <= -roomRx + .02 && Math.abs(z) <= entryRadius + .02) {
            uv.setXY(i,
              Math.min(1, Math.max(0, (x - minX) / (maxX - minX))),
              Math.min(1, Math.max(0, 1 - (z - minZ) / (maxZ - minZ))),
            )
          }
        }
      }
    }
  }
  geometry.setAttribute("uv", uv)
}

function inside(x, z) {
  const margin = .34
  const wallStop = -roomRx - entryFrameIn
  if (x <= wallStop && Math.hypot(x - entryCenterX, z) < entryRadius - margin) return true
  if (x > wallStop && x < 0 && Math.abs(z) < entryHalf - margin) return true
  const dx = Math.max(0, Math.abs(x) - (roomRx - cornerX))
  const dz = Math.max(0, Math.abs(z) - (roomRz - cornerZ))
  return Math.hypot(dx / (cornerX - margin), dz / (cornerZ - margin)) < 1
}

// Each quadrant has six straight spans, six elliptical spans and four straight spans.
function roomPt(a, scaleX = roomRx, scaleZ = roomRz) {
  const s = Math.sin(a)
  const c = Math.cos(a)
  const t = Math.atan2(Math.abs(s), Math.abs(c)) * 32 / Math.PI
  const bend = Math.min(1, Math.max(0, (t - 6) / 6)) * Math.PI / 2
  const x = (roomRx - cornerX) * Math.min(1, t / 6) + cornerX * Math.sin(bend)
  const z = (roomRz - cornerZ) * Math.min(1, (16 - t) / 4) + cornerZ * Math.cos(bend)
  return [Math.sign(s) * x * scaleX / roomRx, Math.sign(c) * z * scaleZ / roomRz]
}

function roomNormal(a) {
  const [x, z] = roomPt(a)
  const nx = Math.sign(x) * Math.max(0, Math.abs(x) - roomRx + cornerX) / cornerX ** 2
  const nz = Math.sign(z) * Math.max(0, Math.abs(z) - roomRz + cornerZ) / cornerZ ** 2
  const len = Math.hypot(nx, nz)
  return [nx / len, nz / len]
}

function roomTangent(a) {
  const [nx, nz] = roomNormal(a)
  return [nz, -nx]
}

// Exact height of the curved glass vault above a point (x, z) along the same
// radial curve used by skylight() so pendant lamp canopies sit flush on the glass.
function vaultYAt(x, z) {
  const a = Math.atan2(x, z)
  const [rx, rz] = roomPt(a)
  const [ox, oz] = roomPt(a, oculusRx, oculusRz)
  const dist = Math.hypot(x, z)
  const rOuter = Math.hypot(rx, rz)
  const rInner = Math.hypot(ox, oz)
  if (dist <= rInner) {
    const r = dist / Math.max(.001, rInner)
    return domePeak + .52 * (1 - r * r)
  }
  const cosAng = Math.min(1, Math.max(0, (dist - rInner) / Math.max(.001, rOuter - rInner)))
  return wallHeight + (domePeak - wallHeight) * Math.sin(Math.acos(cosAng))
}

// Multi-source baked Lambert evaluation using the exact atriumLights array
// and true world-space surface normals (evaluated before normals are stripped).
function atriumShade(geometry, paint) {
  const { position, normal } = geometry.attributes
  const colors = new Float32Array(position.count * 3)
  const color = new Color(paint)
  const tint = new Color()
  const sky = new Color(0x9fbef5)
  const ground = new Color(0x6d6488)
  const amb = new Color()
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i)
    const y = position.getY(i)
    const z = position.getZ(i)
    const nx = normal.getX(i)
    const ny = normal.getY(i)
    const nz = normal.getZ(i)
    amb.lerpColors(ground, sky, .5 + .5 * ny).multiplyScalar(1.38)
    let lr = amb.r
    let lg = amb.g
    let lb = amb.b
    for (const light of atriumLights) {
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

function pottedPlant({ add }) {
  add(new CylinderGeometry(.34, .24, .58, 14), cream, 0, .29, 0)
  add(new CylinderGeometry(.35, .35, .05, 14), gold, 0, .55, 0)
  add(new CylinderGeometry(.3, .3, .02, 14), walnutDark, 0, .58, 0)
  for (let i = 0; i < 6; i++) {
    const a = i * Math.PI / 3
    const leaf = new SphereGeometry(1, 7, 5).scale(.14, i % 2 ? .48 : .66, .07)
    leaf.rotateX(i % 2 ? .72 : .34).rotateY(a)
    add(leaf, i % 2 ? "#5eb885" : "#2f7a62", .18 * Math.sin(a), i % 2 ? .88 : 1.12, .18 * Math.cos(a))
  }
}

function wallSconce({ box, add }) {
  box(walnutDark, 0, 1.85, -.05, .18, .52, .12, .04)
  add(new CylinderGeometry(.1, .1, .34, 12), amberGlow, 0, 1.85, .06)
  box(gold, 0, 2.03, .05, .16, .04, .12)
  box(gold, 0, 1.67, .05, .16, .04, .12)
}

function pendantLamp({ add }, topY, lampY, x = 0) {
  const cordLen = Math.max(.3, topY - lampY)
  add(new CylinderGeometry(.09, .09, .04, 10), slate, x, topY - .02, 0)
  add(new CylinderGeometry(.011, .011, cordLen, 6), walnutDark, x, lampY + cordLen / 2, 0)
  add(new CylinderGeometry(.1, .32, .19, 16), gold, x, lampY, 0)
  add(new SphereGeometry(.11, 10, 8), amberGlow, x, lampY - .09, 0)
}

// Bend a board or cushion around a vertical axis. A negative radius
// reverses the curve for the backs of seats facing the cinema screen.
function curvedPanel(add, radius, color, x, y, z, w, h, d) {
  const geometry = new BoxGeometry(w, h, d, Math.ceil(w * 10))
  const vertices = geometry.attributes.position
  for (let i = 0; i < vertices.count; i++) {
    const angle = (x + vertices.getX(i)) / radius
    const r = radius - z - vertices.getZ(i)
    vertices.setX(i, r * Math.sin(angle))
    vertices.setZ(i, radius - r * Math.cos(angle))
  }
  geometry.computeVertexNormals()
  add(geometry, color, 0, y, 0)
}

function loungeChair({ add, seat }) {
  seat(0, 0, Math.PI, .48, () => {
    add(new CylinderGeometry(.46, .36, .19, 16).scale(1, 1, .91), cream, 0, .35, 0)
    add(new SphereGeometry(1, 14, 7).scale(.41, .11, .35), teal, 0, .43, .05)
    for (const [r, paint, top] of [[.42, cream, 1], [.355, teal, .94]]) {
      const shell = new BoxGeometry(1, 1, .066, 24)
      const p = shell.attributes.position
      for (let i = 0; i < p.count; i++) {
        const angle = p.getX(i) * 3.8
        const height = top - .4 * Math.min(1, Math.abs(angle / 1.42) ** 2)
        const radius = r - p.getZ(i) + p.getY(i) * .06
        p.setXYZ(i, radius * Math.sin(angle), p.getY(i) < 0 ? .35 : height, -radius * Math.cos(angle))
      }
      shell.computeVertexNormals()
      add(shell, paint, 0, 0, 0)
    }
    for (const dx of [-.24, .24]) {
      for (const dz of [-.22, .22]) {
        add(new CylinderGeometry(.036, .025, .31, 6).rotateZ(dx * .6), walnut, dx, .17, dz)
      }
    }
  })
}

function canopy({ add, box }, halfWidth, height) {
  box(walnutDark, 0, height / 2, -1.055, halfWidth * 2, height, .14)
  box(walnutLit, 0, height, -.16, halfWidth * 2 + .34, .29, 2.12, .06)
  box(walnutDark, 0, height - .16, -.16, halfWidth * 2 + .22, .045, 2)
  for (const side of [-1, 1]) {
    const x = side * halfWidth
    box(walnut, x, height / 2, -.92, .18, height, .4, .05)
    const bracket = new TorusGeometry(.59, .085, 6, 12, Math.PI / 2).rotateY(Math.PI / 2)
    add(bracket, walnut, x, height - .73, -.25)
  }
  for (let x = .14 - halfWidth; x < halfWidth; x += .18) {
    box(walnut, x, height / 2, -.967, .158, height - .24, .04)
  }
}

function newsCounter({ box, add }) {
  canopy({ box, add }, 1.9, 3.12)
  box(walnut, 0, .5, .18, 3.64, 1, .92, .06)
  box(teal, 0, .48, .26, 3.38, .76, .82, .04)
  box(walnutLit, 0, 1.03, .18, 3.82, .12, 1.06, .05)
  for (const y of [.14, .82]) box("#cfad72", 0, y, .68, 3.42, .034, .03)
  for (const side of [-1, 1]) box(teal, side * 1.82, .48, .18, .028, .68, .7)

  const covers = [coral, gold, cream, "#6ec6e6", teal]
  for (let i = 0; i < 5; i++) {
    for (const row of [0, 1]) {
      const x = .84 + (i - 2) * .22
      const y = .66 + row * .25
      box(covers[(i + row) % 5], x, y, .76, .2, .27, .045)
      box(cream, x, y + .06, .79, .135, .027, .008)
    }
  }
  for (let i = 0; i < 6; i++) {
    const x = -1.37 + .036 * Math.sin(i * 4)
    box(covers[i % 5], x, 1.14 + i * .078, .32, .5, .078, .38)
    box(cream, x, 1.14 + i * .078, .513, .45, .047, .012)
  }
  box(walnut, -.54, 1.46, -.72, 2.28, .08, .42)
  for (let i = 0; i < 7; i++) {
    const height = .28 + (i % 3) * .06
    box(covers[i % 5], -.82 + i * .132, 1.5 + height / 2, -.73, .12, height, .24)
  }
  for (const sx of [-1.03, .19]) {
    box(ink, sx, 2.36, -.85, 1.18, .76, .1, .04)
    box("#92c8d0", sx, 2.36, -.79, 1.04, .62, .03)
    box(teal, sx - .22, 2.32, -.76, .44, .39, .02)
    box(gold, sx + .24, 2.47, -.76, .38, .18, .02)
    for (const y of [2.17, 2.24, 2.31]) box(cream, sx + .24, y, -.76, .38, .028, .02)
  }
  box("#b6a898", 1.35, 1.19, .13, .53, .2, .34, .035)
  box(ink, 1.35, 1.38, .04, .32, .19, .08, .025)
  // Hang counter pendant directly from the canopy underside.
  pendantLamp({ add }, 2.94, 2.34, 1.33)
}

function reelsTheater({ add, box }) {
  box("#252344", 0, 1.51, -.28, 4.4, 3.02, .22)
  for (const side of [-2.18, 2.18]) box(walnutDark, side, 1.51, -.16, .18, 3.02, .34)
  for (const side of [-1.62, 1.62]) {
    box(walnutDark, side, 1.85, -.14, .16, .48, .1, .03)
    add(new CylinderGeometry(.09, .09, .3, 10), amberGlow, side, 1.85, -.05)
  }
  box(slateLit, 0, 1.85, -.12, 2.16, 2.26, .18, .08)
  box("#161d3d", 0, 1.85, -.01, 1.92, 2, .04)
  add(new CylinderGeometry(.36, .36, .06, 3).rotateX(Math.PI / 2).rotateZ(Math.PI / 2), coral, 0, 1.85, .04)
  box(walnut, 0, .28, .18, 2.6, .42, .62, .05)
  box(walnutLit, 0, .5, .18, 2.72, .07, .68, .03)
}

function reelsSofa({ add, seat }) {
  curvedPanel(add, -4, walnutDark, 0, .16, 0, 2.92, .13, .8)
  curvedPanel(add, -4, teal, 0, .32, 0, 3, .3, .93)
  curvedPanel(add, -4, cream, 0, .74, .33, 2.94, .59, .24)
  for (const x of [-.92, 0, .92]) {
    seat(x, -.1 - .14 * x ** 2, x / 4, .5, () => {
      curvedPanel(add, -4, cream, x, .49, -.05, .914, .13, .73)
      curvedPanel(add, -4, teal, x * .96, .84, .13, .85, .5, .2)
    })
  }
  for (const x of [-1.36, 1.36]) curvedPanel(add, -4, cream, x, .61, -.02, .2, .36, .86)
}

function lettersAlcove({ add, box, seat }) {
  canopy({ add, box }, 1.49, 2.98)
  box("#d6b993", 0, .043, .26, 2.75, .015, 1.86)
  box("#b69576", 0, .054, .26, 2.61, .012, 1.72)
  for (const y of [.2, .45, .7]) {
    box(walnutLit, .87, y, .043, .34, .22, .04)
    box(gold, .87, y, .073, .12, .022, .025)
  }
  for (const [i, color] of [cream, coral, teal].entries()) {
    box(color, .7 + i * .115, 1.08, -.52, .1, .36, .28)
  }
  for (const x of [-.87, .87]) box(walnut, x, .42, -.42, .38, .84, .88, .04)
  box(walnutLit, 0, .86, -.42, 2.24, .08, .96, .04)
  box(cream, -.12, .915, -.38, .66, .025, .44, 0, .06)
  add(new CylinderGeometry(.06, .06, .02, 12), coral, .06, .93, -.32)
  add(new CylinderGeometry(.14, .16, .04, 12), gold, -.68, .92, -.52)
  add(new CylinderGeometry(.025, .025, .46, 8), gold, -.68, 1.16, -.52)
  add(new CylinderGeometry(.09, .18, .18, 12), gold, -.62, 1.42, -.48)
  add(new SphereGeometry(.07, 8, 6), amberGlow, -.62, 1.34, -.48)

  box(walnut, .58, 1.88, -.88, 1.36, 1.08, .28, .04)
  for (const row of [-.28, .2]) {
    for (const col of [-.42, 0, .42]) {
      box(walnutDark, .58 + col, 1.88 + row, -.81, .34, .34, .2)
      box(cream, .58 + col, 1.84 + row, -.69, .26, .18, .04, 0, col * .1)
    }
  }
  for (const [ex, ey] of [[-.82, 1.86], [-.34, 1.86], [-.58, 1.48]]) {
    box(cream, ex, ey, -.92, .38, .26, .04, .01)
    box(gold, ex, ey + .04, -.89, .32, .12, .02)
  }
  seat(.05, .36, 0, .48, () => {
    box(walnut, .05, .44, .36, .5, .08, .48, .03)
    box(walnutDark, .05, .74, .56, .48, .54, .08, .03)
    for (const dx of [-.18, .18]) {
      for (const dz of [-.16, .16]) {
        add(new CylinderGeometry(.028, .022, .42, 6), walnutDark, .05 + dx, .21, .36 + dz)
      }
    }
  })
}

const galleryRadius = 5
const galleryStart = -2.32
const galleryEnd = 2.32

function eventsGallery({ add }) {
  const panel = (...args) => curvedPanel(add, galleryRadius, ...args)
  panel(wallTeal, 0, .99, 0, galleryEnd - galleryStart, 1.98, .16)
  panel("#7697a3", 0, 2, 0, galleryEnd - galleryStart, .085, .22)
  for (const x of [galleryStart, -1.53, 1.53, galleryEnd]) panel(walnut, x, 1.01, 0, .15, 2.04, .28)
  panel(walnut, 0, 1.02, .11, 2.76, 1.1, .09)
  panel("#b48254", 0, 1.02, .16, 2.61, .97, .025)
  for (const [i, accent] of [walnutLit, coral, gold].entries()) {
    const x = (i - 1) * .82
    panel(cream, x, 1.02, .19, .7, .83, .025)
    panel(accent, x, 1.18, .21, .58, .28, .012)
    for (const y of [.76, .85, .94]) panel(walnutLit, x, y, .21, .54, .027, .012)
    panel(gold, x, 1.4, .21, .052, .052, .026)
  }
}

function galleryFootprints() {
  const [x, z, , , yaw] = eventsAt
  const width = (galleryEnd - galleryStart) / 5
  return Array.from({ length: 5 }, (_, i) => {
    const angle = yaw - (galleryStart + (i + .5) * width) / galleryRadius
    return [
      x + galleryRadius * (Math.sin(yaw) - Math.sin(angle)),
      z + galleryRadius * (Math.cos(yaw) - Math.cos(angle)),
      width / 2, .14, angle,
    ]
  })
}

// Circular west spawn pod centered on the teleporter, with a non-overlapping
// rounded doorway collar and a round ceiling light fixture overhead.
function entryBay(mesh) {
  const lintel = 4.55
  const front = -roomRx
  const frameIn = entryFrameIn
  const frameOut = .16
  const trim = .22
  const wallStop = front - frameIn
  const plank = "#815942"
  const jambAngle = Math.atan2(entryHalf, wallStop - entryCenterX)
  const arcSegs = 32
  const arcAngles = Array.from({ length: arcSegs + 1 }, (_, i) =>
    jambAngle + (2 * Math.PI - 2 * jambAngle) * i / arcSegs)
  const arcPt = (a, r = entryRadius) => [entryCenterX + r * Math.cos(a), r * Math.sin(a)]

  // Circular pod floor radiating from pod center to the curved wall, plus the
  // short flat throat bridging wallStop..front flush with the main room floor.
  mesh.strip(arcAngles, a => {
    const [wx, wz] = arcPt(a)
    return [
      [entryCenterX, 0, 0, "#5c6075"],
      [wx, 0, wz, "#565a6e"],
    ]
  })
  // Close the triangular fan wedge between pod center and the doorway throat.
  mesh.strip([-entryHalf, entryHalf], z => [
    [entryCenterX, 0, 0, "#5c6075"],
    [wallStop, 0, z, "#565a6e"],
  ])
  mesh.strip([-entryHalf, entryHalf], z => [
    [wallStop, 0, z, "#565a6e"],
    [front, 0, z, "#5f6377"],
  ])
  // Subtle threshold bar sitting proud of the floor seam at x = front.
  mesh.strip([-entryHalf, entryHalf], z => [
    [front - .07, .004, z, "#2a2e42"],
    [front + .07, .004, z, "#2a2e42"],
  ])

  // Continuous curved cylindrical pod wall with crisp teal lower/upper bands,
  // horizontal walnut belt, baseboard, and warm ceiling cove light.
  mesh.strip(arcAngles, a => {
    const [x, z] = arcPt(a)
    const edge = Math.min(1, Math.min(a - jambAngle, 2 * Math.PI - jambAngle - a) / .14)
    const [ix, iz] = arcPt(a, entryRadius - .1 * edge)
    return [
      [x, 0, z, slate],
      [x, .18, z, walnutDark],
      [x, .18, z, "#2f4d60"],
      [x, beltY - .14, z, "#345568"],
      [ix, beltY - .14, iz, walnutDark],
      [ix, beltY, iz, plank],
      [ix, beltY + .14, iz, walnutDark],
      [x, beltY + .14, z, "#345568"],
      [x, lintel - .14, z, "#3d6278"],
      [x, lintel, z, amberGlow],
    ]
  })

  // Flat circular pod ceiling cap at y = lintel meeting the curved wall cleanly.
  mesh.strip(arcAngles, a => {
    const [wx, wz] = arcPt(a)
    return [
      [wx, lintel, wz, "#4c5168"],
      [entryCenterX, lintel, 0, "#525770"],
    ]
  })
  mesh.strip([-entryHalf, entryHalf], z => [
    [wallStop, lintel, z, "#4c5168"],
    [entryCenterX, lintel, 0, "#525770"],
  ])

  // Round ceiling light fixture centered directly above the circular teleporter.
  const lightR = .62
  const lightSegs = 28
  const lightAngles = Array.from({ length: lightSegs + 1 }, (_, i) => i * 2 * Math.PI / lightSegs)
  mesh.strip(lightAngles, a => [
    [entryCenterX, lintel - .032, 0, "#fff2cf"],
    [entryCenterX + lightR * Math.cos(a), lintel - .032, lightR * Math.sin(a), amberGlow],
  ])
  mesh.strip(lightAngles, a => [
    [entryCenterX + lightR * Math.cos(a), lintel - .044, lightR * Math.sin(a), gold],
    [entryCenterX + (lightR + .08) * Math.cos(a), lintel - .044, (lightR + .08) * Math.sin(a), slate],
    [entryCenterX + (lightR + .08) * Math.cos(a), lintel - .002, (lightR + .08) * Math.sin(a), slate],
  ])

  // Solid walnut doorway collar spanning wallStop..front+frameOut with zero coplanar faces.
  const collarPts = [
    [-entryHalf, 0, -entryHalf - trim, 0],
    [-entryHalf, lintel, -entryHalf - trim, lintel + trim],
    [entryHalf, lintel, entryHalf + trim, lintel + trim],
    [entryHalf, 0, entryHalf + trim, 0],
  ]
  mesh.strip(collarPts, ([iz, iy, oz, oy]) => [
    [wallStop, iy, iz, walnut],
    [front + frameOut, iy, iz, walnut],
    [front + frameOut, oy, oz, walnut],
    [front + .008, oy, oz, walnut],
  ])
  mesh.strip(collarPts, ([iz, iy, oz, oy]) => [
    [wallStop, iy, iz, walnut],
    [wallStop, oy, oz, walnut],
  ])

  // Upper transom wall strictly above the doorway collar (lintel+trim .. wallHeight).
  const wallTint = new Color(wallTeal)
  const shade = k => wallTint.clone().multiplyScalar(k)
  mesh.strip([-entryHalf - trim, entryHalf + trim], z => [
    [front, lintel + trim, z, shade(.98)],
    [front, wallHeight - .29, z, shade(1.16)],
    [front, wallHeight - .28, z, slate],
    [front + .15, wallHeight - .13, z, slate],
    [front + .15, wallHeight - .12, z, amberGlow],
    [front, wallHeight, z, slate],
  ])
}

function buildAtriumShell(b, obstacles, glass) {
  const mesh = surface()
  const circle = Array.from({ length: ringSegments }, (_, i) => i * Math.PI * 2 / ringSegments)
  const wall = new Color(wallTeal)
  const shade = k => wall.clone().multiplyScalar(k)
  const sconcePts = sconces.map(a => roomPt(a))

  // Stop the wall and horizontal belt cleanly at the outer edge of the doorway collar
  // so no belt stubs poke inward inside the doorway opening.
  const gapWest = (entryHalf + .22) / (roomRz - cornerZ) * Math.PI / 8
  const west = -Math.PI / 2
  const perimeter = [
    west + gapWest,
    ...circle.map(a => a - Math.PI / 2).filter(a => a > west + gapWest && a < 3 * Math.PI / 2 - gapWest),
    3 * Math.PI / 2 - gapWest,
  ]

  mesh.strip(perimeter, a => {
    const [x, z] = roomPt(a)
    const [nx, nz] = roomNormal(a)
    const xi = x - nx * .15
    const zi = z - nz * .15
    const sconceBoost = sconcePts.reduce((sum, [sx, sz]) =>
      sum + .26 * Math.exp(-((x - sx) ** 2 + (z - sz) ** 2) / 4.2), 0)
    const lowWall = shade(.82 + sconceBoost)
    const midWall = shade(1.06 + sconceBoost)
    return [
      [x, 0, z, slate],
      [x, .2, z, slate],
      [x, .2, z, lowWall],
      [x, beltY - .14, z, midWall],
      [xi, beltY - .14, zi, walnutDark],
      [xi, beltY, zi, walnutLit],
      [xi, beltY + .16, zi, walnut],
      [x, beltY + .16, z, shade(.86)],
      [x, wallHeight - .29, z, shade(1.16)],
      [x, wallHeight - .28, z, slate],
      [xi, wallHeight - .13, zi, slate],
      [xi, wallHeight - .12, zi, amberGlow],
      [x, wallHeight, z, slate],
    ]
  })

  // Floor receives real-time baked shadows via shadows-atrium.png when loaded,
  // plus subtle warm/cool bounced light tint matching atriumLights.
  const hasShadowMap = Boolean(b.shadows)
  const pools = [
    [globeAt[0], globeAt[1], "#ffe1a6", .22, 11],
    [newsAt[0], newsAt[1], "#ffdc99", .18, 10],
    [sofaAt[0], sofaAt[1], "#d9c2ff", .14, 12],
    [lettersAt[0], lettersAt[1], "#ffce85", .22, 10],
  ].map(([px, pz, hex, strength, spread]) => [px, pz, new Color(hex), strength, spread])

  const baseFloor = new Color(hasShadowMap ? "#606478" : "#494b5a")
  mesh.floor(circle, a => Array.from({ length: 12 }, (_, i) => {
    const t = i / 11
    const [x, z] = roomPt(a, roomRx * t, roomRz * t)
    const paint = baseFloor.clone().multiplyScalar(1 - .22 * t ** 8)
    for (const [px, pz, tint, strength, spread] of pools) {
      const k = strength * Math.exp(-((x - px) ** 2 + (z - pz) ** 2) / spread)
      if (k > .004) paint.lerp(tint, k)
    }
    return [x, 0, z, paint]
  }))

  // Subtle recessed floor joints staggered in Y so intersections never flicker.
  for (let i = -6; i <= 6; i++) {
    const x = i * 1.75
    const t = Math.max(0, Math.abs(x) - roomRx + cornerX) / cornerX
    const extent = roomRz - cornerZ + cornerZ * Math.sqrt(1 - t ** 2) - .04
    mesh.strip([-extent, extent], z => [-.008, .008].map(w => [x + w, .002, z, "#3c3d4c"]))
  }
  for (let i = -3; i <= 3; i++) {
    const z = i * 1.75
    const t = Math.max(0, Math.abs(z) - roomRz + cornerZ) / cornerZ
    const extent = Math.min(roomRx - .06, roomRx - cornerX + cornerX * Math.sqrt(1 - t ** 2) - .04)
    mesh.strip([-extent, extent], x => [-.008, .008].map(w => [x, .003, z + w, "#3c3d4c"]))
  }

  entryBay(mesh)
  skylight(mesh, glass, circle)
  walnutBays(mesh)
  mesh.install(b, null, null, atriumFloorUV)
}

// Simplified space-glass skylight ceiling: clean perimeter soffit beam, 8
// intentional symmetric structural ribs (4 cardinal + 4 corner diagonals),
// a sleek oculus ring, and open translucent glass looking straight into space.
function skylight(mesh, glass, circle) {
  const hullDark = slate
  const hullMid = "#413a60"
  const hullLit = "#595080"
  const steps = [0, .33, .66, 1]

  // Perimeter soffit ring beam sitting flush above the amber cove strip
  // so the warm cove light glows cleanly around the ceiling rim.
  mesh.strip(circle, a => {
    const [ox, oz] = roomPt(a, roomRx + .08, roomRz + .08)
    const [ix, iz] = roomPt(a, roomRx - .22, roomRz - .22)
    return [
      [ox, wallHeight + .06, oz, hullDark],
      [ix, wallHeight + .06, iz, hullMid],
      [ix, wallHeight - .05, iz, hullLit],
      [ox, wallHeight - .05, oz, hullDark],
    ]
  }, true)

  // 8 intentional ribs aligned with N/S/E/W axes and the 4 rounded corners.
  const ribAngles = [0, 9, 16, 23, 32, 41, 48, 55].map(k => k * Math.PI / 32)
  for (const angle of ribAngles) {
    const [tx, tz] = roomTangent(angle)
    const hw = .095
    mesh.strip(steps, t => {
      const ang = t * Math.PI / 2
      const [ox, oz] = roomPt(angle,
        oculusRx + (roomRx - oculusRx) * Math.cos(ang),
        oculusRz + (roomRz - oculusRz) * Math.cos(ang))
      const y = wallHeight + (domePeak - wallHeight) * Math.sin(ang)
      return [
        [ox - tx * hw, y + .04, oz - tz * hw, hullDark],
        [ox, y - .12, oz, hullLit],
        [ox + tx * hw, y + .04, oz + tz * hw, hullDark],
      ]
    })
  }

  // Sleek rounded-rectangle oculus compression ring framing the open zenith glass.
  mesh.strip(circle, a => {
    const [ox, oz] = roomPt(a, oculusRx + .16, oculusRz + .14)
    const [ix, iz] = roomPt(a, oculusRx - .12, oculusRz - .1)
    return [
      [ox, domePeak + .08, oz, hullMid],
      [ix, domePeak + .08, iz, hullLit],
      [ix, domePeak - .1, iz, hullDark],
      [ox, domePeak - .1, oz, hullMid],
    ]
  }, true)

  // Single merged translucent glass dome across BOTH the vaulted bays and
  // the open zenith oculus so stars, nebula, and the ringed planet shine through.
  const lowGlass = new Color("#5b9fd9")
  const highGlass = new Color("#a6e2ff")
  const sheen = new Color("#e2f5ff")
  glass.strip(circle, a => {
    const streak = Math.pow(Math.max(0, Math.sin(a * 2 + .8)), 6)
    const rows = steps.map(t => {
      const ang = t * Math.PI / 2
      const [rx, rz] = roomPt(a,
        oculusRx + (roomRx - oculusRx) * Math.cos(ang),
        oculusRz + (roomRz - oculusRz) * Math.cos(ang))
      const y = wallHeight + (domePeak - wallHeight) * Math.sin(ang)
      const paint = lowGlass.clone().lerp(highGlass, t * .65).lerp(sheen, streak * .45)
      return [rx, y, rz, paint]
    })
    rows.push([0, domePeak + .52, 0, highGlass])
    return rows
  }, true)
}

function walnutBays(mesh) {
  for (const angle of [-2.06, -1.08, -.04, .71, 1.03, 2.11, 2.54, 3.14, 3.51]) {
    for (let i = -5; i <= 5; i++) {
      const a = angle + i * .014
      const [x, z] = roomPt(a)
      const [nx, nz] = roomNormal(a)
      const [tx, tz] = roomTangent(a)
      mesh.strip([angle === 3.51 ? beltY + .14 : .1, wallHeight - .29], y => [
        [x - tx * .085, y, z - tz * .085, walnutDark],
        [x - tx * .055 - nx * .085, y, z - tz * .055 - nz * .085, walnut],
        [x + tx * .06 - nx * .085, y, z + tz * .06 - nz * .085, walnut],
        [x + tx * .09 - nx * .085, y, z + tz * .09 - nz * .085, "#311e19"],
      ])
    }
  }
}

const globeAt = [-4.65, -4.96, .59, .59, 0, "circle"]
const newsAt = [5.35, -5.86, 1.97, 1.1, 0]
const reelsAt = [11.02, 0, 2.26, .51, -Math.PI / 2]
const sofaAt = [8.65, 0, 1.49, .5, -Math.PI / 2]
const lettersAt = [5.4, 5.91, 1.57, 1.1, Math.PI]
const eventsAt = [-4.65, 6.1, 2.22, .15, Math.PI]
const sconces = [-2.06, -1.08, -.04, 1.03, 2.11, Math.PI]

// Soft contact shadows over raised rugs where the floor map is hidden underneath.
function rugShadows(b, obstacles) {
  const shadows = surface()
  const circle = Array.from({ length: 24 }, (_, i) => i * Math.PI / 12)
  for (const footprint of obstacles) {
    const [x, z, w, d, yaw] = footprint
    if (d < .2 || footprint === reelsAt || footprint === newsAt || footprint === lettersAt) continue
    const c = Math.cos(yaw)
    const s = Math.sin(yaw)
    shadows.strip(circle, angle => {
      const u = Math.sin(angle)
      const v = Math.cos(angle)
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

function globeTable(tools) {
  const { add } = tools
  add(new CylinderGeometry(.28, .38, .08, 24), slate, 0, .07, 0)
  add(new CylinderGeometry(.08, .19, .36, 16), slateLit, 0, .26, 0)
  add(new CylinderGeometry(.55, .52, .055, 32), walnutLit, 0, .45, 0)
  add(new CylinderGeometry(.1, .22, .11, 16), walnut, 0, .53, 0)
  add(new TorusGeometry(.54, .018, 6, 32).rotateX(Math.PI / 2), gold, 0, .48, 0)
  atlas((geometry, paint, x, y, z) => add(geometry.rotateY(-.82), paint, x, y, z), 1.15, .48)
}

function furnishAtrium(b, batch, obstacles, copy, nav) {
  function place(action, footprint, draw) {
    obstacles.push(footprint)
    batch.furnish(action, footprint, draw)
  }
  function inlay([x, z], layers) {
    batch.furnish(null, [x, z, 0, 0, 0], ({ add }) => {
      layers.forEach(([w, d, color], i) =>
        add(new CylinderGeometry(1, 1, .006, 48).scale(w, 1, d), color, 0, .012 + i * .006, 0))
    })
  }
  function platform([x, z, , , yaw], width, depth, color) {
    batch.furnish(null, [x, z, 0, 0, yaw], ({ box }) => {
      box("#93765b", 0, .012, .43, width, .02, depth)
      box(color, 0, .025, .43, width - .12, .012, depth - .12)
    })
  }

  inlay(globeAt, [[2.52, 2.13, "#655f65"], [2.45, 2.07, "#404552"], [2.06, 1.8, "#decbb0"], [1.95, 1.71, "#4b5962"]])
  platform(lettersAt, 5.32, 3.2, walnutLit)
  platform(newsAt, 5.36, 3.1, walnutLit)
  platform(eventsAt, 5.14, 2.84, "#52525c")
  inlay([9.66, 0], [[1.82, 3.04, "#62616d"], [1.76, 2.96, "#3d4051"]])

  place("globalNews", globeAt, globeTable)
  const [gx, gz] = globeAt
  b.sign(nav?.globalNews || copy.globalNews, 0, 2.54, -1.99, 3.14, .45)
  batch.furnish(null, [gx, gz, 0, 0, 0], tools => pendantLamp(tools, vaultYAt(gx, gz), 3.56))
  for (const dx of [-1.31, 1.31]) {
    for (const dz of [-.96, .96]) {
      place(null, [gx + dx, gz + dz, .43, .43, Math.atan2(-dx, -dz)], loungeChair)
    }
  }

  place("catSpeak", newsAt, newsCounter)
  b.sign(nav?.catSpeakNews || copy.catSpeak, 0, 3.1, .918, 2.15, .33)
  place("reels", reelsAt, reelsTheater)
  b.sign(nav?.reels || copy.reels, 0, 2.96, .06, 1.6, .31)
  place(null, sofaAt, reelsSofa)
  place("letters", lettersAt, lettersAlcove)
  b.sign(nav?.letters || copy.letters, 0, 2.98, .98, 1.5, .31)
  const gallery = batch.furnish("events", eventsAt, eventsGallery)
  gallery.footprints = galleryFootprints()
  obstacles.push(...gallery.footprints)
  b.sign(nav?.events || copy.events, 0, 1.78, .18, 1.72, .27)

  for (const [px, pz] of [[-7.17, -5.65], [-2.18, -5.98], [7.75, -5.7], [9.88, 3.7], [7.63, 5.32], [-7.11, 5.35]]) {
    place(null, [px, pz, .32, .32, 0, "circle"], pottedPlant)
  }

  for (const a of sconces) {
    const [x, z] = roomPt(a)
    const [nx, nz] = roomNormal(a)
    batch.furnish(null, [x - nx * .23, z - nz * .23, 0, 0, Math.atan2(-nx, -nz)], wallSconce)
  }
  batch.furnish(null, [sofaAt[0], sofaAt[1], 0, 0, 0], tools =>
    pendantLamp(tools, vaultYAt(sofaAt[0], sofaAt[1]), 4.45))
  batch.furnish(null, [-4.65, 5.7, 0, 0, 0], tools =>
    pendantLamp(tools, vaultYAt(-4.65, 5.7), 3.65))

  // Return teleporter centered in the west spawn bay, matching the lobby Cat Speak pod pad.
  batch.furnish("lobby", [entryCenterX, 0, 1.04, 1.04, 0, "circle"], ({ add }) => {
    add(new CylinderGeometry(1.18, 1.22, .006, 32), "#2c3148", 0, .003, 0)
    floorTeleporter({
      add: (geometry, paint, px, py, pz) => add(geometry, paint, px, py + .006, pz),
    })
  })
}

export async function loadAssets() {
  const shadows = await new TextureLoader().loadAsync(atriumShadows)
  shadows.colorSpace = SRGBColorSpace
  return { shadows }
}

export function build({ copy, nav, shadows = null }) {
  const b = createBuilder({ sky: "#0b1128", compact: true, baked: true })
  b.shadows = shadows
  spaceBackdrop(b, { planetCenter: [104, 62, -16], planetRadius: 20 })
  const glass = surface()
  const lamp = [0, 8.2, 0]
  const batch = furnitureBatch(b, lamp, atriumShade)
  const obstacles = []
  furnishAtrium(b, batch, obstacles, copy, nav)
  batch.flush()
  buildAtriumShell(b, obstacles, glass)
  rugShadows(b, obstacles)
  const glassMesh = glass.install(b, null, {
    transparent: true, opacity: .16, depthWrite: false, side: DoubleSide,
  })
  glassMesh.renderOrder = 1

  const world = b.finish()
  const plan = {
    spawn,
    pitch: -.015,
    yaw: -Math.PI / 2,
    bounds: [entryBack, roomRx, -roomRz, roomRz],
    lamp,
    inside,
    obstacles,
    stools: [],
  }

  return { ...world, plan }
}

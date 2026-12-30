import {
  Color, DoubleSide, Float32BufferAttribute, MeshBasicMaterial,
  PlaneGeometry, Shape, ShapeGeometry, SphereGeometry, Vector3,
} from "three"
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js"
import { bridgeAndBulkhead, ceiling, podAccentColors, podExteriorHull, surface } from "./architecture"
import { floorUV } from "../core/lighting"
import { bridgeLen, halfOpening, podCenter, radius, sweep } from "./loungePlan"

// Circular segment shifted outward behind the walkable glass-railed bridge.
function outline() {
  const shape = new Shape()
  shape.moveTo(-halfOpening, -bridgeLen)
  shape.absarc(0, podCenter, radius, -Math.PI / 2 - sweep, -Math.PI / 2 + sweep, false)
  shape.closePath()
  return shape
}

export function readingRoom(b, room, glass) {
  const { at, yaw } = room
  const [x, z] = at(0, 0)
  function install(geometry, material, solid = false) {
    geometry.rotateY(yaw).translate(x, 0, z)
    if (material.map) floorUV(geometry)
    b.scenery(geometry, new MeshBasicMaterial({ ...material, side: DoubleSide }), solid)
  }

  // Sweep a profile round the window with segment count scaled to arc length
  // so narrow mullions stay crisp without burning hundreds of invisible triangles.
  const panels = []
  function band(start, end, distance, low, high, bottom, top = bottom, segs) {
    const count = segs ?? Math.max(1, Math.ceil(Math.abs(end - start) / .14))
    const geometry = new PlaneGeometry(1, 1, count, 1)
    const points = geometry.attributes.position
    const colors = []
    for (let i = 0; i < points.count; i++) {
      const a = start + (end - start) * (points.getX(i) + .5)
      const upper = points.getY(i) > 0
      const height = upper ? high : low
      points.setXYZ(i, Math.sin(a) * distance, typeof height === "function" ? height(a) : height,
        podCenter - Math.cos(a) * distance)
      colors.push(...new Color(upper ? top : bottom).toArray())
    }
    geometry.setAttribute("color", new Float32BufferAttribute(colors, 3))
    panels.push(geometry)
  }

  install(new ShapeGeometry(outline(), 32).rotateX(Math.PI / 2), { map: b.shadows, color: "#433857" }, true)
  const roof = surface()
  bridgeAndBulkhead(roof, room, podAccentColors.learningResources, glass)
  ceiling(roof, room, new Color("#4f436e"), undefined, glass)
  podExteriorHull(roof, room, podAccentColors.learningResources, { windowArc: .97, glass })
  roof.install(b, room)

  // Center the low-contrast rug directly beneath the teleporter pad.
  const rug = new PlaneGeometry(1, 1, 32, 3)
  const rugPoints = rug.attributes.position
  const rugColors = []
  for (let i = 0; i < rugPoints.count; i++) {
    const a = 2 * Math.PI * rugPoints.getX(i)
    const r = rugPoints.getY(i) + .5
    rugPoints.setXYZ(i, 2.15 * r * Math.cos(a), .004, podCenter + 2.15 * r * Math.sin(a))
    const color = new Color(r > .91 ? "#8f7db8" : "#56467a")
    rugColors.push(...color.toArray())
  }
  rug.setAttribute("color", new Float32BufferAttribute(rugColors, 3))
  install(rug, { map: b.shadows, vertexColors: true })

  const wood = new Color("#4a2e45")
  const wallTop = new Color("#6d4e6d")
  const sill = "#8b6d91"
  const frame = "#2a2540"
  const light = "#ffcf94"
  // Continuous height-matched gradient so side walls, knee wall, and lintel show zero shade seam.
  const wallAt = y => wood.clone().lerp(wallTop, y / 4.6)
  for (const side of [-1, 1]) {
    band(side * .97, side * sweep, radius, 0, 4.6, wallAt(0), wallAt(4.6))
  }
  band(-.97, .97, radius, 3.75, 4.6, wallAt(3.75), wallAt(4.6))
  band(-.97, .97, radius, 0, .92, wallAt(0), wallAt(.92))
  band(-.97, .97, radius - .03, .92, 1.0, sill, "#a587ab")
  // Slender structural window mullions matching the main lobby observation bays.
  for (const ma of [-.97, -.33, .33, .97]) {
    band(ma - .014, ma + .014, radius - .04, 1.0, 3.75, frame, "#474066", 1)
  }
  band(-sweep, sweep, radius - .01, 4.38, 4.46, light)
  install(mergeGeometries(panels), { vertexColors: true }, true)

  // Real translucent viewport glass merged into the shared lobby glass mesh (0 extra draw calls).
  if (glass) {
    const lowGlass = new Color("#4f88c2")
    const topGlass = new Color("#9ad8ff")
    const segs = 16
    const angles = Array.from({ length: segs + 1 }, (_, i) => -.97 + 1.94 * i / segs)
    glass.strip(angles, a => {
      const [gx, gz] = at(Math.sin(a) * (radius - .02), podCenter - Math.cos(a) * (radius - .02))
      return [[gx, 1.0, gz, lowGlass], [gx, 3.75, gz, topGlass]]
    })
  }

  // Smooth shaded moon at deep-space orbital distance matching the ringed gas giant.
  const moonGeo = new SphereGeometry(6.8, 20, 14)
  const mPos = moonGeo.attributes.position
  const sunDir = new Vector3(.62, .45, .64).normalize()
  const lit = new Color("#e6f0ff")
  const dark = new Color("#263357")
  const mCol = []
  const work = new Color()
  for (let i = 0; i < mPos.count; i++) {
    const n = new Vector3(mPos.getX(i), mPos.getY(i), mPos.getZ(i)).normalize()
    const shade = Math.max(0, n.dot(sunDir))
    work.lerpColors(dark, lit, Math.pow(shade, .65))
    mCol.push(work.r, work.g, work.b)
  }
  moonGeo.setAttribute("color", new Float32BufferAttribute(mCol, 3))
  const [mx, mz] = at(0, podCenter - radius - 132)
  const moon = b.scenery(moonGeo, new MeshBasicMaterial({ vertexColors: true, fog: false }))
  moon.position.set(mx, 14, mz)
}

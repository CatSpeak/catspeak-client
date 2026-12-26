import {
  Color, DoubleSide, Float32BufferAttribute, MeshBasicMaterial,
  PlaneGeometry, Shape, ShapeGeometry,
} from "three"
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js"
import { ceiling, surface } from "./architecture"
import { floorUV } from "./lighting"
import { depth, halfOpening, radius, sweep } from "./loungePlan"

// Circular segment cut along the same chord as the opening in reception.
function outline() {
  const shape = new Shape()
  shape.moveTo(-halfOpening, 0)
  shape.absarc(0, -depth, radius, -Math.PI / 2 - sweep, -Math.PI / 2 + sweep, false)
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

  // Sweep a profile round the window. Changing height with the angle gives
  // the two distant silhouettes depth without a landscape outside the room.
  const panels = []
  function band(start, end, distance, low, high, bottom, top = bottom) {
    const geometry = new PlaneGeometry(1, 1, 72, 1)
    const points = geometry.attributes.position
    const colors = []
    for (let i = 0; i < points.count; i++) {
      const a = start + (end - start) * (points.getX(i) + .5)
      const upper = points.getY(i) > 0
      const height = upper ? high : low
      points.setXYZ(i, Math.sin(a) * distance, typeof height === "function" ? height(a) : height,
        -depth - Math.cos(a) * distance)
      colors.push(...new Color(upper ? top : bottom).toArray())
    }
    geometry.setAttribute("color", new Float32BufferAttribute(colors, 3))
    panels.push(geometry)
  }

  install(new ShapeGeometry(outline(), 64).rotateX(Math.PI / 2), { map: b.shadows, color: "#433857" }, true)
  const roof = surface()
  ceiling(roof, room, new Color("#4f436e"), undefined, glass)
  roof.install(b, room)

  // A low contrast rug and darkened edge below the table keep the reading
  // area distinct from the walk-through space without changing elevation.
  const rug = new PlaneGeometry(1, 1, 48, 7)
  const rugPoints = rug.attributes.position
  const rugColors = []
  for (let i = 0; i < rugPoints.count; i++) {
    const a = 2 * Math.PI * rugPoints.getX(i)
    const r = rugPoints.getY(i) + .5
    rugPoints.setXYZ(i, 2.54 * r * Math.cos(a), .012, -depth - .87 + 1.83 * r * Math.sin(a))
    const color = new Color("#56467a")
    if (r > .91) color.set("#8f7db8")
    else color.multiplyScalar(.55 + .45 * Math.min(1, r * 2.8))
    rugColors.push(...color.toArray())
  }
  rug.setAttribute("color", new Float32BufferAttribute(rugColors, 3))
  install(rug, { map: b.shadows, vertexColors: true })

  const wood = "#4a2e45"
  const light = "#ffcf94"
  for (const side of [-1, 1]) {
    band(side * .99, side * sweep, radius, 0, 4.6, wood, "#6d4e6d")
  }
  band(-.99, .99, radius, 3.75, 4.6, wood, light)
  // Deep-space panoramic window with nebula horizon bands and a soft glowing moon.
  band(-.99, .99, radius, 0, 3.75, "#2f2454", "#090e26")
  band(-.99, .99, radius - .03, 0, a => 1.45 + .42 * Math.sin(a * 5 + .4), "#2b3b70")
  band(-.99, .99, radius - .06, 0, a => .95 + .26 * Math.cos(a * 6 + 1.8), "#142744")
  band(-sweep, sweep, radius - .01, 4.38, 4.46, light)
  install(mergeGeometries(panels), { vertexColors: true }, true)
  b.origin(x, z, null, yaw)
  b.glow("ball", "#e8f3ff", -.82, 2.68, -depth - radius + .23, 1.02, 1.02, 1.02)
  for (const [sx, sy] of [[1.4, 2.9], [.5, 3.1], [-2.1, 2.2], [2.4, 2.1], [-.2, 2.3], [1.9, 3.25]]) {
    b.glow("ball", "#f4f8ff", sx, sy, -depth - radius + .22, .06, .06, .06)
  }
}

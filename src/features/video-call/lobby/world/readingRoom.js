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

export function readingRoom(b, dark, room) {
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

  install(new ShapeGeometry(outline(), 64).rotateX(Math.PI / 2), { map: b.shadows, color: dark ? "#53435e" : "#efc195" }, true)
  const roof = surface()
  ceiling(roof, room, dark, new Color(dark ? "#66537a" : "#ffce98"))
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
    const color = new Color(dark ? "#5e4e81" : "#eca08b")
    if (r > .91) color.set(dark ? "#9381bc" : "#ffd29a")
    else color.multiplyScalar(.55 + .45 * Math.min(1, r * 2.8))
    rugColors.push(...color.toArray())
  }
  rug.setAttribute("color", new Float32BufferAttribute(rugColors, 3))
  install(rug, { map: b.shadows, vertexColors: true })

  const wood = dark ? "#5a3447" : "#ac5f46"
  const light = dark ? "#fcae76" : "#ffdc98"
  for (const side of [-1, 1]) {
    band(side * .99, side * sweep, radius, 0, 4.6, wood, dark ? "#845a6c" : "#edb277")
  }
  band(-.99, .99, radius, 3.75, 4.6, wood, light)
  band(-.99, .99, radius, 0, 3.75, dark ? "#cf82a1" : "#fff1c6", dark ? "#202953" : "#4bcbdc")
  band(-.99, .99, radius - .03, 0, a => 1.65 + .36 * Math.sin(a * 6), dark ? "#625a99" : "#859dcd")
  band(-.99, .99, radius - .06, 0, a => 1.25 + .34 * Math.cos(a * 5 + 2), dark ? "#353868" : "#338d99")
  band(-sweep, sweep, radius - .01, 4.38, 4.46, light)
  install(mergeGeometries(panels), { vertexColors: true }, true)
  b.origin(x, z, null, yaw)
  b.glow("ball", dark ? "#fff0cc" : "#ffed99", -.78, 2.67, -depth - radius + .23, 1.08, 1.08, 1.08)
}

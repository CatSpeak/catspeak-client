import { BoxGeometry, Color, MeshBasicMaterial, Vector3 } from "three"
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js"
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js"
import { lighting } from "./lighting"

// One non-indexed draw per room. Keep vertex ranges to update
// only the selected object's colors, without splitting the mesh by material.
export function furnitureBatch(b, lamp, customShade) {
  const shade = customShade ?? lighting(lamp)
  const highlight = new Color("#473016")
  const parts = []
  let ranges = []
  let count = 0

  function furnish(action, footprint, draw) {
    const [x, z, , , yaw] = footprint
    const station = b.origin(x, z, action, yaw)
    let start = count
    function range(group) {
      if (group && start < count) ranges.push({ station: group, start, end: count })
      start = count
    }
    function seat(x, z, angle, height, drawSeat) {
      if (!drawSeat) return b.seat(x, z, angle, height)
      range(station)
      const group = b.seat(x, z, angle, height, drawSeat)
      range(group)
    }
    function add(geometry, paint, px, py, pz) {
      const part = geometry.index ? geometry.toNonIndexed() : geometry
      part.translate(px, py, pz).rotateY(yaw).translate(x, 0, z)
      shade(part, paint)
      count += part.attributes.position.count
      parts.push(part)
    }
    function box(color, px, py, pz, w, h, d, radius = 0, angle = 0) {
      const block = radius ? new RoundedBoxGeometry(w, h, d, 1, radius) : new BoxGeometry(w, h, d)
      add(block.rotateZ(angle), color, px, py, pz)
    }
    draw({ add, box, seat })
    if (station) {
      station.footprints = [footprint]
      range(station)
    }
    return station
  }

  function flush() {
    b.origin(0, 0)
    const geometry = mergeGeometries(parts)
    const { position, color } = geometry.attributes
    b.scenery(geometry, new MeshBasicMaterial({ vertexColors: true }), true)
    const objects = ranges
    const point = new Vector3()
    const paint = new Color()
    for (const { station, start, end } of objects) {
      for (let i = start; i < end; i++) {
        station.bounds.expandByPoint(point.fromBufferAttribute(position, i))
      }
      station.parts.push({
        position, start, end,
        tint(active) {
          for (let i = start; i < end; i++) {
            paint.fromBufferAttribute(color, i)
            if (active) paint.add(highlight)
            else paint.sub(highlight)
            color.setXYZ(i, paint.r, paint.g, paint.b)
          }
          color.addUpdateRange(start * 3, (end - start) * 3)
          color.needsUpdate = true
        },
      })
    }
    parts.length = 0
    ranges = []
    count = 0
  }
  return { furnish, flush }
}

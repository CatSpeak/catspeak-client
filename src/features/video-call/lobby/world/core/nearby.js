import { Box3, Ray, Vector3 } from "three"

const reach = 1.5
const ray = new Ray()
const box = new Box3()
const hit = new Vector3()
const a = new Vector3()
const b = new Vector3()
const c = new Vector3()

function inReach({ footprints, bounds }, { x, z }) {
  if (!footprints) {
    const { min, max } = bounds
    return Math.hypot(Math.max(min.x - x, x - max.x, 0), Math.max(min.z - z, z - max.z, 0)) <= reach
  }
  for (const [cx, cz, width, depth, yaw = 0, shape] of footprints) {
    const dx = x - cx
    const dz = z - cz
    if (Math.abs(dx) > reach + width + depth || Math.abs(dz) > reach + width + depth) continue
    if (shape === "circle") return dx * dx + dz * dz <= (width + reach) ** 2
    const cos = Math.cos(yaw)
    const sin = Math.sin(yaw)
    const u = Math.abs(dx * cos - dz * sin)
    const v = Math.abs(dx * sin + dz * cos)
    if (Math.hypot(Math.max(0, u - width), Math.max(0, v - depth)) <= reach) return true
  }
  return false
}

// Only test triangles in the nearby object's existing batch ranges. The classic
// scenes have individual instance bounds, and the arch uses its two jambs.
function distanceTo(station) {
  let distance = Infinity
  for (const { position, start, end, bounds, indexArray } of station.parts) {
    if (position) {
      for (let i = start; i < end; i += 3) {
        a.fromBufferAttribute(position, indexArray ? indexArray[i] : i)
        b.fromBufferAttribute(position, indexArray ? indexArray[i + 1] : i + 1)
        c.fromBufferAttribute(position, indexArray ? indexArray[i + 2] : i + 2)
        if (ray.intersectTriangle(a, b, c, false, hit)) {
          distance = Math.min(distance, ray.origin.distanceToSquared(hit))
        }
      }
    } else if (bounds && ray.intersectBox(bounds, hit)) {
      distance = Math.min(distance, ray.origin.distanceToSquared(hit))
    }
  }
  return distance
}

export function nearby({ stations, blockers }, camera, profiles) {
  ray.origin.copy(camera.position)
  camera.getWorldDirection(ray.direction)
  let best = Infinity
  let target = null
  let closestSeat = null
  let seatDistance = Infinity
  for (const station of stations) {
    if (station.bench || !inReach(station, ray.origin)) continue
    box.copy(station.bounds)
    if (!ray.intersectBox(box.expandByScalar(.045), hit)) continue
    // Forgive small misses on the edge of a stool only when nothing else is hit.
    if (station.seat && ray.origin.distanceToSquared(hit) < seatDistance) {
      closestSeat = station
      seatDistance = ray.origin.distanceToSquared(hit)
    }
    const distance = distanceTo(station)
    if (distance < best) {
      best = distance
      target = station
    }
  }
  if (profiles) {
    for (const player of profiles) {
      if (!inReach(player, ray.origin) || !ray.intersectBox(player.bounds, hit)) continue
      const distance = ray.origin.distanceToSquared(hit)
      if (distance < best) {
        best = distance
        target = player
      }
    }
  }
  if (!target && !closestSeat) return null
  for (const blocker of blockers) {
    if (ray.intersectBox(blocker, hit) && ray.origin.distanceToSquared(hit) < (target ? best : seatDistance)) return null
  }
  if (!target) return closestSeat
  if (!target.seats) return target
  ray.at(Math.sqrt(best), hit)
  let nearest = .65
  for (const group of target.seats) {
    const { x, z, height } = group.seat
    const gap = Math.hypot(hit.x - x, hit.z - z)
    if (hit.y <= height + .1 && gap < nearest && inReach(group, ray.origin)) {
      target = group
      nearest = gap
    }
  }
  return target
}

// Rotate the player into each object's local frame before testing its footprint.
function blocker({ bounds, obstacles, inside }, x, z) {
  const [left, right, front, back] = bounds
  if (x <= left || x >= right || z <= front || z >= back) return true
  if (inside && !inside(x, z)) return true
  return obstacles.find(([cx, cz, halfWidth, halfDepth, yaw = 0, shape]) => {
    const dx = x - cx
    const dz = z - cz
    if (shape === "circle") return dx * dx + dz * dz < (halfWidth + .26) ** 2
    const cos = Math.cos(yaw)
    const sin = Math.sin(yaw)
    return Math.abs(dx * cos - dz * sin) < halfWidth + .26 &&
      Math.abs(dx * sin + dz * cos) < halfDepth + .26
  })
}

export function canStand(plan, x, z) {
  return !blocker(plan, x, z)
}

export function advance(plan, position, yaw, sideways, forward, distance) {
  const scale = distance / Math.max(1, Math.hypot(sideways, forward))
  const x = position.x + (Math.cos(yaw) * sideways - Math.sin(yaw) * forward) * scale
  const z = position.z - (Math.sin(yaw) * sideways + Math.cos(yaw) * forward) * scale
  const hit = blocker(plan, x, z)
  if (!hit) {
    position.x = x
    position.z = z
    return
  }
  if (hit === true) {
    // Exterior walls and doorway limits.
    if (canStand(plan, x, position.z)) position.x = x
    if (canStand(plan, position.x, z)) position.z = z
    return
  }
  // Slide parallel to the contacted face, even when the desk is rotated.
  const [cx, cz, width, , yawOffset = 0, shape] = hit
  const angle = shape === "circle" ? Math.atan2(position.x - cx, position.z - cz) : yawOffset
  const c = Math.cos(angle)
  const s = Math.sin(angle)
  const side = Math.abs((position.x - cx) * c - (position.z - cz) * s) >= width + .26
  const tx = side ? s : c
  const tz = side ? c : -s
  const along = (x - position.x) * tx + (z - position.z) * tz
  const nextX = position.x + tx * along
  const nextZ = position.z + tz * along
  if (canStand(plan, nextX, nextZ)) {
    position.x = nextX
    position.z = nextZ
  }
}

export const movementScale = (crouched, sprinting) => crouched ? .48 : sprinting ? 1.65 : 1

// Ballistic arc in seconds, with a 0.6 m peak and no per-frame integration error.
export function jumpHeight(seconds) {
  return Math.max(0, seconds * (3.4 - 4.905 * seconds))
}

// Animated locally from the wire ID. The head is remote-only so motion never
// rotates or bobs the first-person camera. Times are in seconds.
export function emoteMotion(id, time, weights, head) {
  if (time >= 1.6) return false
  const ramp = Math.min(1, time / .3, (1.6 - time) / .3)
  const blend = ramp * ramp * (3 - 2 * ramp)
  const phase = Math.max(0, time - .3) * Math.PI * 2
  let right = 0, left = 0, gather = 0, wave = 0
  let tilt = 0, nod = 0

  switch (id) {
    case 0: // Wave with the right forearm.
      right = 1
      wave = .35 + .65 * Math.sin(phase * 2)
      break
    case 1: // Acknowledge with one hand forward and a nod.
      right = .94
      nod = .5 - .5 * Math.cos(phase)
      break
    case 2: // Bring both hands together and pulse over the chest.
      left = right = .94 + .035 * Math.sin(phase * 2)
      gather = 1
      tilt = -.028
      break
    case 3: { // Laugh in three short beats.
      const bounce = Math.sin(phase * 3)
      left = right = .68 + .05 * bounce
      gather = .78
      nod = .45 - .55 * bounce
      break
    }
    case 4: // Three claps, opening between contacts.
      left = right = 1
      gather = .5 - .5 * Math.cos(phase * 3)
      break
    case 5: // Shrug and lean to one side.
      left = right = .87
      gather = -.85
      tilt = .075
      break
    default:
      return false
  }

  // Raise low gestures into first-person view without moving the camera.
  if (!head) {
    if (right) right = .7 + .3 * right
    if (left) left = .7 + .3 * left
  }
  // Each arm has a reach target and an elbow arc correction.
  weights[3] = right * blend
  weights[4] = 4 * weights[3] * (1 - weights[3])
  weights[8] = left * blend
  weights[9] = 4 * weights[8] * (1 - weights[8])
  weights[10] = gather * blend
  weights[11] = wave * blend
  if (head) {
    head.position.x += tilt * blend
    head.position.y -= .055 * nod * blend
    head.position.z -= .065 * nod * blend
  }
  return true
}

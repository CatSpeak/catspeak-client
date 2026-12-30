import { BufferGeometry, Color, Float32BufferAttribute, Mesh, MeshBasicMaterial } from "three"
import { emoteMotion } from "./emoteMotion"

export const paints = { blue: "#368cf2", pink: "#ff669e" }
const segments = 16

// Horizontal elliptical sections follow the proportions of the reference.
// Each row is height, half width, half depth, lateral offset.
const torso = [
  [.73, 0, 0], [.76, .18, .11], [.81, .21, .14], [.96, .205, .13],
  [1.13, .21, .15], [1.25, .245, .155], [1.34, .28, .13],
  [1.41, .215, .09], [1.45, .12, .045], [1.46, 0, 0],
]
const dress = [
  [.54, 0, 0], [.545, .34, .19], [.57, .363, .205], [.63, .345, .197],
  [.88, .245, .151], [1.13, .15, .115], [1.2, .14, .122],
  [1.31, .18, .14], [1.38, .214, .116], [1.44, .142, .07], [1.46, 0, 0],
]

// Lower dress rings drape over the lap, ending before the knees.
// Seated height and front/back edges. Keep the back aligned with the hips
// while the front extends over the thighs.
const lap = [
  [.6, -.33, .15], [.62, -.35, .18], [.8, -.36, .2],
  [.84, -.32, .19], [.89, -.13, .17],
]

// Restore the radius lost halfway through a linear blend of rotated rings.
function preserveRadius(target, z, angle) {
  const half = angle / 2
  const correction = z * (1 - Math.cos(half))
  target.push(0, -correction * Math.sin(half), correction * Math.cos(half))
}

// Follow the centerline from shoulder to hand, rotating each cross-section
// with the limb. Spread the turn across the elbow instead of folding one row.
function armPose(rows, progress, remote) {
  let height = 1.37
  let depth = remote ? 0 : .17
  let previous = height
  let angle = 0
  const poses = []
  for (let i = rows.length - 1; i >= 0; i--) {
    const [y] = rows[i]
    const upper = Math.min(1, Math.max(0, (1.37 - y) / .22))
    const elbow = Math.min(1, Math.max(0, (1.12 - y) / .24))
    const next = progress * (1.63 * upper + 1.0 * elbow)
    const length = (previous - y) * (remote ? 1 : 1.15)
    height -= length * Math.cos((angle + next) / 2)
    depth -= length * Math.sin((angle + next) / 2)
    const viewOffset = remote ? 0 : .12 * upper * progress
    poses[i] = { height, depth: depth - viewOffset, sin: Math.sin(next), cos: Math.cos(next) }
    previous = y
    angle = next
  }
  return poses
}

function bodyGeometry(kind, remote) {
  const pink = kind === "pink"
  const paint = new Color(paints[kind])
  const positions = [], colors = [], indices = []
  const swing = [], left = [], right = [], reach = [], arc = [], sit = [], lift = [], kneeArc = []
  const leftReach = [], leftArc = [], gather = [], wave = []

  // Build a single indexed mesh. All poses are relative offsets, blended
  // on the GPU so walking, sitting and hand gestures can overlap.
  function loft(rows, limb, side = 0) {
    const arm = limb === "arm"
    const leg = limb === "leg"
    const raised = arm && armPose(rows, 1, remote)
    const halfway = arm && armPose(rows, .5, remote)
    for (const [row, [y, rx, rz, offset = 0]] of rows.entries()) {
      const base = positions.length / 3
      const shoulder = Math.min(1, Math.max(0, (y - .77) / .54))
      // Camera offsets keep the local chest behind the eyes and hands in view.
      const cameraDepth = arm ? -.17 + shoulder * .34 : .055 + shoulder * .115
      const center = remote ? 0 : cameraDepth
      const wrist = arm ? Math.max(0, (1.31 - y) / .61) : 0
      const foot = leg ? Math.max(0, 1 - y / .79) : 0
      for (let j = 0; j < segments; j++) {
        const angle = 2 * Math.PI * j / segments
        const dx = Math.cos(angle)
        const dz = Math.sin(angle)
        const z = dz * rz
        positions.push(side * offset + dx * rx, y, center + z)
        const light = .75 - dz * .16 - dx * .075 + y * .06
        colors.push(paint.r * light, paint.g * light, paint.b * light)
        swing.push(0, 0, side * (.19 * wrist - .26 * foot))
        left.push(0, side < 0 ? .071 * foot : 0, 0)
        right.push(0, side > 0 ? .071 * foot : 0, 0)
        // Turn the leg rings through the knee, then run the thigh above
        // the cushion. Seat height affects the hips but never lifts the feet.
        const rise = leg ? Math.min(1, y / .64) : 1
        lift.push(0, rise, 0)
        if (leg) {
          const angle = Math.min(1, Math.max(0, (y - .38) / .2)) * Math.PI / 2
          const radius = .15 - z
          const seatedY = Math.min(.54, y * .54 / .38) + radius * Math.sin(angle)
          const seatedZ = -.35 - radius * Math.cos(angle) + .4 * Math.max(0, (y - .58) / .26)
          sit.push(0, seatedY - y, seatedZ - center - z)
          preserveRadius(kneeArc, z, angle)
        } else if (pink && !arm && lap[row]) {
          const [height, front, back] = lap[row]
          sit.push(0, height - y, (front + back + dz * (back - front)) / 2 - center - z)
        } else {
          sit.push(0, -.15, remote ? .055 : 0)
        }
        if (!leg) kneeArc.push(0, 0, 0)
        if (arm) {
          const end = raised[row]
          const mid = halfway[row]
          const dy = end.height - end.sin * z - y
          const dz = end.depth + end.cos * z - center - z
          const inward = pink ? .14 : .038
          const armReach = side > 0 ? reach : leftReach
          const armArc = side > 0 ? arc : leftArc
          armReach.push(-side * inward * wrist, dy, dz)
          // Correct the midpoint of the linear blend so the elbow keeps its volume.
          armArc.push(0, mid.height - mid.sin * z - y - dy / 2,
            mid.depth + mid.cos * z - center - z - dz / 2)
          // Bend from the elbows. At full closure the hand surfaces just meet.
          const forearm = Math.min(1, Math.max(0, (1.13 - y) / .368))
          const contact = offset - inward * wrist - (pink ? .054 : .069)
          gather.push(-side * contact * forearm, 0, .09 * forearm)
          const sweep = side > 0 ? forearm : 0
          wave.push(.19 * sweep, .07 * sweep, .06 * sweep)
        } else {
          gather.push(0, 0, 0)
          wave.push(0, 0, 0)
        }
        if (!arm || side < 0) {
          reach.push(0, 0, 0)
          arc.push(0, 0, 0)
        }
        if (!arm || side > 0) {
          leftReach.push(0, 0, 0)
          leftArc.push(0, 0, 0)
        }
        if (row) {
          const a = base + j
          const b = base + (j + 1) % segments
          indices.push(a - segments, a, b, a - segments, b, b - segments)
        }
      }
    }
  }

  loft(pink ? dress : torso, "torso")
  for (const side of [-1, 1]) {
    const width = pink ? .054 : .09
    const hip = pink ? .124 : .114
    const ankle = pink ? .071 : hip
    loft([
      [0, 0, 0, ankle], [.018, width * .68, .067, ankle], [.05, width * .94, .092, ankle],
      [.09, width, .096, ankle], [.23, width, .087, ankle],
      [.38, width, .091, (hip + ankle) / 2],
      [.43, width, .095, hip], [.48, width, .1, hip], [.53, width, .102, hip],
      [.58, width, .103, hip], [.68, width, .104, hip], [.79, width, .105, hip], [.84, 0, 0, hip],
    ], "leg", side)
    const hand = pink ? .4 : .308
    const shoulder = pink ? .19 : .26
    const forearm = pink ? .054 : .069
    loft([
      [.7, 0, 0, hand], [.705, forearm * .4, .025, hand], [.72, forearm * .76, .05, hand],
      [.739, forearm * .94, forearm * .94, hand], [.762, forearm, forearm, hand],
      [.81, forearm, forearm, pink ? .38 : hand], [.88, forearm, forearm, pink ? .355 : hand],
      [.94, forearm, forearm, pink ? .335 : hand], [1, forearm, forearm, pink ? .315 : hand],
      [1.06, forearm, forearm, pink ? .295 : hand],
      [1.13, forearm, forearm, pink ? .27 : hand], [1.24, forearm, .077, pink ? .23 : hand],
      [1.31, .08, .09, shoulder + .024], [1.37, .072, .082, shoulder],
      [1.41, .055, .067, shoulder - .035], [1.435, 0, 0, shoulder - .07],
    ], "arm", side)
  }
  const geometry = new BufferGeometry()
  geometry.setIndex(indices)
  geometry.setAttribute("position", new Float32BufferAttribute(positions, 3))
  geometry.setAttribute("color", new Float32BufferAttribute(colors, 3))
  geometry.morphTargetsRelative = true
  geometry.morphAttributes.position = [
    swing, left, right, reach, arc, sit, lift, kneeArc, leftReach, leftArc, gather, wave,
  ].map(values => new Float32BufferAttribute(values, 3))
  return geometry
}

const remoteGeometries = { blue: null, pink: null }

function getRemoteGeometry(kind) {
  const key = kind === "pink" ? "pink" : "blue"
  if (!remoteGeometries[key]) {
    const geometry = bodyGeometry(key, true)
    geometry.computeBoundingSphere()
    geometry.boundingSphere.radius = Math.max(geometry.boundingSphere.radius * 1.5, 2.2)
    remoteGeometries[key] = geometry
  }
  return remoteGeometries[key]
}

export function createBody({ remote = false } = {}) {
  let kind = "blue"
  const initialGeometry = remote ? getRemoteGeometry(kind) : bodyGeometry(kind, false)
  const mesh = new Mesh(initialGeometry, new MeshBasicMaterial({ vertexColors: true }))
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)")
  let phase = 0
  let stride = 0
  let gestureTime = 1
  let reaction = null
  mesh.frustumCulled = remote

  function select(next) {
    const normalized = next === "pink" ? "pink" : "blue"
    if (normalized === kind) return
    if (!remote) mesh.geometry.dispose()
    kind = normalized
    mesh.geometry = remote ? getRemoteGeometry(kind) : bodyGeometry(kind, false)
    mesh.updateMorphTargets()
  }

  function gesture() {
    if (reduced.matches || gestureTime < 1 || reaction) return false
    gestureTime = 0
    return true
  }

  function emote(id) {
    if (reduced.matches) return
    gestureTime = 1
    reaction = { id, start: performance.now() }
  }

  function pose(distance, dt, seated = 0, seatLift = 0, head) {
    phase += distance * 3.7
    const moving = !reduced.matches && distance > 0
    stride += ((moving ? 1 : 0) - stride) * Math.min(1, dt * 16)
    if (stride < .01) stride = 0
    gestureTime = Math.min(1, gestureTime + dt / .72)
    const hands = gestureTime < 1 ? Math.sin(gestureTime * Math.PI) ** 2 : 0
    const weights = mesh.morphTargetInfluences
    weights[0] = reaction ? 0 : Math.sin(phase) * stride * (1 - hands)
    const step = Math.cos(phase) * stride
    weights[1] = Math.max(0, -step)
    weights[2] = Math.max(0, step)
    weights[3] = weights[8] = hands
    weights[4] = weights[9] = 4 * hands * (1 - hands)
    weights[10] = weights[11] = 0
    if (reaction) {
      const elapsed = (performance.now() - reaction.start) / 1000
      if (reduced.matches || !emoteMotion(reaction.id, elapsed, weights, head)) reaction = null
    }
    weights[5] = seated
    weights[6] = seatLift
    weights[7] = 4 * seated * (1 - seated)
    return (!moving && stride > 0) || gestureTime < 1 || !!reaction
  }

  return { mesh, pose, select, gesture, emote }
}

import { BufferGeometry, Color, Float32BufferAttribute, Mesh, MeshBasicMaterial } from "three"

const paints = { blue: "#368cf2", pink: "#ff669e" }
const segments = 16

// Horizontal elliptical sections follow the proportions of the reference.
// Each row is height, half width, half depth, lateral offset. The head is
// the first-person camera, so only surfaces below the eyes are needed.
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
// Each pair gives seated height and the ring's center along Z.
const lap = [[.6, -.16], [.62, -.16], [.81, -.16], [.85, -.12], [.87, .02]]

function firstPersonGeometry(kind) {
  const pink = kind === "pink"
  const paint = new Color(paints[kind])
  const positions = [], colors = [], indices = []
  const swing = [], left = [], right = [], squat = [], reach = [], arc = [], sit = [], lift = []

  // Build a single indexed mesh. All poses are relative offsets, blended
  // on the GPU so walking, crouching and hand gestures can overlap.
  function loft(rows, limb, side = 0) {
    const arm = limb === "arm"
    const leg = limb === "leg"
    for (const [row, [y, rx, rz, offset = 0]] of rows.entries()) {
      const base = positions.length / 3
      const shoulder = Math.min(1, Math.max(0, (y - .77) / .54))
      const center = arm ? -.17 + shoulder * .34 : .055 + shoulder * .115
      const wrist = arm ? Math.max(0, (1.31 - y) / .61) : 0
      const foot = leg ? Math.max(0, 1 - y / .79) : 0
      const knee = leg ? Math.max(0, 1 - Math.abs(y - .4) / .4) : 0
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
          const bend = Math.max(0, Math.min(1, (y - .39) / .25))
          const thigh = Math.max(0, (y - .48) / .36)
          const seatedY = Math.min(.69, y * 1.34) - z * bend
          const seatedZ = -.5 + .55 * thigh + z * (1 - bend)
          sit.push(0, seatedY - y, seatedZ - center - z)
        } else if (pink && !arm && lap[row]) {
          const [height, depth] = lap[row]
          sit.push(0, height - y, depth - center)
        } else {
          sit.push(0, -.15, 0)
        }
        squat.push(0, -.5 * Math.min(1, y / .79), -.31 * knee + .07 * (1 - foot - shoulder))
        // Bend at the elbow and round the path of the hands as they rise.
        const elbow = Math.max(0, 2 * wrist - 1)
        reach.push(-side * (pink ? .14 : .038) * wrist, .46 * wrist + .39 * elbow - z * wrist,
          -.47 * wrist + .084 * elbow - 2 * z * wrist)
        arc.push(0, 0, -.19 * wrist)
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
      [.09, width, .096, ankle], [.23, width, .087, ankle], [.39, width, .091, (hip + ankle) / 2],
      [.48, width, .1, hip], [.64, width, .103, hip], [.79, width, .105, hip], [.84, 0, 0, hip],
    ], "leg", side)
    const hand = pink ? .4 : .308
    const shoulder = pink ? .19 : .26
    const forearm = pink ? .054 : .069
    loft([
      [.7, 0, 0, hand], [.705, forearm * .4, .025, hand], [.72, forearm * .76, .05, hand],
      [.739, forearm * .94, forearm * .94, hand], [.762, forearm, forearm, hand],
      [.81, forearm, forearm, pink ? .38 : hand], [.99, forearm, forearm, pink ? .32 : hand],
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
  geometry.morphAttributes.position = [swing, left, right, squat, reach, arc, sit, lift].map(values => new Float32BufferAttribute(values, 3))
  return geometry
}

export function createBody() {
  let kind = "blue"
  const mesh = new Mesh(firstPersonGeometry(kind), new MeshBasicMaterial({ vertexColors: true }))
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)")
  let phase = 0
  let stride = 0
  let gestureTime = 1
  mesh.frustumCulled = false

  function select(next) {
    if (next === kind) return
    mesh.geometry.dispose()
    kind = next
    mesh.geometry = firstPersonGeometry(kind)
    mesh.updateMorphTargets()
  }

  function gesture() {
    if (!reduced.matches && gestureTime >= 1) gestureTime = 0
  }

  function pose(distance, dt, crouch = 0, seated = 0, seatLift = 0) {
    phase += distance * 3.7
    const moving = !reduced.matches && distance > 0
    stride += ((moving ? 1 : 0) - stride) * Math.min(1, dt * 16)
    if (stride < .01) stride = 0
    gestureTime = Math.min(1, gestureTime + dt / .72)
    const hands = gestureTime < 1 ? Math.sin(gestureTime * Math.PI) ** 2 : 0
    const weights = mesh.morphTargetInfluences
    weights[0] = Math.sin(phase) * stride * (1 - hands)
    const step = Math.cos(phase) * stride
    weights[1] = Math.max(0, -step)
    weights[2] = Math.max(0, step)
    weights[3] = crouch
    weights[4] = hands
    weights[5] = 4 * hands * (1 - hands)
    weights[6] = seated
    weights[7] = seatLift
    return (!moving && stride > 0) || gestureTime < 1
  }

  return { mesh, pose, select, gesture }
}

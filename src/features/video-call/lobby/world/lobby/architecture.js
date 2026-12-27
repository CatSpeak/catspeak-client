import { BufferGeometry, Color, DoubleSide, Float32BufferAttribute, MeshBasicMaterial, Vector3 } from "three"
import { floorUV } from "../core/lighting"
import { bridgeLen, depth, halfOpening, radius as podInnerRadius } from "./loungePlan"

// One vertex-painted mesh per shell. The profile can include both horizontal
// and vertical sections, so coves and door reveals need no extra draw calls.
export function surface() {
  const positions = []
  const colors = []
  const indices = []
  function strip(points, section, closed = false) {
    const first = positions.length / 3
    points.forEach((point, i) => {
      const column = section(point, i)
      const n = column.length
      column.forEach(([x, y, z, paint], j) => {
        const k = positions.length / 3
        positions.push(x, y, z)
        const color = paint.isColor ? paint : new Color(paint)
        colors.push(color.r, color.g, color.b)
        if (!j || (!i && !closed)) return
        const previous = i ? k - n : first + (points.length - 1) * n + j
        indices.push(previous - 1, previous, k, previous - 1, k, k - 1)
      })
    })
  }
  let floorStart, floorEnd
  function floor(points, section) {
    floorStart = positions.length / 3
    strip(points, section, true)
    floorEnd = positions.length / 3
  }
  function install(b, room, materialProps, mapUV = floorUV) {
    const geometry = new BufferGeometry()
    geometry.setAttribute("position", new Float32BufferAttribute(positions, 3))
    geometry.setAttribute("color", new Float32BufferAttribute(colors, 3))
    geometry.setIndex(indices)
    if (room) {
      const [x, z] = room.at(0, 0)
      geometry.rotateY(room.yaw).translate(x, 0, z)
    }
    const map = floorStart === undefined ? null : b.shadows
    if (map) mapUV(geometry, floorStart, floorEnd)
    return b.scenery(geometry, new MeshBasicMaterial({
      map, side: DoubleSide, vertexColors: true, ...materialProps,
    }), !materialProps?.transparent)
  }
  return { strip, floor, install }
}

const palettes = {
  // Door, walls, floor
  learningResources: ["#ef775e"],
  exploreCourses: ["#ffad19", "#5a4a82", "#7d5b49"],
  aiTutor: ["#8962ce", "#4b3b6b", "#574180"],
  catSpeak: ["#339bc4", "#2f5675", "#32526b"],
  workspace: ["#21a397", "#2a545d", "#345966"],
  community: ["#e25d80", "#6f3e5f", "#6b435a"],
}

export function entrance(mesh, room) {
  const { width: w, halfDepth, key } = room
  const paint = new Color(palettes[key][0])
  const shade = k => paint.clone().multiplyScalar(k * .78)
  const gold = key === "exploreCourses"
  const round = key === "learningResources" ? w : gold ? .78 : 1.22
  const spring = round === w ? 2.08 : 2.45
  const height = round === w ? 3.7 : 3.35
  const arch = [[-halfOpening, 0], [-w, 0]]
  for (const side of [-1, 1]) {
    for (let i = 0; i <= 12; i++) {
      const a = Math.PI / 2 * (side < 0 ? i : 12 - i) / 12
      arch.push([side * (w - round + round * Math.cos(a)), spring + (height - spring) * Math.sin(a)])
    }
  }
  arch.push([w, 0], [halfOpening, 0])
  const vertex = (u, y, v, color) => {
    const [x, z] = room.at(u, v)
    return [x, y, z, color]
  }
  // Seat the arch header flush under the dome ring beam (headerY - .05).
  const top = 4.37
  // Smooth height-based gradient avoids any vertical seam between pillars and arch header.
  const faceShade = y => shade(.76 + .16 * (y / top))
  const backShade = y => shade(.52 + .18 * (y / top))
  // Face, rounded lip, shaded soffit, dark hull collar, inner wall.
  const hull = new Color("#2b2540")
  mesh.strip(arch, ([u, y]) => [
    vertex(u, top, halfDepth, faceShade(top)),
    vertex(u, y, halfDepth, faceShade(y)),
    vertex(u, y, halfDepth - .06, shade(.55)),
    vertex(u, y, -halfDepth + .1, y ? hull : shade(.32)),
    vertex(u, y, -halfDepth, backShade(y)),
    vertex(u, top, -halfDepth, backShade(top)),
  ])
  for (const x of [-halfOpening, halfOpening]) {
    mesh.strip([halfDepth, -halfDepth], v => [vertex(x, 0, v, shade(.48)), vertex(x, top, v, shade(.68))])
  }
}

// Bake contact shadows from the same rotated rectangles that stop movement.
export function floorColor(footprints, base) {
  const shadows = footprints.map(([x, z, w, d, yaw = 0, shape]) => {
    const c = Math.cos(yaw)
    const s = Math.sin(yaw)
    return (px, pz) => {
      const u = Math.abs((px - x) * c - (pz - z) * s)
      const v = Math.abs((px - x) * s + (pz - z) * c)
      const distance = shape === "circle" ? Math.max(0, Math.hypot(u, v) - w) : Math.hypot(Math.max(0, u - w), Math.max(0, v - d))
      return 1 - .32 * Math.exp(-distance * 4.5)
    }
  })
  return (x, z) => {
    const color = new Color(base)
    for (const shadow of shadows) color.multiplyScalar(shadow(x, z))
    return color
  }
}

export function roomShell(b, room, furniture, glass) {
  const mesh = surface()
  const { outline, key } = room
  const palette = palettes[key]
  const wall = new Color(palette[1])
  const floor = floorColor(furniture, palette[2])
  const accent = lampColor
  const { center } = room
  const paint = k => wall.clone().multiplyScalar(k)
  mesh.strip(outline, ({ x, y: z }) => [
    [x, 0, z, paint(.32)], [x, .16, z, paint(.55)],
    [x, .16, z, paint(.72)], [x, 3.99, z, paint(1.17)],
    [x, 4.12, z, paint(.72)], [x, 4.12, z, accent], [x, 4.19, z, accent],
    [x, 4.19, z, paint(.7)], [x, 4.6, z, paint(.43)],
  ])
  bridgeAndBulkhead(mesh, room, palette[0], glass)
  podExteriorHull(mesh, room, palette[0], { glass })
  const ring = subdivide(outline)
  mesh.floor(ring, ({ x, y: z }) => Array.from({ length: 8 }, (_, i) => {
    const u = x * i / 7
    const v = center + (z - center) * i / 7
    const edge = 1 - .28 * (i / 7) ** 12
    const threshold = .6 + .4 * Math.min(1, Math.abs(v - (-bridgeLen)) / 1.35)
    return [u, 0, v, floor(u, v).multiplyScalar(edge * threshold)]
  }))
  ceiling(mesh, room, wall, ring, glass)
  mesh.install(b, room)
}

// Shared sphere parameters for all 6 detached station pods.
export const podSphere = {
  centerY: 2.3,
  radius: 5.2,
  skylightRadius: 1.88,
  doorRadius: Math.sqrt(5.2 ** 2 - depth ** 2),
}

// Closed 6-sided axis-aligned box with clean non-twisted topology.
function solidBox(mesh, xa, xb, ya, yb, za, zb, side, top, bottom = side) {
  const [x0, x1] = xa < xb ? [xa, xb] : [xb, xa]
  const [y0, y1] = ya < yb ? [ya, yb] : [yb, ya]
  const [z0, z1] = za < zb ? [za, zb] : [zb, za]
  mesh.strip([y0, y1], y => [
    [x0, y, z0, side], [x1, y, z0, side],
    [x1, y, z1, side], [x0, y, z1, side],
    [x0, y, z0, side],
  ])
  mesh.strip([z0, z1], z => [[x0, y1, z, top], [x1, y1, z, top]])
  mesh.strip([z0, z1], z => [[x0, y0, z, bottom], [x1, y0, z, bottom]])
}

// Ray from (0, cy) at clockwise angle alpha from +Y against a closed polygon.
function rayPolygon(poly, cy, alpha) {
  const dx = Math.sin(alpha)
  const dy = Math.cos(alpha)
  let bestT = Infinity
  for (let i = 0; i < poly.length; i++) {
    const [x0, y0] = poly[i]
    const [x1, y1] = poly[(i + 1) % poly.length]
    const sx = x1 - x0
    const sy = y1 - y0
    const det = dx * sy - dy * sx
    if (Math.abs(det) < 1e-8) continue
    const rx = x0
    const ry = y0 - cy
    const t = (rx * sy - ry * sx) / det
    const s = (rx * dy - ry * dx) / det
    if (t > 0 && s >= -1e-6 && s <= 1 + 1e-6 && t < bestT) bestT = t
  }
  return [dx * bestT, cy + dy * bestT]
}

// Walkable open-air space bridge with flush glass balustrades and a circular
// airlock docking bulkhead matched exactly to the truncated sphere rim.
export function bridgeAndBulkhead(mesh, room, accentHex, glass) {
  const { width: w, halfDepth } = room
  const accent = new Color(accentHex ?? podAccentColors[room.key] ?? "#7adfd0")
  const deckDark = new Color("#1d2033")
  const deckMid = new Color("#313652")
  const beamDark = new Color("#111321")
  const wallDark = new Color("#1d223b")
  const wallMid = new Color("#2f3657")
  const wallLit = new Color("#48537d")
  const railTop = new Color("#818cb8")
  const vStart = 0
  const vEnd = -bridgeLen
  const vFront = vEnd + .22
  const rStart = -halfDepth
  const deckOuter = w + .12

  // 1. Walkable bridge deck (stops strictly before pod floor seam to prevent Z-fighting).
  mesh.strip([vStart, vEnd + .004], v => [
    [-deckOuter, -.002, v, deckDark],
    [-w + .26, -.002, v, deckMid],
    [w - .26, -.002, v, deckMid],
    [deckOuter, -.002, v, deckDark],
    [deckOuter, -.26, v, wallDark],
    [w - .42, -.42, v, beamDark],
    [-w + .42, -.42, v, beamDark],
    [-deckOuter, -.26, v, wallDark],
    [-deckOuter, -.002, v, deckDark],
  ])

  // 2. Waist-high flush railings stopping cleanly at the pod doorway front face (vFront)
  //    so they never Z-fight with the inner arch jambs.
  const lowGlass = new Color("#5ea3d9")
  const topGlass = new Color("#b8e7ff")
  const postHalfZ = .05
  const postCs = [1 / 3, 2 / 3].map(t => rStart + (vFront - rStart) * t)
  for (const side of [-1, 1]) {
    const xIn = side * w
    const xOut = side * (w + .11)
    const xMid = (xIn + xOut) * .5
    solidBox(mesh, xIn, xOut, 0, .17, vFront, rStart, wallMid, wallDark, wallDark)
    solidBox(mesh, xIn, xOut, .17, .2, vFront, rStart, accent, accent, accent)
    solidBox(mesh, xIn, xOut, .97, 1.05, vFront, rStart, wallMid, railTop, wallDark)
    for (const pv of postCs) {
      solidBox(mesh, xIn, xOut, .2, .97, pv - postHalfZ, pv + postHalfZ, wallMid, railTop, wallDark)
    }
    if (glass) {
      glass.strip([rStart, vFront], v => {
        const [gx, gz] = room.at(xMid, v)
        return [[gx, .2, gz, lowGlass], [gx, .97, gz, topGlass]]
      })
    }
  }

  // 3. Circular docking bulkhead matched to the truncated sphere rim (rDoor = 3.706 m).
  const vBack = vEnd
  const { centerY: yC, doorRadius: rDoor } = podSphere
  const spring = 2.48
  const peak = 3.55
  const sillY = -.02
  const archPoly = []
  for (let i = 0; i <= 14; i++) {
    const a = Math.PI * i / 14
    archPoly.push([w * Math.cos(a), spring + (peak - spring) * Math.sin(a)])
  }
  archPoly.push([-w, sillY], [w, sillY])

  const rawAngles = [
    ...Array.from({ length: 20 }, (_, i) => -Math.PI + 2 * Math.PI * i / 20),
    Math.atan2(-w, sillY - yC), Math.atan2(w, sillY - yC),
    Math.atan2(-w, spring - yC), Math.atan2(w, spring - yC),
  ].sort((a, b) => a - b)
  const angles = []
  for (const a of rawAngles) {
    if (!angles.length || a - angles[angles.length - 1] > .012) angles.push(a)
  }
  if (angles.length > 1 && angles[0] + 2 * Math.PI - angles[angles.length - 1] <= .012) {
    angles.pop()
  }

  const faceShade = y => wallDark.clone().lerp(wallLit, .28 + .72 * Math.max(0, Math.min(1, (y + 1.4) / 7.4)))
  const backShade = y => wallDark.clone().lerp(wallMid, .2 + .55 * Math.max(0, Math.min(1, (y + 1.4) / 7.4)))
  mesh.strip(angles, a => {
    const ox = rDoor * Math.sin(a)
    const oy = yC + rDoor * Math.cos(a)
    const [ix, iy] = rayPolygon(archPoly, yC, a)
    const trim = iy > .02 ? accent : wallDark
    return [
      [ox, oy, vBack, backShade(oy)],
      [ix, iy, vBack, backShade(iy)],
      [ix, iy, vBack + .04, trim],
      [ix, iy, vFront - .04, trim],
      [ix, iy, vFront, faceShade(iy)],
      [ox, oy, vFront, faceShade(oy)],
    ]
  }, true)

  // Outer docking collar flange bridging cleanly over the sphere-to-bulkhead seam.
  const collarScale = (rDoor + .06) / rDoor
  mesh.strip(angles, a => {
    const dx = rDoor * Math.sin(a)
    const dy = rDoor * Math.cos(a)
    const ox = dx
    const oy = yC + dy
    const cx = dx * collarScale
    const cy = yC + dy * collarScale
    return [
      [cx, cy, vBack - .07, wallDark],
      [cx, cy, vBack + .04, accent],
      [cx, cy, vFront - .03, accent],
      [cx, cy, vFront + .02, railTop],
      [ox, oy, vFront, faceShade(oy)],
    ]
  }, true)
}

const lampColor = "#ffcb90"

// The extra samples keep the light circular even along a long straight wall.
function subdivide(outline) {
  return outline.flatMap((p, i) => {
    const next = outline[(i + 1) % outline.length]
    const count = Math.max(1, Math.ceil(p.distanceTo(next) / 1))
    return Array.from({ length: count }, (_, j) => p.clone().lerp(next, j / count))
  })
}

export const podAccentColors = {
  learningResources: "#ef775e",
  exploreCourses: "#ffad19",
  aiTutor: "#9a72eb",
  catSpeak: "#33b4d4",
  workspace: "#21b3a6",
  community: "#e25d80",
}

const podKeyDir = new Vector3(-.62, .58, .53).normalize()
const podRimDir = new Vector3(.55, -.35, -.76).normalize()

// Watertight Y-axis spherical pod hull (yC = 2.3, R = 5.20), truncated cleanly
// onto the front bridge plane v = -bridgeLen (exact circle rDoor = 3.706 m),
// with an exact circular skylight crown (r = 1.88 m, y = 7.15 m) and optional
// exact latitude/longitude viewport cutout for the reading room.
export function podExteriorHull(mesh, room, accentHex, options = {}) {
  const { center, sin, cos } = room
  const { centerY: yC, radius: R, skylightRadius: rSky, doorRadius: rDoor } = podSphere
  const accent = new Color(accentHex ?? podAccentColors[room.key] ?? "#7adfd0")
  const hullDeep = new Color("#12172b")
  const hullLit = new Color("#566594")
  const hullTop = new Color("#6e7eb0")
  const rimTint = new Color("#4d699e")
  const revealDark = new Color("#1d223b")

  const shadeSphere = (u, y, v) => {
    const lx = u / R
    const ly = (y - yC) / R
    const lz = (v - center) / R
    const wx = lx * cos + lz * sin
    const wy = ly
    const wz = lz * cos - lx * sin
    const key = Math.max(0, wx * podKeyDir.x + wy * podKeyDir.y + wz * podKeyDir.z)
    const rim = Math.max(0, wx * podRimDir.x + wy * podRimDir.y + wz * podRimDir.z)
    const paint = hullDeep.clone().lerp(hullLit, .14 + .86 * Math.pow(key, .78)).lerp(rimTint, rim * .28)
    if (wy > 0) paint.lerp(hullTop, wy * .14)
    return paint
  }
  const spherePt = (y, rRow, theta) => {
    const u = rRow * Math.sin(theta)
    const v = center - rRow * Math.cos(theta)
    return [u, y, v, shadeSphere(u, y, v)]
  }
  const rowRadius = y => Math.sqrt(Math.max(0, R * R - (y - yC) ** 2))
  const rowThetaMax = rRow => (rRow <= depth ? Math.PI : Math.acos(Math.max(-1, Math.min(1, -depth / rRow))))

  const latDoor = Math.asin(rDoor / R)
  const latSky = Math.acos(rSky / R)
  const ySky = yC + R * Math.sin(latSky)
  const winArc = options.windowArc ?? 0
  const winBot = 1.0
  const winTop = 3.75

  // Uniform angular spacing along the front docking circle gives a silky-smooth circular rim.
  const baseYs = Array.from({ length: 11 }, (_, k) => yC - rDoor * Math.cos(Math.PI * k / 10))
  const ys = winArc ? baseYs.map(y => (
    Math.abs(y - 1.155) < .05 ? winBot : Math.abs(y - 3.445) < .05 ? winTop : y
  )) : baseYs

  const lerpSpan = (a, b, count) => Array.from({ length: count + 1 }, (_, i) => a + (b - a) * i / count)

  if (winArc) {
    // 3 synchronized longitude spans share exact seams at ±winArc with zero T-junctions.
    mesh.strip(ys, y => {
      const rRow = rowRadius(y)
      const tm = rowThetaMax(rRow)
      return lerpSpan(-tm, -winArc, 7).map(t => spherePt(y, rRow, t))
    })
    mesh.strip(ys, y => {
      const rRow = rowRadius(y)
      const tm = rowThetaMax(rRow)
      return lerpSpan(winArc, tm, 7).map(t => spherePt(y, rRow, t))
    })
    mesh.strip(ys.filter(y => y <= winBot + 1e-4), y => {
      const rRow = rowRadius(y)
      return lerpSpan(-winArc, winArc, 8).map(t => spherePt(y, rRow, t))
    })
    mesh.strip(ys.filter(y => y >= winTop - 1e-4), y => {
      const rRow = rowRadius(y)
      return lerpSpan(-winArc, winArc, 8).map(t => spherePt(y, rRow, t))
    })

    // Recessed bezel reveals linking the interior cylinder (r = 4.55) to the sphere exterior.
    const winThetas = lerpSpan(-winArc, winArc, 8)
    for (const [wy, rOut] of [[winBot, rowRadius(winBot)], [winTop, rowRadius(winTop)]]) {
      mesh.strip(winThetas, t => {
        const s = Math.sin(t), c = Math.cos(t)
        return [
          [podInnerRadius * s, wy, center - podInnerRadius * c, revealDark],
          [rOut * s, wy, center - rOut * c, accent],
        ]
      })
    }
    const winYs = ys.filter(y => y >= winBot - 1e-4 && y <= winTop + 1e-4)
    for (const side of [-1, 1]) {
      const t = side * winArc
      const s = Math.sin(t), c = Math.cos(t)
      mesh.strip(winYs, y => {
        const rOut = rowRadius(y)
        return [
          [podInnerRadius * s, y, center - podInnerRadius * c, revealDark],
          [rOut * s, y, center - rOut * c, accent],
        ]
      })
    }
  } else {
    mesh.strip(ys, y => {
      const rRow = rowRadius(y)
      const tm = rowThetaMax(rRow)
      return lerpSpan(-tm, tm, 20).map(t => spherePt(y, rRow, t))
    })
  }

  // Full 360° polar ring angles aligned with the middle section seam at yDoorBot / yDoorTop.
  const ringAngles = winArc
    ? [...lerpSpan(-Math.PI, -winArc, 7).slice(0, -1), ...lerpSpan(-winArc, winArc, 8).slice(0, -1), ...lerpSpan(winArc, Math.PI, 7)]
    : lerpSpan(-Math.PI, Math.PI, 20)

  // Bottom polar cap closing smoothly to the south pole (y = -2.90 m).
  const botLats = [0, .36, .72, 1].map(t => -latDoor + (latDoor - Math.PI / 2) * t)
  mesh.strip(botLats, lat => {
    const y = yC + R * Math.sin(lat)
    const rRow = R * Math.cos(lat)
    return ringAngles.map(t => spherePt(y, rRow, t))
  })

  // Top polar cap rising smoothly to the exact circular skylight aperture (r = 1.88, y = 7.148 m).
  const topLats = [latDoor, (latDoor + latSky) * .5, latSky]
  mesh.strip(topLats, lat => {
    const y = yC + R * Math.sin(lat)
    const rRow = R * Math.cos(lat)
    return ringAngles.map(t => spherePt(y, rRow, t))
  })

  // Raised circular skylight crown collar + room-accent beacon ring.
  mesh.strip(ringAngles, t => {
    const s = Math.sin(t), c = Math.cos(t)
    const pt = (r, y, col) => [r * s, y, center - r * c, col]
    return [
      pt(rSky + .02, ySky - .02, hullDeep),
      pt(rSky + .02, ySky + .12, hullLit),
      pt(rSky - .03, ySky + .15, accent),
      pt(rSky - .14, ySky + .15, accent),
      pt(rSky - .14, ySky - .12, hullDeep),
    ]
  })

  // Flush observatory glass dome capping the exterior skylight (merged into shared glass mesh).
  if (options.glass) {
    const low = new Color("#5b9fd9")
    const high = new Color("#a6e2ff")
    const glassRings = [[rSky - .12, ySky + .12, low], [rSky * .56, ySky + .42, low.clone().lerp(high, .6)], [0, ySky + .54, high]]
    options.glass.strip(ringAngles, t => {
      const s = Math.sin(t), c = Math.cos(t)
      return glassRings.map(([r, y, col]) => {
        const [gx, gz] = room.at(r * s, center - r * c)
        return [gx, y, gz, col]
      })
    })
  }
}

export function ceiling(mesh, room, wall, ring = subdivide(room.outline), glass) {
  const { center, key } = room
  const paint = k => wall.clone().multiplyScalar(k)
  const hullDark = "#2a2540"
  const hullLit = "#544b78"
  const accent = new Color(podAccentColors[key] ?? "#7adfd0")
  // Open circular skylight bezel in the room ceiling, matching the main hub dome.
  mesh.strip(ring, ({ x, y: z }) => {
    const r = Math.hypot(x, z - center)
    const point = (size, y, color) => [x * size / r, y, center + (z - center) * size / r, color]
    return [[x, 4.6, z, paint(.74)], point(1.9, 4.6, hullLit),
      point(1.86, 4.66, accent), point(1.74, 4.66, accent),
      point(1.74, 4.49, hullDark), point(1.58, 4.49, hullDark),
      point(1.58, 4.5, lampColor)]
  }, true)

  // Slender mini-dome ribs arching over the skylight opening.
  const ribRadius = 1.58
  const ribRise = .62
  for (let i = 0; i < 6; i++) {
    const angle = i * Math.PI / 3
    const sin = Math.sin(angle)
    const cos = Math.cos(angle)
    const tx = cos
    const tz = -sin
    const hw = .042
    mesh.strip([0, .5, 1], t => {
      const a = t * Math.PI / 2
      const r = ribRadius * Math.cos(a)
      const y = 4.5 + ribRise * Math.sin(a)
      const cx = r * sin
      const cz = center + r * cos
      return [
        [cx - tx * hw, y + .04, cz - tz * hw, hullDark],
        [cx, y - .03, cz, hullLit],
        [cx + tx * hw, y + .04, cz + tz * hw, hullDark],
      ]
    })
  }

  // Transform skylight glass into world coordinates so all rooms share one glass draw call.
  if (glass) {
    const low = new Color("#5b9fd9")
    const high = new Color("#a6e2ff")
    const circle = Array.from({ length: 16 }, (_, i) => i * Math.PI / 8)
    const worldPt = (u, y, v, c) => {
      const [x, z] = room.at(u, v)
      return [x, y, z, c]
    }
    glass.strip(circle, angle => {
      const sin = Math.sin(angle)
      const cos = Math.cos(angle)
      return [0, .5, 1].map(t => {
        const a = t * Math.PI / 2
        const r = ribRadius * Math.cos(a)
        const y = 4.52 + ribRise * Math.sin(a)
        return worldPt(r * sin, y, center + r * cos, low.clone().lerp(high, t))
      })
    }, true)
  }
}

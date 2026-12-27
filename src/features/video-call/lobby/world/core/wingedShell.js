import {
  BufferGeometry, Color, DoubleSide, Float32BufferAttribute, MeshBasicMaterial,
  Shape, ShapeUtils, Vector2,
} from "three"
import { surface } from "../lobby/architecture"
import { buildEntryPod } from "./roomKit"

const DEFAULT_ENTRY_HALF = 1.8
const DEFAULT_ENTRY_FRAME_IN = .12

function clamp01(v) {
  return Math.min(1, Math.max(0, v))
}

function pointInPoly(x, z, poly) {
  let inside = false
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i][0], zi = poly[i][1]
    const xj = poly[j][0], zj = poly[j][1]
    const hit = ((zi > z) !== (zj > z)) && (x < (xj - xi) * (z - zi) / ((zj - zi) || 1e-9) + xi)
    if (hit) inside = !inside
  }
  return inside
}

function distToSegment(px, pz, ax, az, bx, bz) {
  const dx = bx - ax, dz = bz - az
  const lenSq = dx * dx + dz * dz
  if (!lenSq) return Math.hypot(px - ax, pz - az)
  const t = clamp01(((px - ax) * dx + (pz - az) * dz) / lenSq)
  return Math.hypot(px - (ax + t * dx), pz - (az + t * dz))
}

function signedArea(poly) {
  let area = 0
  for (let i = 0; i < poly.length; i++) {
    const [x1, z1] = poly[i]
    const [x2, z2] = poly[(i + 1) % poly.length]
    area += x1 * z2 - x2 * z1
  }
  return area / 2
}

// Given a 2D closed polygon (any non-convex shape with outward alcove bump-outs!),
// produce exact flat-normal walls, triangulated floor & wing roofs, and an open
// central ribbed space-glass skylight dome matching the lobby theme.
export function createWingedShape({
  outline,
  entryX,
  wallHeight = 5.65,
  domePeak = 7.2,
  skylightPoly,
  oculusPoly,
  ribIndices,
  entryHalf = DEFAULT_ENTRY_HALF,
  entryFrameIn = DEFAULT_ENTRY_FRAME_IN,
}) {
  // Ensure consistent clockwise winding in (x, z) screen space (+X east, +Z south).
  const poly = signedArea(outline) < 0 ? [...outline].reverse() : outline.map(p => [p[0], p[1]])
  const minX = Math.min(...poly.map(p => p[0]))
  const maxX = Math.max(...poly.map(p => p[0]))
  const minZ = Math.min(...poly.map(p => p[1]))
  const maxZ = Math.max(...poly.map(p => p[1]))

  const entryCenterX = entryX - 2.5
  const entryRadius = Math.hypot(entryX - entryFrameIn - entryCenterX, entryHalf)
  const entryBack = entryCenterX - entryRadius
  const spawn = [entryCenterX - 1.55, 0]
  const doorGap = entryHalf + .22

  // Compute exact outward unit normal for every edge (duplicated per edge at corners for crisp 90° edges!).
  const segments = []
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i]
    const b = poly[(i + 1) % poly.length]
    const dx = b[0] - a[0], dz = b[1] - a[1]
    const len = Math.hypot(dx, dz)
    if (len < 1e-4) continue
    // Test midpoint + tiny normal offset using pointInPoly so even concave wings ALWAYS face outward!
    let nx = dz / len, nz = -dx / len
    const mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2
    if (pointInPoly(mx + nx * .08, mz + nz * .08, poly)) {
      nx = -nx
      nz = -nz
    }
    // Split west doorway segment cleanly if it spans across [-doorGap, +doorGap].
    const isWest = Math.abs(a[0] - entryX) < .06 && Math.abs(b[0] - entryX) < .06
    if (isWest) {
      const zMin = Math.min(a[1], b[1]), zMax = Math.max(a[1], b[1])
      if (zMin < -doorGap && zMax > doorGap) {
        segments.push({ a: [entryX, zMin], b: [entryX, -doorGap], nx, nz })
        segments.push({ a: [entryX, doorGap], b: [entryX, zMax], nx, nz })
        continue
      }
      if (zMin >= -doorGap - .01 && zMax <= doorGap + .01) continue
    }
    segments.push({ a, b, nx, nz })
  }

  // Exact raycast + edge clearance check so players can walk deep inside every outward wing.
  function inside(x, z) {
    const margin = .34
    const wallStop = entryX - entryFrameIn
    if (x <= wallStop && Math.hypot(x - entryCenterX, z) < entryRadius - margin) return true
    if (x > wallStop && x < entryX + 1.2 && Math.abs(z) < entryHalf - margin) return true
    if (!pointInPoly(x, z, poly)) return false
    for (const seg of segments) {
      if (distToSegment(x, z, seg.a[0], seg.a[1], seg.b[0], seg.b[1]) < margin) return false
    }
    return true
  }

  function vaultYAt(x, z) {
    // Approximate distance to outer skylight rim / oculus for pendant cord lengths.
    const a = Math.atan2(z, x)
    const dirX = Math.cos(a), dirZ = Math.sin(a)
    let rOuter = 6
    let rInner = 3
    const rayHit = ring => {
      let best = Infinity
      for (let i = 0; i < ring.length; i++) {
        const [x1, z1] = ring[i]
        const [x2, z2] = ring[(i + 1) % ring.length]
        const ex = x2 - x1, ez = z2 - z1
        const denom = dirX * ez - dirZ * ex
        if (Math.abs(denom) < 1e-6) continue
        const t = (x1 * ez - z1 * ex) / denom
        const u = (x1 * dirZ - z1 * dirX) / denom
        if (t > 0 && u >= 0 && u <= 1 && t < best) best = t
      }
      return best === Infinity ? 6 : best
    }
    rOuter = rayHit(skylightPoly)
    rInner = rayHit(oculusPoly)
    const r = Math.hypot(x, z)
    if (r <= rInner) return domePeak + .46 * (1 - (r / Math.max(.001, rInner)) ** 2)
    const cosAng = clamp01((r - rInner) / Math.max(.001, rOuter - rInner))
    return wallHeight + (domePeak - wallHeight) * Math.sin(Math.acos(cosAng))
  }

  return {
    kind: "winged",
    outlinePolygon: poly,
    skylightPoly,
    oculusPoly,
    ribIndices: ribIndices ?? Array.from({ length: 8 }, (_, i) => Math.floor(i * skylightPoly.length / 8)),
    segments,
    minX, maxX, minZ, maxZ,
    entryX, entryCenterX, entryRadius, entryHalf, entryFrameIn, entryBack,
    wallHeight, domePeak, spawn,
    bounds: [entryBack, maxX, minZ, maxZ],
    inside,
    vaultYAt,
  }
}

// Helper: rounded-rectangle stadium outline with outward north/south rectangular wings.
export function stadiumWingOutline({ rx, mainRz, wingX, wingRz, cornerX = 2.4, cornerZ = 2.0, arcSegs = 10 }) {
  const pts = []
  const cxW = -rx + cornerX
  const cxE = rx - cornerX
  const czN = -mainRz + cornerZ
  const czS = mainRz - cornerZ
  // Start at NW rounded curve end -> North wing -> NE rounded curve -> SE rounded curve -> South wing -> SW rounded curve.
  pts.push([-wingX, -mainRz])
  pts.push([-wingX, -wingRz])
  pts.push([wingX, -wingRz])
  pts.push([wingX, -mainRz])
  // NE arc (top to right)
  for (let i = 0; i <= arcSegs; i++) {
    const a = -Math.PI / 2 + (Math.PI / 2) * i / arcSegs
    pts.push([cxE + cornerX * Math.cos(a), czN + cornerZ * Math.sin(a)])
  }
  // SE arc (right to bottom)
  for (let i = 0; i <= arcSegs; i++) {
    const a = (Math.PI / 2) * i / arcSegs
    pts.push([cxE + cornerX * Math.cos(a), czS + cornerZ * Math.sin(a)])
  }
  pts.push([wingX, mainRz])
  pts.push([wingX, wingRz])
  pts.push([-wingX, wingRz])
  pts.push([-wingX, mainRz])
  // SW arc (bottom to left)
  for (let i = 0; i <= arcSegs; i++) {
    const a = Math.PI / 2 + (Math.PI / 2) * i / arcSegs
    pts.push([cxW + cornerX * Math.cos(a), czS + cornerZ * Math.sin(a)])
  }
  // NW arc (left to top)
  for (let i = 0; i <= arcSegs; i++) {
    const a = Math.PI + (Math.PI / 2) * i / arcSegs
    pts.push([cxW + cornerX * Math.cos(a), czN + cornerZ * Math.sin(a)])
  }
  return pts
}

// Helper: clean closed rounded rectangle loop for the central skylight opening.
export function stadiumSkylightLoop(rx, rz, cornerX = 2.4, cornerZ = 2.0, arcSegs = 8) {
  const pts = []
  const cxW = -rx + cornerX, cxE = rx - cornerX, czN = -rz + cornerZ, czS = rz - cornerZ
  for (let i = 0; i <= arcSegs; i++) {
    const a = -Math.PI / 2 + (Math.PI / 2) * i / arcSegs
    pts.push([cxE + cornerX * Math.cos(a), czN + cornerZ * Math.sin(a)])
  }
  for (let i = 0; i <= arcSegs; i++) {
    const a = (Math.PI / 2) * i / arcSegs
    pts.push([cxE + cornerX * Math.cos(a), czS + cornerZ * Math.sin(a)])
  }
  for (let i = 0; i <= arcSegs; i++) {
    const a = Math.PI / 2 + (Math.PI / 2) * i / arcSegs
    pts.push([cxW + cornerX * Math.cos(a), czS + cornerZ * Math.sin(a)])
  }
  for (let i = 0; i <= arcSegs; i++) {
    const a = Math.PI + (Math.PI / 2) * i / arcSegs
    pts.push([cxW + cornerX * Math.cos(a), czN + cornerZ * Math.sin(a)])
  }
  return pts
}

// Build complete vertex-colored winged room shell (walls, floor, wing roofs,
// central skylight soffit/ribs/oculus/glass, and circular west spawn pod).
export function buildWingedShell(b, shape, opts, glass) {
  const { palette, shadowBounds, pools = [], sconces = [], wingLights = [] } = opts
  const { wallHeight, domePeak, segments, outlinePolygon, skylightPoly, oculusPoly, ribIndices, entryX, entryRadius } = shape
  const { slate, wall, floor, wood, woodDark, woodLit, glow, hullMid = "#413a60", hullLit = "#595080" } = palette
  const { minX, maxX, minZ, maxZ } = shadowBounds
  const mesh = surface()
  const wallTint = new Color(wall)
  const shade = k => wallTint.clone().multiplyScalar(k)
  const beltY = 3.0

  // Match shared polygon corners by (x, z) so split west doorway jambs stay open (degree 1).
  const corners = []
  function findCorner(x, z) {
    let corner = corners.find(c => Math.hypot(c.x - x, c.z - z) < 1e-4)
    if (!corner) {
      corner = { x, z, normals: [] }
      corners.push(corner)
    }
    return corner
  }
  for (const seg of segments) {
    findCorner(seg.a[0], seg.a[1]).normals.push([seg.nx, seg.nz])
    findCorner(seg.b[0], seg.b[1]).normals.push([seg.nx, seg.nz])
  }
  function miterOffset(corner, nx, nz, d = .13) {
    if (corner.normals.length !== 2) return [corner.x - nx * d, corner.z - nz * d]
    const [[n1x, n1z], [n2x, n2z]] = corner.normals
    const mx = n1x + n2x
    const mz = n1z + n2z
    const mLen = Math.hypot(mx, mz)
    if (mLen < 1e-4) return [corner.x - nx * d, corner.z - nz * d]
    const ux = mx / mLen
    const uz = mz / mLen
    const dot = ux * n1x + uz * n1z
    const scale = Math.min(2.2, Math.max(.5, 1 / (dot || 1)))
    return [corner.x - ux * d * scale, corner.z - uz * d * scale]
  }

  // 1. Crisp flat-normal walls per edge segment with exact shared mitered belt/cove corners.
  for (const seg of segments) {
    const ca = findCorner(seg.a[0], seg.a[1])
    const cb = findCorner(seg.b[0], seg.b[1])
    const { nx, nz } = seg
    const [axi, azi] = miterOffset(ca, nx, nz)
    const [bxi, bzi] = miterOffset(cb, nx, nz)
    const isLong = Math.hypot(cb.x - ca.x, cb.z - ca.z) > .8
    const pts = isLong
      ? [[ca.x, ca.z, axi, azi], [(ca.x + cb.x) / 2, (ca.z + cb.z) / 2, (axi + bxi) / 2, (azi + bzi) / 2], [cb.x, cb.z, bxi, bzi]]
      : [[ca.x, ca.z, axi, azi], [cb.x, cb.z, bxi, bzi]]
    mesh.strip(pts, ([x, z, xi, zi]) => {
      const boost = sconces.reduce((sum, [sx, sz]) =>
        sum + .22 * Math.exp(-((x - sx) ** 2 + (z - sz) ** 2) / 4.2), 0)
      return [
        [x, 0, z, slate],
        [x, .2, z, slate],
        [x, .2, z, shade(.82 + boost)],
        [x, beltY - .14, z, shade(1.06 + boost)],
        [xi, beltY - .14, zi, woodDark],
        [xi, beltY, zi, woodLit],
        [xi, beltY + .14, zi, wood],
        [x, beltY + .14, z, shade(.86)],
        [x, wallHeight - .29, z, shade(1.16)],
        [x, wallHeight - .28, z, slate],
        [xi, wallHeight - .13, zi, slate],
        [xi, wallHeight - .12, zi, glow],
        [x, wallHeight, z, slate],
      ]
    })
  }

  // 2. Entry pod (circular west spawn bay + non-overlapping walnut collar).
  buildEntryPod(mesh, shape, palette)

  // 3. Skylight soffit beam, structural ribs, oculus ring & single merged glass dome.
  const steps = [0, .5, 1]
  const nSky = skylightPoly.length
  const skyNormals = skylightPoly.map((p, i) => {
    const prev = skylightPoly[(i - 1 + nSky) % nSky]
    const next = skylightPoly[(i + 1) % nSky]
    const dx = next[0] - prev[0], dz = next[1] - prev[1]
    const len = Math.hypot(dx, dz) || 1
    let nx = dz / len, nz = -dx / len
    if (nx * p[0] + nz * p[1] < 0) { nx = -nx; nz = -nz }
    return [nx, nz]
  })
  mesh.strip(skylightPoly, ([x, z], i) => {
    const [nx, nz] = skyNormals[i]
    return [
      [x + nx * .1, wallHeight + .06, z + nz * .1, slate],
      [x - nx * .24, wallHeight + .06, z - nz * .24, hullMid],
      [x - nx * .24, wallHeight - .05, z - nz * .24, hullLit],
      [x + nx * .1, wallHeight - .05, z + nz * .1, slate],
    ]
  }, true)

  for (const idx of ribIndices) {
    const p = skylightPoly[idx % nSky]
    const o = oculusPoly[idx % oculusPoly.length]
    const dx = p[0] - o[0], dz = p[1] - o[1]
    const len = Math.hypot(dx, dz) || 1
    const tx = -dz / len, tz = dx / len
    const hw = .09
    mesh.strip(steps, t => {
      const ang = t * Math.PI / 2
      const rx = o[0] + (p[0] - o[0]) * Math.cos(ang)
      const rz = o[1] + (p[1] - o[1]) * Math.cos(ang)
      const y = wallHeight + (domePeak - wallHeight) * Math.sin(ang)
      const depth = t === 0 ? .048 : t === 1 ? .098 : .12
      return [
        [rx - tx * hw, y + .04, rz - tz * hw, slate],
        [rx, y - depth, rz, hullLit],
        [rx + tx * hw, y + .04, rz + tz * hw, slate],
      ]
    })
  }

  mesh.strip(oculusPoly, ([cx, cz]) => {
    const len = Math.hypot(cx, cz) || 1
    const ux = cx / len, uz = cz / len
    return [
      [cx + ux * .15, domePeak + .08, cz + uz * .15, hullMid],
      [cx - ux * .11, domePeak + .08, cz - uz * .11, hullLit],
      [cx - ux * .11, domePeak - .1, cz - uz * .11, slate],
      [cx + ux * .15, domePeak - .1, cz + uz * .15, hullMid],
    ]
  }, true)

  const lowGlass = new Color("#5b9fd9")
  const highGlass = new Color("#a6e2ff")
  const sheen = new Color("#e2f5ff")
  glass.strip(skylightPoly, (p, i) => {
    const o = oculusPoly[i % oculusPoly.length]
    const streak = Math.pow(Math.max(0, Math.sin(i * .25 + .6)), 6)
    const rows = steps.map(t => {
      const ang = t * Math.PI / 2
      const rx = o[0] + (p[0] - o[0]) * Math.cos(ang)
      const rz = o[1] + (p[1] - o[1]) * Math.cos(ang)
      const y = wallHeight + (domePeak - wallHeight) * Math.sin(ang)
      return [rx, y, rz, lowGlass.clone().lerp(highGlass, t * .65).lerp(sheen, streak * .4)]
    })
    rows.push([0, domePeak + .46, 0, highGlass])
    return rows
  }, true)

  // Install walls + skylight + entry pod (white corner UV for walls/roofs, floor UV for spawn pod floor).
  mesh.install(b, null, null, (geometry, s = 0, e = 0) => {
    const { position } = geometry.attributes
    const uv = new Float32BufferAttribute(new Float32Array(position.count * 2), 2)
    for (let i = s; i < e; i++) {
      uv.setXY(i, clamp01((position.getX(i) - minX) / (maxX - minX)), clamp01(1 - (position.getZ(i) - minZ) / (maxZ - minZ)))
    }
    const index = geometry.index?.array
    if (index) {
      for (let t = 0; t < index.length; t += 3) {
        const i0 = index[t], i1 = index[t + 1], i2 = index[t + 2]
        if (Math.abs(position.getY(i0)) < .001 && Math.abs(position.getY(i1)) < .001 && Math.abs(position.getY(i2)) < .001) {
          for (const i of [i0, i1, i2]) {
            const x = position.getX(i), z = position.getZ(i)
            if (x <= entryX + .02 && Math.abs(z) <= entryRadius + .02) {
              uv.setXY(i, clamp01((x - minX) / (maxX - minX)), clamp01(1 - (z - minZ) / (maxZ - minZ)))
            }
          }
        }
      }
    }
    geometry.setAttribute("uv", uv)
  })

  // 4. Exact triangulated non-convex FLOOR mesh covering the main hall + ALL outward wings!
  const floorPts = outlinePolygon.map(([x, z]) => new Vector2(x, z))
  const floorTris = ShapeUtils.triangulateShape(floorPts, [])
  const floorPos = []
  const floorCol = []
  const floorUv = []
  const baseFloor = new Color(b.shadows ? floor : new Color(floor).multiplyScalar(.82))
  const poolData = pools.map(([px, pz, hex, strength, spread]) => [px, pz, new Color(hex), strength, spread])
  const work = new Color()
  for (const [ia, ib, ic] of floorTris) {
    for (const idx of [ia, ib, ic]) {
      const [x, z] = outlinePolygon[idx]
      floorPos.push(x, 0, z)
      work.copy(baseFloor)
      for (const [px, pz, tint, strength, spread] of poolData) {
        const k = strength * Math.exp(-((x - px) ** 2 + (z - pz) ** 2) / spread)
        if (k > .004) work.lerp(tint, k)
      }
      floorCol.push(work.r, work.g, work.b)
      floorUv.push(clamp01((x - minX) / (maxX - minX)), clamp01(1 - (z - minZ) / (maxZ - minZ)))
    }
  }
  const floorGeo = new BufferGeometry()
  floorGeo.setAttribute("position", new Float32BufferAttribute(floorPos, 3))
  floorGeo.setAttribute("color", new Float32BufferAttribute(floorCol, 3))
  floorGeo.setAttribute("uv", new Float32BufferAttribute(floorUv, 2))
  b.scenery(floorGeo, new MeshBasicMaterial({
    map: b.shadows, vertexColors: true, side: DoubleSide,
  }), true)

  // 5. Exact triangulated flat CEILING SOFFIT covering protruding wings (with open hole for the central skylight!).
  const outerShape = new Shape(outlinePolygon.map(([x, z]) => new Vector2(x, z)))
  const holePath = skylightPoly.map(([x, z]) => new Vector2(x, z))
  const roofTris = ShapeUtils.triangulateShape(outerShape.getPoints(), [holePath])
  const allRoofPts = [...outerShape.getPoints(), ...holePath]
  const roofPos = []
  const roofCol = []
  const roofPaint = new Color(slate).lerp(new Color(hullMid), .35)
  for (const [ia, ib, ic] of roofTris) {
    for (const idx of [ia, ib, ic]) {
      const p = allRoofPts[idx]
      roofPos.push(p.x, wallHeight, p.y)
      roofCol.push(roofPaint.r, roofPaint.g, roofPaint.b)
    }
  }
  // Soft emissive ceiling light panels centered inside protruding wings.
  for (const [lx, lz, lw, ld, hex = "#ffeec8"] of wingLights) {
    const c = new Color(hex)
    const y = wallHeight - .02
    const x0 = lx - lw / 2, x1 = lx + lw / 2, z0 = lz - ld / 2, z1 = lz + ld / 2
    for (const [px, pz] of [[x0, z0], [x1, z0], [x1, z1], [x0, z0], [x1, z1], [x0, z1]]) {
      roofPos.push(px, y, pz)
      roofCol.push(c.r, c.g, c.b)
    }
  }
  const roofGeo = new BufferGeometry()
  roofGeo.setAttribute("position", new Float32BufferAttribute(roofPos, 3))
  roofGeo.setAttribute("color", new Float32BufferAttribute(roofCol, 3))
  b.scenery(roofGeo, new MeshBasicMaterial({ vertexColors: true, side: DoubleSide }), true)
}

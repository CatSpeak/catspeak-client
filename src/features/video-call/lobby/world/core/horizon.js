import {
  BackSide, BufferGeometry, CanvasTexture, Color, DoubleSide,
  Float32BufferAttribute, MeshBasicMaterial, Points, PointsMaterial,
  RingGeometry, SphereGeometry, SRGBColorSpace, Vector3,
} from "three"

function seeded(index) {
  const x = Math.sin(index * 127.1 + 311.7) * 43758.5453
  return x - Math.floor(x)
}

// Vertex-colored deep-space dome with gentle nebula bands and no textures or shaders.
export function dome({ scenery }) {
  const geometry = new SphereGeometry(220, 20, 12)
  const { position } = geometry.attributes
  const horizon = new Color("#1c2448")
  const zenith = new Color("#070b1e")
  const violet = new Color("#3c265e")
  const teal = new Color("#13425c")
  const colors = []
  const work = new Color()
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i)
    const y = position.getY(i)
    const z = position.getZ(i)
    const t = Math.min(1, Math.max(0, y / 180))
    const a = Math.atan2(x, z)
    work.lerpColors(horizon, zenith, Math.sqrt(t))
    const band = Math.max(0, Math.sin(a * 2.1 + t * 3.4 - .6)) * (1 - t * .55)
    const wisp = Math.max(0, Math.cos(a * 3.0 - t * 2.8 + 1.2)) * Math.sin(t * Math.PI)
    work.lerp(violet, band * .42)
    work.lerp(teal, wisp * .35)
    colors.push(work.r, work.g, work.b)
  }
  geometry.setAttribute("color", new Float32BufferAttribute(colors, 3))
  scenery(geometry, new MeshBasicMaterial({ vertexColors: true, side: BackSide, fog: false }))
}

export function starfield({ object }, count = 420) {
  const positions = new Float32Array(count * 3)
  const colors = new Float32Array(count * 3)
  const palette = [new Color("#f6f9ff"), new Color("#b8dcff"), new Color("#ffe4b5")]
  for (let i = 0; i < count; i++) {
    const u = seeded(i * 3 + 1)
    const v = seeded(i * 3 + 2)
    const w = seeded(i * 3 + 3)
    const theta = u * Math.PI * 2
    // Bias stars slightly above the horizon where the glass dome looks out.
    const phi = Math.acos(1 - 1.32 * v)
    const r = 196 + w * 14
    positions[i * 3] = r * Math.sin(phi) * Math.sin(theta)
    positions[i * 3 + 1] = r * Math.cos(phi)
    positions[i * 3 + 2] = r * Math.sin(phi) * Math.cos(theta)
    const tint = palette[i % 3]
    const bright = .55 + .45 * seeded(i * 7 + 5)
    colors[i * 3] = tint.r * bright
    colors[i * 3 + 1] = tint.g * bright
    colors[i * 3 + 2] = tint.b * bright
  }
  const geometry = new BufferGeometry()
  geometry.setAttribute("position", new Float32BufferAttribute(positions, 3))
  geometry.setAttribute("color", new Float32BufferAttribute(colors, 3))
  const material = new PointsMaterial({ size: 1.9, sizeAttenuation: false, vertexColors: true, fog: false })
  const points = new Points(geometry, material)
  points.dispose = () => {
    geometry.dispose()
    material.dispose()
  }
  return object(points)
}

function planetTexture() {
  const canvas = document.createElement("canvas")
  canvas.width = 512
  canvas.height = 256
  const ctx = canvas.getContext("2d")
  // Equirectangular layered gas-giant cloud belts with polar darkening.
  const grad = ctx.createLinearGradient(0, 0, 0, canvas.height)
  const stops = [
    [0, "#243154"],
    [.09, "#3b507f"],
    [.18, "#6a8ec2"],
    [.24, "#b8d2ee"],
    [.30, "#7ea2d0"],
    [.37, "#d9ccb8"],
    [.43, "#e8edf5"],
    [.50, "#9abae0"],
    [.56, "#d7c9b4"],
    [.63, "#6d8fc2"],
    [.71, "#aec8e8"],
    [.79, "#4f6da3"],
    [.89, "#31426d"],
    [1, "#1e2747"],
  ]
  for (const [offset, hex] of stops) grad.addColorStop(offset, hex)
  ctx.fillStyle = grad
  ctx.fillRect(0, 0, canvas.width, canvas.height)

  // Subtle horizontal atmospheric streaks & gentle storm ovals (zero external assets).
  for (let i = 0; i < 42; i++) {
    const y = (seeded(i * 11 + 3) * .82 + .09) * canvas.height
    const h = 1 + seeded(i * 13 + 5) * 4
    ctx.fillStyle = i % 2 ? "rgba(255,248,232,0.12)" : "rgba(38,56,104,0.14)"
    ctx.fillRect(0, y, canvas.width, h)
  }
  const tex = new CanvasTexture(canvas)
  tex.colorSpace = SRGBColorSpace
  return tex
}

function ringTexture() {
  const canvas = document.createElement("canvas")
  canvas.width = 512
  canvas.height = 8
  const ctx = canvas.getContext("2d")
  ctx.clearRect(0, 0, canvas.width, canvas.height)
  for (let x = 0; x < canvas.width; x++) {
    const t = x / (canvas.width - 1)
    let alpha = 0
    if (t < .13) {
      // Faint dusty inner C-ring fading in from the edge.
      alpha = (t / .13) * .22
    } else if (t < .54) {
      // Bright icy-cream B-ring with dense concentric ringlets.
      const fine = .72 + .28 * Math.sin(t * 210) * Math.cos(t * 78)
      alpha = .86 * fine
    } else if (t < .62) {
      // Real transparent Cassini Division so stars show through.
      alpha = .06
    } else if (t < .92) {
      // Sleeker silver-blue A-ring with a narrow Encke gap.
      const encke = t > .815 && t < .84 ? .1 : 1
      const fine = .7 + .3 * Math.sin(t * 175 + 1.2)
      alpha = .66 * encke * fine
    } else {
      // Softly feathered outer dust edge.
      alpha = ((1 - t) / .08) * .4
    }
    const r = Math.round(188 + 54 * Math.sin(t * 5.2 + .4))
    const g = Math.round(200 + 36 * Math.sin(t * 4.5 + .9))
    const b = Math.round(218 + 20 * Math.cos(t * 3.8))
    ctx.fillStyle = `rgba(${r},${g},${b},${alpha.toFixed(3)})`
    ctx.fillRect(x, 0, 1, canvas.height)
  }
  const tex = new CanvasTexture(canvas)
  tex.colorSpace = SRGBColorSpace
  return tex
}

function ringedPlanet({ scenery }, planetCenter = [26, 46, -108], planetRadius = 26) {
  const center = new Vector3(...planetCenter)
  const scale = planetRadius / 26
  const sun = new Vector3(-.68, .56, .48).normalize()
  const body = new SphereGeometry(planetRadius, 32, 20)
  const pos = body.attributes.position
  const norm = body.attributes.normal
  const colors = []
  const light = new Color()
  const n = new Vector3()
  const shadow = new Color("#101730")
  const litWhite = new Color("#ffffff")
  const rimTint = new Color("#8ec8ff")
  for (let i = 0; i < pos.count; i++) {
    n.fromBufferAttribute(norm, i)
    const lit = Math.max(0, n.dot(sun))
    // Crisp terminator shading plus subtle cool atmospheric limb glow on the lit hemisphere.
    const shade = .09 + .91 * Math.pow(lit, .72)
    light.lerpColors(shadow, litWhite, shade)
    const limb = Math.pow(1 - Math.abs(n.z), 3) * lit * .28
    light.lerp(rimTint, limb)
    colors.push(light.r, light.g, light.b)
  }
  body.setAttribute("color", new Float32BufferAttribute(colors, 3))
  body.deleteAttribute("normal")
  const planetMesh = scenery(body, new MeshBasicMaterial({
    map: planetTexture(), vertexColors: true, fog: false,
  }))
  planetMesh.position.copy(center)

  const innerR = 32 * scale
  const outerR = 58 * scale
  const ring = new RingGeometry(innerR, outerR, 48, 2)
  // Override UVs so U runs radially 0 (inner edge) → 1 (outer edge) across ringTexture().
  const rPos = ring.attributes.position
  const rUv = ring.attributes.uv
  for (let i = 0; i < rPos.count; i++) {
    const dist = Math.hypot(rPos.getX(i), rPos.getY(i), rPos.getZ(i))
    const u = Math.min(1, Math.max(0, (dist - innerR) / (outerR - innerR)))
    rUv.setXY(i, u, .5)
  }
  // Sleeker grazing Saturn tilt wrapping dramatically around the planet.
  ring.rotateX(1.38)
  ring.rotateY(.18)
  ring.rotateZ(-.28)
  const rColors = []
  const dim = new Color("#1d2748")
  for (let i = 0; i < rPos.count; i++) {
    const x = rPos.getX(i)
    const z = rPos.getZ(i)
    const behind = z < 0 && x > 4 * scale ? .36 : 1
    light.lerpColors(dim, litWhite, behind)
    rColors.push(light.r, light.g, light.b)
  }
  ring.setAttribute("color", new Float32BufferAttribute(rColors, 3))
  ring.deleteAttribute("normal")
  const ringMesh = scenery(ring, new MeshBasicMaterial({
    map: ringTexture(), vertexColors: true, transparent: true,
    depthWrite: false, side: DoubleSide, fog: false,
  }))
  ringMesh.position.copy(center)
}

export function spaceBackdrop(builder, options = {}) {
  dome(builder)
  starfield(builder)
  ringedPlanet(builder, options.planetCenter, options.planetRadius)
}

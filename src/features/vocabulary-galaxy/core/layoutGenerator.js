// ============================================================================
// MILKY WAY SB(rs)bc 3D STELLAR DISTRIBUTION GENERATOR
// ============================================================================
// Generates a mathematically grounded, 3D barred spiral Milky Way (SB(rs)bc)
// for interactive vocabulary stars (100% clickable, zero unclickable dust):
// - 100% ID-deterministic: coordinates depend strictly on hashSeed(word.id)
// - Topic-agnostic & progress-agnostic: all words share the same galactic distribution
// - 24% Central Bulge & Triaxial Bar (~27° angle, boxy/peanut vertical flare)
// - 52% 4 Logarithmic Spiral Arms (13.5° pitch) + Orion Spur, 2D Freeman falloff
// - 21% Smooth 2D Freeman Exponential Disk + Spitzer sech² vertical sheet
// - 3% Oblate Stellar Halo + Gaia DR3 S-shaped outer disk warp
// - Light 3D spatial relaxation for comfortable clickability without flattening density
// ============================================================================

import {
  createRand,
  hashSeed,
  sampleExp,
  sampleGaussian,
} from "./distributions"
import { STATE_SPECTRAL_STAGES } from "./galaxyConfig"

export { createRand, hashSeed, STATE_SPECTRAL_STAGES }

const TWO_PI = Math.PI * 2

export const BASELINE_STAR_COUNT = 7000

/**
 * Computes a sub-linear spatial scale factor anchored at BASELINE_STAR_COUNT (7,000).
 * Keeps smaller lexicons cohesive without feeling empty, and gives larger lexicons
 * room to breathe without cramping.
 */
export function getGalaxyScale(n) {
  return Math.max(
    0.55,
    Math.min(1.35, Math.pow(Math.max(1, n) / BASELINE_STAR_COUNT, 0.32)),
  )
}

// ════════════════════════════════════════════════════════════════════════════
// MILKY WAY SB(rs)bc ARCHITECTURE
// ════════════════════════════════════════════════════════════════════════════
const BAR_ANGLE = (27 * Math.PI) / 180 // Central bar angle ~27°
const BAR_LENGTH = 1.05 // Semi-major scale length of central bar
const BAR_WIDTH = 0.38 // Semi-minor scale length in-plane (a:b ≈ 2.76:1)

const PITCH_ANGLE = (13.5 * Math.PI) / 180 // Milky Way spiral pitch angle
const SPIRAL_B = 1 / Math.tan(PITCH_ANGLE) // b ≈ 4.165

const R0_MAJOR_ARM = 1.05 // Major arms emerge tangentially from bar ends
const R0_MINOR_ARM = 1.15 // Minor arms emerge offset by 90°
const R_ARM_MAX = 4.8 // Outer spiral boundary
const R_DISK_SCALE = 1.55 // Freeman disk scale length
const R_WARP_START = 3.12 // 0.65 * R_max: Gaia DR3 S-warp threshold
const A_WARP = 0.28 // Outer S-warp amplitude

// ════════════════════════════════════════════════════════════════════════════
// MORGAN–KEENAN (OBAFGKM) ASTRONOMICAL SPECTRAL PALETTE
// ════════════════════════════════════════════════════════════════════════════
export const SPECTRAL_COLORS = {
  O_BLUE: [0.608, 0.69, 1.0], // #9BB0FF - Electric blue-white
  B_BLUE: [0.667, 0.749, 1.0], // #AABFFF - Deep bluish-white
  A_ICE: [0.792, 0.843, 1.0], // #CAD7FF - Crisp ice-white / pale blue
  F_WHITE: [0.973, 0.969, 1.0], // #F8F7FF - Pure warm white
  G_SOLAR: [1.0, 0.957, 0.918], // #FFF4EA - Creamy yellowish-white
  K_AMBER: [1.0, 0.824, 0.631], // #FFD2A1 - Warm amber / pale gold
  K_GOLD: [1.0, 0.839, 0.6], // #FFD699 - Golden amber
  M_CORAL: [1.0, 0.8, 0.435], // #FFCC6F - Soft coral / warm dwarf
  HII_PINK: [1.0, 0.522, 0.753], // #FF85C0 - Ionized Hydrogen H II Nebula
}

/**
 * 1. Freeman's Law (2D Disk Surface Density): p(R) ∝ R · e^{-R/R_d}
 * Exact CDF F(x) = 1 - (1 + x)e^{-x} where x = R / R_d, inverted via bounded bisection.
 * Accounts for ring area 2πR dR so inner disk isn't over-packed and outer arms remain visible.
 */
export function sampleFreemanRadius(
  rand,
  rMin = 0.0,
  rMax = R_ARM_MAX,
  rScale = R_DISK_SCALE,
) {
  const xMin = rMin / rScale
  const xMax = rMax / rScale
  const cdf = (x) => 1 - (1 + x) * Math.exp(-x)
  const cMin = cdf(xMin)
  const cMax = cdf(xMax)
  const target = cMin + rand() * (cMax - cMin)

  let lo = xMin
  let hi = xMax
  for (let i = 0; i < 16; i++) {
    const mid = 0.5 * (lo + hi)
    if (cdf(mid) < target) lo = mid
    else hi = mid
  }
  return 0.5 * (lo + hi) * rScale
}

/**
 * 2. Vertical Structure: Spitzer Isothermal Sheet (sech²) with Clamped Tails
 * Exact inverse CDF: y = (z0(r) / 2) * ln(v / (1 - v)), v in [0.04, 0.96].
 */
export function sampleSpitzerSheet(rand, r, isThick = false) {
  const zDisk = isThick ? 0.22 : 0.085
  const zBulge = 0.16
  const rBulge = 1.15
  const flaring = 1 + 0.3 * Math.pow(r / R_ARM_MAX, 2)
  const z0 = zBulge * Math.exp(-r / rBulge) + zDisk * flaring

  const v = 0.04 + rand() * 0.92
  return (z0 / 2) * Math.log(v / (1 - v))
}

/**
 * 3. Integral-Sign (m=1) Outer Galactic S-Warp
 * Beyond r > 3.12 (0.65 R_max), outer stellar disk bends into a smooth S-curve.
 */
export function applyGalacticWarp(x, y, z) {
  const R = Math.hypot(x, z)
  if (R <= R_WARP_START) return y
  const theta = Math.atan2(z, x)
  const drWarp = (R - R_WARP_START) / (R_ARM_MAX - R_WARP_START)
  const warpAmp = A_WARP * drWarp * drWarp
  return y + warpAmp * Math.sin(theta - 0.85)
}

/**
 * 4. Logarithmic Spiral Density Wave Angle with 13.5° Pitch
 * phi(r) = b * ln(r / r0), where b = 1 / tan(13.5°) ≈ 4.165.
 */
export function getRMArmAngle(r, r0 = R0_MAJOR_ARM) {
  return SPIRAL_B * Math.log(Math.max(1.0, r / r0))
}

/**
 * Samples a single star in 3D Milky Way SB(rs)bc geometry:
 * - 24% Nuclear Bulge + Triaxial Bar
 * - 52% 4 Logarithmic Spiral Arms + Orion Spur
 * - 21% Smooth 2D Freeman Exponential Disk
 * - 3% Oblate Stellar Halo
 */
function sampleMilkyWayStar(rand) {
  const gauss = () => (rand() + rand() + rand() - 1.5) / 1.5
  const modeRoll = rand()

  let x, y, z
  let isHalo = false
  let baseColor = SPECTRAL_COLORS.B_BLUE

  if (modeRoll < 0.24) {
    // 1. 24% — Nuclear Bulge + Triaxial Bar (Gamma k=2 radial profile)
    const q = -Math.log(Math.max(rand() * rand(), 1e-6)) * 0.45
    const thetaEll = rand() * TWO_PI

    const localX = q * Math.cos(thetaEll) * BAR_LENGTH
    const localZ = q * Math.sin(thetaEll) * BAR_WIDTH

    const cosA = Math.cos(BAR_ANGLE)
    const sinA = Math.sin(BAR_ANGLE)
    x = localX * cosA - localZ * sinA
    z = localX * sinA + localZ * cosA

    // Edge-on boxy/peanut vertical flare
    const flareArg = Math.PI * Math.min(1.0, Math.abs(localX) / 1.4)
    const peanutFactor = 1.0 + 0.45 * Math.pow(Math.sin(flareArg), 2)
    y = sampleSpitzerSheet(rand, Math.hypot(localX, localZ), false) * 0.95 * peanutFactor

    // Prevent origin stacking at (0, 0, 0)
    if (Math.hypot(x, z) < 0.045) {
      const jAng = rand() * TWO_PI
      const jR = 0.045 + rand() * 0.04
      x = Math.cos(jAng) * jR
      z = Math.sin(jAng) * jR
    }

    const rElliptical = Math.hypot(localX / BAR_LENGTH, localZ / BAR_WIDTH)
    const coreWeight = Math.exp(-Math.pow(rElliptical / 1.15, 2))
    const cRoll = rand()
    if (coreWeight > 0.6) {
      baseColor =
        cRoll < 0.55
          ? SPECTRAL_COLORS.K_AMBER
          : cRoll < 0.85
            ? SPECTRAL_COLORS.K_GOLD
            : SPECTRAL_COLORS.G_SOLAR
    } else if (coreWeight > 0.25) {
      baseColor =
        cRoll < 0.45
          ? SPECTRAL_COLORS.K_GOLD
          : cRoll < 0.8
            ? SPECTRAL_COLORS.O_BLUE
            : cRoll < 0.9
              ? SPECTRAL_COLORS.B_BLUE
              : SPECTRAL_COLORS.HII_PINK
    } else {
      baseColor =
        cRoll < 0.65
          ? SPECTRAL_COLORS.B_BLUE
          : cRoll < 0.85
            ? SPECTRAL_COLORS.A_ICE
            : SPECTRAL_COLORS.G_SOLAR
    }
  } else if (modeRoll < 0.76) {
    // 2. 52% — 4 Spiral Arms + Orion Spur (13.5° Pitch, 2D Freeman Falloff)
    const armRoll = rand()
    let isDominantArm = false
    let isSpurArm = false
    let theta0, r0, rMax

    if (armRoll < 0.33) {
      theta0 = BAR_ANGLE
      r0 = R0_MAJOR_ARM
      rMax = R_ARM_MAX
      isDominantArm = true
    } else if (armRoll < 0.66) {
      theta0 = BAR_ANGLE + Math.PI
      r0 = R0_MAJOR_ARM
      rMax = R_ARM_MAX
      isDominantArm = true
    } else if (armRoll < 0.785) {
      theta0 = BAR_ANGLE + Math.PI * 0.5
      r0 = R0_MINOR_ARM
      rMax = R_ARM_MAX * 0.92
    } else if (armRoll < 0.91) {
      theta0 = BAR_ANGLE + Math.PI * 1.5
      r0 = R0_MINOR_ARM
      rMax = R_ARM_MAX * 0.94
    } else {
      isSpurArm = true
      theta0 = BAR_ANGLE + Math.PI * 0.25
      r0 = 1.65
      rMax = 2.85
    }

    if (isSpurArm) {
      const rad = sampleFreemanRadius(rand, r0, rMax, R_DISK_SCALE)
      const spurAngle =
        theta0 - SPIRAL_B * Math.log(Math.max(rad / r0, 1.0)) * 0.55
      const sigma = 0.24 + 0.07 * rad
      const theta = spurAngle + gauss() * (sigma / rad)
      x = rad * Math.cos(theta)
      z = rad * Math.sin(theta)
      y = sampleSpitzerSheet(rand, rad, false)
      baseColor = rand() < 0.55 ? SPECTRAL_COLORS.A_ICE : SPECTRAL_COLORS.B_BLUE
    } else {
      const rad = sampleFreemanRadius(rand, r0, rMax, R_DISK_SCALE)
      const thetaSpiral = theta0 - getRMArmAngle(rad, r0)

      const armSpread = (isDominantArm ? 0.22 : 0.28) + 0.08 * rad
      const sigmaTheta = armSpread / Math.max(0.7, rad)
      let dTheta = gauss() * sigmaTheta

      if (isDominantArm) {
        // Dust-lane compression on inner concave edge, feathered outer ridge
        dTheta = dTheta < 0 ? dTheta * 0.45 : dTheta * 1.25
      }

      const theta = thetaSpiral + dTheta
      x = rad * Math.cos(theta)
      z = rad * Math.sin(theta)
      y = sampleSpitzerSheet(rand, rad, false)

      const cRoll = rand()
      if (cRoll < 0.02) baseColor = SPECTRAL_COLORS.HII_PINK
      else if (cRoll < 0.45) baseColor = SPECTRAL_COLORS.O_BLUE
      else if (cRoll < 0.7) baseColor = SPECTRAL_COLORS.B_BLUE
      else if (cRoll < 0.85) baseColor = SPECTRAL_COLORS.A_ICE
      else baseColor = SPECTRAL_COLORS.G_SOLAR
    }
  } else if (modeRoll < 0.97) {
    // 3. 21% — Smooth 2D Freeman Exponential Disk (fills inter-arm voids)
    const rad = sampleFreemanRadius(rand, 0.45, R_ARM_MAX * 1.05, R_DISK_SCALE)
    const theta = rand() * TWO_PI
    x = rad * Math.cos(theta)
    z = rad * Math.sin(theta)
    y = sampleSpitzerSheet(rand, rad, true)

    const cRoll = rand()
    baseColor =
      cRoll < 0.55
        ? SPECTRAL_COLORS.F_WHITE
        : cRoll < 0.85
          ? SPECTRAL_COLORS.G_SOLAR
          : SPECTRAL_COLORS.A_ICE
  } else {
    // 4. 3% — Continuous Oblate Stellar Halo (r in [0.4, 6.0], denser toward core)
    isHalo = true
    const rHalo = 0.4 + Math.pow(rand(), 1.25) * 5.6
    const cosT = 2 * rand() - 1
    const sinT = Math.sqrt(Math.max(0, 1 - cosT * cosT))
    const phi = rand() * TWO_PI
    x = rHalo * sinT * Math.cos(phi)
    y = rHalo * cosT * 0.65
    z = rHalo * sinT * Math.sin(phi)

    baseColor =
      rand() < 0.6 ? SPECTRAL_COLORS.M_CORAL : SPECTRAL_COLORS.K_AMBER
  }

  return { x, y, z, starSeed: rand(), isHalo, baseColor }
}

/**
 * Light 3D Spatial-Hash relaxation pass.
 * Separates overlapping stars for comfortable clicking while preserving galactic density contrast.
 */
export function relaxStarCollisions(
  positions,
  minDist,
  iterations = 3,
  galaxyScale = 1,
) {
  const n = positions.length / 3
  if (n < 2) return

  const actualMinDist =
    minDist ??
    Math.max(0.03, Math.min(0.065, (2.8 * galaxyScale) / Math.sqrt(n)))
  const cellSize = actualMinDist
  const minDistSq = actualMinDist * actualMinDist
  const grid = new Map()

  for (let iter = 0; iter < iterations; iter++) {
    grid.clear()
    for (let i = 0; i < n; i++) {
      const ix = Math.floor(positions[i * 3] / cellSize)
      const iy = Math.floor(positions[i * 3 + 1] / cellSize)
      const iz = Math.floor(positions[i * 3 + 2] / cellSize)
      const key = `${ix},${iy},${iz}`
      let bucket = grid.get(key)
      if (!bucket) {
        bucket = []
        grid.set(key, bucket)
      }
      bucket.push(i)
    }

    for (let i = 0; i < n; i++) {
      const px = positions[i * 3]
      const py = positions[i * 3 + 1]
      const pz = positions[i * 3 + 2]

      const ix = Math.floor(px / cellSize)
      const iy = Math.floor(py / cellSize)
      const iz = Math.floor(pz / cellSize)

      for (let dx = -1; dx <= 1; dx++) {
        for (let dy = -1; dy <= 1; dy++) {
          for (let dz = -1; dz <= 1; dz++) {
            const bucket = grid.get(`${ix + dx},${iy + dy},${iz + dz}`)
            if (!bucket) continue

            for (let b = 0; b < bucket.length; b++) {
              const j = bucket[b]
              if (j <= i) continue

              let rx = positions[j * 3] - px
              const ry = (positions[j * 3 + 1] - py) * 1.6
              let rz = positions[j * 3 + 2] - pz
              const dSq = rx * rx + ry * ry + rz * rz

              if (dSq < minDistSq) {
                const dist = Math.sqrt(dSq) || 1e-4
                if (dSq < 1e-8) {
                  const angle = ((i * 2654435761) >>> 0) * 1.462918e-9
                  rx = Math.cos(angle) * 1e-4
                  rz = Math.sin(angle) * 1e-4
                }
                const push = ((actualMinDist - dist) / dist) * 0.45
                positions[i * 3] -= rx * push
                positions[i * 3 + 2] -= rz * push
                positions[j * 3] += rx * push
                positions[j * 3 + 2] += rz * push
              }
            }
          }
        }
      }
    }
  }
}

/**
 * Generates 3D spatial layout for interactive vocabulary stars.
 * Pure Milky Way distribution: independent of topics, constellations, and study progress.
 */
export function generateGalaxyLayout(words, _clusters = [], options = {}) {
  const n = words.length
  const galaxyScale = options.scale ?? getGalaxyScale(n)
  const positions = new Float32Array(n * 3)
  const colors = new Float32Array(n * 3)
  const seeds = new Float32Array(n)
  const states = new Float32Array(n)

  for (let i = 0; i < n; i++) {
    const word = words[i]
    const rand = createRand(hashSeed(word.id))

    const rawState = Number(word.aState ?? 0)
    const state = Number.isFinite(rawState) ? rawState : 0

    const star = sampleMilkyWayStar(rand)
    const y = star.isHalo
      ? star.y
      : applyGalacticWarp(star.x, star.y, star.z)

    const offset = i * 3
    positions[offset] = star.x
    positions[offset + 1] = y
    positions[offset + 2] = star.z

    colors[offset] = star.baseColor[0]
    colors[offset + 1] = star.baseColor[1]
    colors[offset + 2] = star.baseColor[2]

    states[i] = state
    seeds[i] = star.starSeed
  }

  if (galaxyScale !== 1) {
    for (let i = 0; i < positions.length; i++) {
      positions[i] *= galaxyScale
    }
  }

  relaxStarCollisions(positions, options.minDist, 3, galaxyScale)

  return {
    n,
    positions,
    colors,
    seeds,
    states,
    ids: words.map((w) => w.id),
    lineIndices: new Uint32Array(0),
    mode: "stylized",
  }
}

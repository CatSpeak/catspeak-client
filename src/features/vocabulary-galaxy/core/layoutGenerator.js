// ============================================================================
// GRAND DESIGN MILKY WAY STELLAR GENERATOR
// ============================================================================
// Generates an iconic, visually striking barred spiral Milky Way (SBbc):
// - 100% of stars are interactive vocabulary words (zero unclickable background dust)
// - 12 real Zodiac stick-figure constellations mapped to the 12 topic clusters
// - Bright, dense central bulge and elongated stellar bar (~28 deg)
// - Two dominant sweeping spiral arms + secondary arms
// - Gaia DR3 S-shaped outer disk warp
// - Fast 3D spatial collision relaxation guaranteeing minimum click separation
// - 100% ID-deterministic: every word's spatial coordinates depend strictly on hashSeed(word.id)
// NOTE: Core design pillars and mathematical baseline documented in:
//       docs/GALAXY_DESIGN_GUIDELINES.md
// NOTE: Core design pillars and mathematical baseline documented in:
//       docs/GALAXY_DESIGN_GUIDELINES.md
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

// ════════════════════════════════════════════════════════════════════════════
// MILKY WAY SB(rs)bc ARCHITECTURE (Iconic Barred Spiral Geometry)
// ════════════════════════════════════════════════════════════════════════════
const BAR_ANGLE = (27 * Math.PI) / 180 // Central bar angle ~27 deg
const BAR_LENGTH = 1.05 // Semi-major scale length of central bar
const BAR_WIDTH = 0.38 // Semi-minor scale length in-plane (a:b ≈ 2.76:1)
const BAR_HEIGHT = 0.12 // Vertical thickness scale length

const PITCH_ANGLE = (13.5 * Math.PI) / 180 // Authentic 13.5° Milky Way pitch angle
const SPIRAL_B = 1 / Math.tan(PITCH_ANGLE) // b ≈ 4.165

const R0_MAJOR_ARM = 1.05 // Major arms emerge tangentially from bar ends
const R0_MINOR_ARM = 1.15 // Minor arms emerge offset by 90 deg
const R_ARM_MAX = 4.8 // Outer spiral boundary
const R_DISK_SCALE = 1.55 // Freeman disk scale length
const R_WARP_START = 3.12 // 0.65 * R_max: Gaia DR3 S-warp threshold
const A_WARP = 0.28 // Softer outer S-warp amplitude (prevents abrupt crease)
const Z_THICK_DISK = 0.24

// 8 Iconic Milky Way Globular Clusters positioned above & below galactic plane
export const GLOBULAR_CLUSTERS = [
  { name: "M13", pos: [1.8, 1.15, -1.9] },
  { name: "Omega Centauri", pos: [-2.1, -0.95, 1.8] },
  { name: "47 Tucanae", pos: [-1.6, -1.25, -2.0] },
  { name: "M22", pos: [0.9, -0.85, 2.3] },
  { name: "M5", pos: [2.2, 1.05, 1.2] },
  { name: "M4", pos: [-0.8, 0.9, 2.1] },
  { name: "M15", pos: [-2.4, 1.1, -1.5] },
  { name: "M3", pos: [1.5, 1.3, -0.8] },
]

// ════════════════════════════════════════════════════════════════════════════
// MORGAN–KEENAN (OBAFGKM) ASTRONOMICAL SPECTRAL PALETTE
// ════════════════════════════════════════════════════════════════════════════
// Authentic blackbody starlight chromaticities for realistic Milky Way anatomy:
// - O/B Blue: Electric blue-white & deep bluish-white (Young stars in spiral arms)
// - A/F White: Ice-white & pure warm white (Inner arms & disk)
// - G/K Gold: Creamy solar & warm amber gold (Central bar, bulge & globular clusters)
// - M Coral: Soft warm coral-red (Halo dwarfs & red giants)
// - H II Pink: Ionized hydrogen nebular knots (~1.5% along primary spiral arms)
export const SPECTRAL_COLORS = {
  O_BLUE: [0.608, 0.69, 1.0], // #9BB0FF - Electric blue-white
  B_BLUE: [0.667, 0.749, 1.0], // #AABFFF - Deep bluish-white
  A_ICE: [0.792, 0.843, 1.0], // #CAD7FF - Crisp ice-white / pale blue
  F_WHITE: [0.973, 0.969, 1.0], // #F8F7FF - Pure warm white
  G_SOLAR: [1.0, 0.957, 0.918], // #FFF4EA - Creamy yellowish-white (Sun-like)
  K_AMBER: [1.0, 0.824, 0.631], // #FFD2A1 - Warm amber / pale gold
  K_GOLD: [1.0, 0.839, 0.6], // #FFD699 - Golden amber
  M_CORAL: [1.0, 0.8, 0.435], // #FFCC6F - Soft coral / warm dwarf
  HII_PINK: [1.0, 0.522, 0.753], // #FF85C0 - Ionized Hydrogen H II Nebula
}

/**
 * 1. Freeman's Law: Radial Disk & Arm Density (Exponential Falloff)
 * Truncated exponential inverse transform sampling:
 * r = -R_d * ln(e^{-rMin/R_d} - u * (e^{-rMin/R_d} - e^{-rMax/R_d}))
 */
export function sampleFreemanRadius(
  rand,
  rMin = 0.0,
  rMax = R_ARM_MAX,
  rScale = R_DISK_SCALE,
) {
  const eMin = Math.exp(-rMin / rScale)
  const eMax = Math.exp(-rMax / rScale)
  const u = rand()
  return -rScale * Math.log(Math.max(1e-7, eMin - u * (eMin - eMax)))
}

/**
 * 2. Vertical Structure: The Spitzer Isothermal Sheet (sech²) with Clamped Tails
 * exact inverse CDF: y = (z0(r) / 2) * ln(v / (1 - v)), where v in [0.04, 0.96]
 * Prevents vertical spindle outliers near the core and delivers an authentic ~11:1 disk ratio.
 */
export function sampleSpitzerSheet(rand, r, isThick = false) {
  const zDisk = isThick ? 0.22 : 0.085
  const zBulge = 0.16
  const rBulge = 1.15
  const flaring = 1 + 0.3 * Math.pow(r / R_ARM_MAX, 2)
  const z0 = zBulge * Math.exp(-r / rBulge) + zDisk * flaring

  // Clamp v to [0.04, 0.96] so max tail multiplier is ~±1.59 (prevents vertical spindle outliers)
  const v = 0.04 + rand() * 0.92
  return (z0 / 2) * Math.log(v / (1 - v))
}

/**
 * 5. Integral-Sign (m=1) Outer Galactic S-Warp
 * At r > 3.12 (0.65 R_max), outer stellar disk bends into smooth S-curve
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
 * 3. Logarithmic Spiral Density Wave Angle with Authentic 13.5° Pitch
 * phi(r) = b * ln(r / r0), where b = 1 / tan(13.5°) ≈ 4.165.
 * Smoothly connects to bar ends at r0 with continuous trailing winding (~1.25 turns).
 */
export function getRMArmAngle(r, r0 = R0_MAJOR_ARM) {
  return SPIRAL_B * Math.log(Math.max(1.0, r / r0))
}

/**
 * Real Zodiac Constellation stick-figure asterism topologies and canonical 2D normalized templates.
 * Based on authentic astronomical stick-figure catalog. Mapped 1-to-1 to Catspeak's 12 topic clusters.
 */
export const CLUSTER_ZODIAC_TEMPLATES = {
  // Food / Ẩm thực -> Taurus (The Bull)
  food: {
    stars: [
      [-0.85, -0.55], // Elnath (horn tip 1)
      [-0.25, -0.2],
      [0.05, -0.05], // Aldebaran (eye / bright orange)
      [0.25, 0.15], // Hyades vertex
      [0.0, 0.25],
      [-0.35, 0.2],
      [-0.8, 0.45], // Zeta Tauri (horn tip 2)
      [0.65, -0.45], // Pleiades anchor
    ],
    edges: [
      [0, 1],
      [1, 2],
      [2, 3],
      [3, 4],
      [4, 5],
      [5, 6],
      [3, 7],
    ],
  },
  // Travel / Du lịch -> Sagittarius (The Archer / "Teapot" asterism)
  travel: {
    stars: [
      [-0.15, -0.55], // Kaus Borealis (lid)
      [-0.45, -0.1], // Kaus Media
      [-0.55, 0.4], // Kaus Australis (base)
      [0.15, 0.35], // Ascella (base)
      [0.1, -0.1], // Nunki (handle)
      [0.55, -0.25], // Tau Sgr
      [0.6, 0.15], // Zeta Sgr
      [-0.85, 0.05], // Alnasl (spout)
    ],
    edges: [
      [0, 1],
      [1, 2],
      [2, 3],
      [3, 4],
      [4, 0],
      [4, 5],
      [5, 6],
      [6, 3],
      [1, 7],
      [7, 2],
    ],
  },
  // Economy / Kinh tế -> Libra (The Scales)
  economy: {
    stars: [
      [0.0, -0.55], // Zubeneschamali
      [-0.45, 0.0], // Zubenelgenubi
      [0.45, 0.05], // Brachium
      [-0.35, 0.55],
      [0.35, 0.55],
    ],
    edges: [
      [0, 1],
      [0, 2],
      [1, 2],
      [1, 3],
      [2, 4],
    ],
  },
  // Family / Gia đình -> Cancer (The Crab)
  family: {
    stars: [
      [0.0, -0.65], // Iota Cnc
      [0.0, -0.1], // Asellus Borealis
      [0.05, 0.15], // Asellus Australis
      [-0.45, 0.55], // Acubens
      [0.5, 0.5], // Altarf
    ],
    edges: [
      [0, 1],
      [1, 2],
      [2, 3],
      [2, 4],
    ],
  },
  // Work / Công việc -> Capricornus (The Sea Goat)
  work: {
    stars: [
      [-0.85, -0.25],
      [-0.35, -0.1],
      [0.25, -0.05],
      [0.85, -0.25],
      [0.45, 0.35],
      [-0.05, 0.65],
      [-0.5, 0.2],
    ],
    edges: [
      [0, 1],
      [1, 2],
      [2, 3],
      [3, 4],
      [4, 5],
      [5, 6],
      [6, 0],
    ],
  },
  // School / Học tập -> Gemini (The Twins)
  school: {
    stars: [
      [-0.65, -0.35], // Castor
      [-0.6, 0.25], // Pollux
      [-0.1, -0.3],
      [-0.05, 0.25],
      [0.45, -0.35], // Alhena
      [0.5, 0.3], // Tejat
      [0.8, -0.15],
    ],
    edges: [
      [0, 1],
      [0, 2],
      [2, 4],
      [4, 6],
      [1, 3],
      [3, 5],
    ],
  },
  // Health / Sức khỏe -> Virgo (The Maiden)
  health: {
    stars: [
      [0.55, 0.45], // Spica
      [0.1, 0.15], // Porrima
      [-0.35, 0.2], // Auva
      [-0.75, 0.35], // Zavijava
      [-0.25, -0.35], // Vindemiatrix
      [0.25, -0.3], // Heze
      [0.75, -0.15],
    ],
    edges: [
      [0, 1],
      [1, 2],
      [2, 3],
      [1, 4],
      [1, 5],
      [5, 6],
      [6, 0],
    ],
  },
  // Nature / Thiên nhiên -> Aries (The Ram)
  nature: {
    stars: [
      [-0.75, -0.25], // Hamal
      [-0.15, -0.15], // Sheratan
      [0.1, 0.05], // Mesarthim
      [0.65, 0.35], // Botein
    ],
    edges: [
      [0, 1],
      [1, 2],
      [2, 3],
    ],
  },
  // Tech / Công nghệ -> Aquarius (The Water Bearer)
  tech: {
    stars: [
      [-0.6, -0.45],
      [-0.1, -0.55],
      [0.25, -0.25],
      [0.55, -0.4],
      [0.35, 0.1],
      [0.65, 0.45],
      [0.85, 0.7],
      [-0.45, 0.15],
    ],
    edges: [
      [0, 1],
      [1, 2],
      [2, 3],
      [2, 4],
      [4, 5],
      [5, 6],
      [0, 7],
    ],
  },
  // Culture / Văn hóa -> Leo (The Lion / Sickle)
  culture: {
    stars: [
      [-0.65, 0.35], // Regulus
      [-0.75, 0.05], // Eta Leonis
      [-0.55, -0.25], // Algieba
      [-0.7, -0.5], // Adhafera
      [-0.45, -0.65], // Rasalas
      [0.25, -0.1], // Zosma
      [0.25, 0.25], // Chertan
      [0.85, 0.1], // Denebola
    ],
    edges: [
      [0, 1],
      [1, 2],
      [2, 3],
      [3, 4],
      [2, 5],
      [5, 6],
      [6, 0],
      [5, 7],
      [6, 7],
    ],
  },
  // Shopping / Mua sắm -> Scorpius (The Scorpion)
  shopping: {
    stars: [
      [-0.75, -0.45], // Graffias
      [-0.85, -0.15], // Dschubba
      [-0.75, 0.15], // Fang
      [-0.4, -0.1], // Antares (heart / red supergiant)
      [-0.1, 0.15], // Tau Sco
      [0.15, 0.45], // Mu Sco
      [0.5, 0.65], // Sargas
      [0.8, 0.45], // Shaula (stinger)
      [0.75, 0.25], // Lesath
    ],
    edges: [
      [0, 3],
      [1, 3],
      [2, 3],
      [3, 4],
      [4, 5],
      [5, 6],
      [6, 7],
      [7, 8],
    ],
  },
  // Emotion / Cảm xúc -> Pisces (The Two Fishes)
  emotion: {
    stars: [
      [-0.85, 0.55],
      [-0.45, 0.2],
      [-0.05, -0.1],
      [0.35, -0.35],
      [0.75, -0.65],
      [0.85, -0.45],
      [0.65, -0.3],
      [-0.75, 0.3],
      [-0.95, 0.35],
    ],
    edges: [
      [0, 1],
      [1, 2],
      [2, 3],
      [3, 4],
      [4, 5],
      [5, 6],
      [6, 3],
      [0, 7],
      [7, 8],
      [8, 0],
    ],
  },
}

export const CLUSTER_ZODIAC_EDGES = Object.fromEntries(
  Object.entries(CLUSTER_ZODIAC_TEMPLATES).map(([k, v]) => [k, v.edges]),
)

/**
 * Maps known topic clusters to designated anchors along the Milky Way's spiral structure.
 */
export function getClusterAnchor(clusterId, index, totalClusters) {
  switch (clusterId) {
    // ── Dominant Major Arm 1 (Scutum-Centaurus, emerges from bar tip 1) ──
    case "food": // Taurus
      return {
        theta0: BAR_ANGLE,
        r0: R0_MAJOR_ARM,
        r: 1.35,
        isDominant: true,
        offset: 0,
      }
    case "nature": // Aries
      return {
        theta0: BAR_ANGLE,
        r0: R0_MAJOR_ARM,
        r: 2.1,
        isDominant: true,
        offset: 0,
      }
    case "shopping": // Scorpius
      return {
        theta0: BAR_ANGLE,
        r0: R0_MAJOR_ARM,
        r: 3.1,
        isDominant: true,
        offset: 0,
      }
    case "emotion": // Pisces
      return {
        theta0: BAR_ANGLE,
        r0: R0_MAJOR_ARM,
        r: 4.1,
        isDominant: true,
        offset: 0,
      }

    // ── Dominant Major Arm 2 (Perseus, emerges from bar tip 2) ──
    case "travel": // Sagittarius
      return {
        theta0: BAR_ANGLE + Math.PI,
        r0: R0_MAJOR_ARM,
        r: 1.35,
        isDominant: true,
        offset: 0,
      }
    case "health": // Virgo
      return {
        theta0: BAR_ANGLE + Math.PI,
        r0: R0_MAJOR_ARM,
        r: 2.1,
        isDominant: true,
        offset: 0,
      }
    case "culture": // Leo
      return {
        theta0: BAR_ANGLE + Math.PI,
        r0: R0_MAJOR_ARM,
        r: 3.1,
        isDominant: true,
        offset: 0,
      }
    case "work": // Capricornus
      return {
        theta0: BAR_ANGLE + Math.PI,
        r0: R0_MAJOR_ARM,
        r: 4.1,
        isDominant: true,
        offset: 0,
      }

    // ── Secondary Arm 1 (Carina-Sagittarius) ──
    case "economy": // Libra
      return {
        theta0: BAR_ANGLE + Math.PI * 0.5,
        r0: R0_MINOR_ARM,
        r: 1.85,
        isDominant: false,
        offset: 0,
      }
    case "school": // Gemini
      return {
        theta0: BAR_ANGLE + Math.PI * 0.5,
        r0: R0_MINOR_ARM,
        r: 3.0,
        isDominant: false,
        offset: 0,
      }

    // ── Secondary Arm 2 (Norma-Outer) ──
    case "family": // Cancer
      return {
        theta0: BAR_ANGLE + Math.PI * 1.5,
        r0: R0_MINOR_ARM,
        r: 1.95,
        isDominant: false,
        offset: 0,
      }

    // ── The Orion-Cygnus Spur (bridge branching between Sagittarius & Perseus) ──
    case "tech": // Aquarius
      return {
        theta0: BAR_ANGLE + Math.PI * 0.5,
        r0: R0_MINOR_ARM,
        r: 2.4,
        isDominant: false,
        offset: 0,
        isSpur: true,
      }

    default: {
      const armIdx = index % 4
      const armProg =
        Math.floor(index / 4) / Math.max(1, Math.ceil(totalClusters / 4))
      let t0 = BAR_ANGLE
      if (armIdx === 1) t0 += Math.PI
      else if (armIdx === 2) t0 += Math.PI * 0.5
      else if (armIdx === 3) t0 += Math.PI * 1.5
      return {
        theta0: t0,
        r0: armIdx < 2 ? R0_MAJOR_ARM : R0_MINOR_ARM,
        r: 1.5 + armProg * (R_ARM_MAX - 1.8),
        isDominant: armIdx < 2,
        offset: 0,
      }
    }
  }
}

/**
 * Samples a star coordinate and authentic astronomical color in Milky Way geometry (SB(rs)bc model).
 * Partitions (N = 7,000 total):
 * - 20% Central Bar & "Peanut" Bulge (pinched at x=0, flaring at +/- x, dense ansae at bar ends) -> Warm Gold & Amber (K/G)
 * - 45% Asymmetric Spiral Arms & Orion Spur (bar-end anchored, pitch 18 deg, widened dispersion 2x-3x) -> Electric Blue & Ice-White (O/B/A)
 * - 30% Inter-Arm Exponential Disk (Freeman falloff r in [0.45, R_max]) -> Warm White & Solar Cream (F/G)
 * - 5% Stellar Halo & Globular Clusters -> Coral & Golden Knots (M/K)
 *
 * Supports Core-to-Arm Progression: foundational vocabulary preferentially populates the golden
 * Bar & Bulge, radiating outward along the spiral arms as curriculum level advances.
 */
function sampleStylizedStar(rand, clusterAnchor, progressionRank = 0.5) {
  const gauss = () => (rand() + rand() + rand() - 1.5) / 1.5

  // Core-to-Arm progression bias: early words (rank < 0.20) bias heavily toward central bar & bulge
  let modeRoll = rand()
  if (progressionRank < 0.20) {
    modeRoll = rand() < 0.7 ? rand() * 0.20 : 0.20 + rand() * 0.4
  } else if (progressionRank > 0.8) {
    modeRoll = rand() < 0.35 ? 0.85 + rand() * 0.15 : 0.45 + rand() * 0.4
  }

  let x, y, z
  let isHaloOrGlobular = false
  let baseColor = SPECTRAL_COLORS.B_BLUE

  // 1. 22% — Nuclear Bulge + Triaxial Bar (Gamma k=2, zero hard oval boundary)
  if (modeRoll < 0.22) {
    // Gamma(k=2) radial profile: dense core, smooth infinite exponential tail (no sharp cutoff)
    const q = -Math.log(Math.max(rand() * rand(), 1e-6)) * 0.45
    const thetaEll = rand() * TWO_PI

    const localX = q * Math.cos(thetaEll) * BAR_LENGTH
    const localZ = q * Math.sin(thetaEll) * BAR_WIDTH

    const cosA = Math.cos(BAR_ANGLE)
    const sinA = Math.sin(BAR_ANGLE)
    x = localX * cosA - localZ * sinA
    z = localX * sinA + localZ * cosA

    // Edge-on Peanut/Boxy thickening along vertical Y (only visible edge-on, face-on is pure ellipse)
    const flareArg = Math.PI * Math.min(1.0, Math.abs(localX) / 1.4)
    const peanutFactor = 1.0 + 0.45 * Math.pow(Math.sin(flareArg), 2)
    y = sampleSpitzerSheet(rand, Math.abs(localX), false) * 0.95 * peanutFactor

    // Enforce origin jitter so words never stack onto a single pixel at (0, 0, 0)
    const rOrigin = Math.hypot(x, z)
    if (rOrigin < 0.045) {
      const jAng = rand() * TWO_PI
      const jR = 0.045 + rand() * 0.04
      x = Math.cos(jAng) * jR
      z = Math.sin(jAng) * jR
    }

    // Continuous color blending: based on normalized elliptical radius (no sticker cliff)
    const rElliptical = Math.hypot(localX / BAR_LENGTH, localZ / BAR_WIDTH)
    const coreWeight = Math.exp(-Math.pow(rElliptical / 1.15, 2))
    const cRoll = rand()
    if (coreWeight > 0.6) {
      // Core: warm gold & amber, 15% solar cream
      baseColor =
        cRoll < 0.55
          ? SPECTRAL_COLORS.K_AMBER
          : cRoll < 0.85
            ? SPECTRAL_COLORS.K_GOLD
            : SPECTRAL_COLORS.G_SOLAR
    } else if (coreWeight > 0.25) {
      // Transition & bar tips: starburst nursery mixing gold with hot blue & pink H II knots
      baseColor =
        cRoll < 0.45
          ? SPECTRAL_COLORS.K_GOLD
          : cRoll < 0.8
            ? SPECTRAL_COLORS.O_BLUE
            : cRoll < 0.9
              ? SPECTRAL_COLORS.B_BLUE
              : SPECTRAL_COLORS.HII_PINK
    } else {
      // Outer tail of bar blending smoothly into disk
      baseColor =
        cRoll < 0.65
          ? SPECTRAL_COLORS.B_BLUE
          : cRoll < 0.85
            ? SPECTRAL_COLORS.A_ICE
            : SPECTRAL_COLORS.G_SOLAR
    }
  } else if (modeRoll < 0.7) {
    // 2. 48% — 4 Spiral Arms + Orion Spur (13.5° Pitch, Broad Feathering)
    let isDominantArm = false
    let theta0,
      r0,
      rMax,
      isSpurArm = false

    if (clusterAnchor) {
      isDominantArm = Boolean(clusterAnchor.isDominant)
      theta0 = clusterAnchor.theta0
      r0 = clusterAnchor.r0
      rMax = R_ARM_MAX
      isSpurArm = Boolean(clusterAnchor.isSpur)
    } else {
      const armRoll = rand()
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
    }

    let rad
    if (isSpurArm) {
      rad = r0 + (rMax - r0) * rand()
      const spurAngle =
        theta0 - SPIRAL_B * Math.log(Math.max(rad / r0, 1.0)) * 0.55
      const sigma = 0.24 + 0.07 * rad
      const theta = spurAngle + gauss() * (sigma / rad)
      x = rad * Math.cos(theta)
      z = rad * Math.sin(theta)
      y = sampleSpitzerSheet(rand, rad, false)
      baseColor = rand() < 0.55 ? SPECTRAL_COLORS.A_ICE : SPECTRAL_COLORS.B_BLUE
    } else {
      if (clusterAnchor) {
        const radSpread = 0.55 * (1 + (clusterAnchor.r / R_ARM_MAX) * 0.5)
        if (rand() < 0.28) {
          rad = sampleFreemanRadius(rand, r0, rMax, R_DISK_SCALE)
        } else {
          rad = Math.max(
            r0,
            Math.min(rMax, clusterAnchor.r + gauss() * radSpread),
          )
        }
      } else {
        rad = sampleFreemanRadius(rand, r0, rMax, R_DISK_SCALE)
      }

      // Trailing logarithmic spiral with pitch 13.5 deg (b ≈ 4.165, ~1.25 turns)
      const windingAngle = getRMArmAngle(rad, r0)
      const thetaSpiral = theta0 - windingAngle

      // Broad feathered dispersion growing with radius (lush rivers, not wire threads)
      const armSpread = (isDominantArm ? 0.22 : 0.28) + 0.08 * rad
      const sigmaTheta = armSpread / Math.max(0.7, rad)
      let dTheta = gauss() * sigmaTheta

      if (isDominantArm) {
        if (dTheta < 0) {
          dTheta = dTheta * 0.45 // Dust lane compression on inner concave edge
        } else {
          dTheta = dTheta * 1.25 // Broadened starlight ridge on convex edge
        }
      }

      const theta = thetaSpiral + dTheta
      x = rad * Math.cos(theta)
      z = rad * Math.sin(theta)
      y = sampleSpitzerSheet(rand, rad, false)

      // Population mixing: 70% blue-white young stars, 30% older solar/cream stars in arm field
      const cRoll = rand()
      if (cRoll < 0.02) baseColor = SPECTRAL_COLORS.HII_PINK
      else if (cRoll < 0.45) baseColor = SPECTRAL_COLORS.O_BLUE
      else if (cRoll < 0.7) baseColor = SPECTRAL_COLORS.B_BLUE
      else if (cRoll < 0.85) baseColor = SPECTRAL_COLORS.A_ICE
      else baseColor = SPECTRAL_COLORS.G_SOLAR
    }
  } else if (modeRoll < 0.98) {
    // 3. 28% — Smooth Freeman Exponential Disk (Fills inter-arm voids)
    const rad = sampleFreemanRadius(rand, 0.45, R_ARM_MAX * 1.05, R_DISK_SCALE)
    const theta = rand() * TWO_PI
    x = rad * Math.cos(theta)
    z = rad * Math.sin(theta)
    y = sampleSpitzerSheet(rand, rad, true) // Thick disk

    const cRoll = rand()
    baseColor =
      cRoll < 0.55
        ? SPECTRAL_COLORS.F_WHITE
        : cRoll < 0.85
          ? SPECTRAL_COLORS.G_SOLAR
          : SPECTRAL_COLORS.A_ICE
  } else {
    // 4. 2% — Stellar Halo (~1.3%) & Globular Clusters (~0.7%)
    isHaloOrGlobular = true
    if (rand() < 0.35) {
      // 8 Iconic Globular Clusters (ancient golden star swarms above/below plane)
      const gc =
        GLOBULAR_CLUSTERS[Math.floor(rand() * GLOBULAR_CLUSTERS.length)]
      const gcR = 0.16 * Math.pow(rand(), 0.65)
      const cosT = 2 * rand() - 1
      const sinT = Math.sqrt(Math.max(0, 1 - cosT * cosT))
      const phi = rand() * TWO_PI
      x = gc.pos[0] + gcR * sinT * Math.cos(phi)
      y = gc.pos[1] + gcR * cosT
      z = gc.pos[2] + gcR * sinT * Math.sin(phi)

      baseColor =
        rand() < 0.7 ? SPECTRAL_COLORS.K_GOLD : SPECTRAL_COLORS.K_AMBER
    } else {
      // Wide spherical halo (M/K cool dwarfs)
      const rHalo = 4.2 + Math.pow(rand(), 0.7) * 2.2
      const cosT = 2 * rand() - 1
      const sinT = Math.sqrt(Math.max(0, 1 - cosT * cosT))
      const phi = rand() * TWO_PI
      x = rHalo * sinT * Math.cos(phi)
      y = rHalo * cosT * 0.68
      z = rHalo * sinT * Math.sin(phi)

      baseColor =
        rand() < 0.6 ? SPECTRAL_COLORS.M_CORAL : SPECTRAL_COLORS.K_AMBER
    }
  }

  return { x, y, z, starSeed: rand(), isHaloOrGlobular, baseColor }
}

/**
 * Fast 3D Spatial-Hash relaxation pass with adaptive separation.
 * Guarantees that vocabulary words inside dense clusters never overlap into unclickable blobs,
 * while maintaining 100% determinism from word.id.
 */
export function relaxStarCollisions(positions, minDist, iterations = 4) {
  const n = positions.length / 3
  if (n < 2) return

  const actualMinDist =
    minDist ?? Math.max(0.035, Math.min(0.085, 3.8 / Math.sqrt(n)))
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
              let ry = (positions[j * 3 + 1] - py) * 1.6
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
 * Builds accurate Zodiac stick-figure constellation lines for each topic cluster.
 * Connects the primary/core vocabulary stars into authentic asterism silhouettes.
 */
export function buildConstellationLines(
  positions,
  members,
  centers,
  clusters = [],
) {
  const out = []
  if (!members || members.length === 0) return new Uint32Array(0)

  members.forEach((list, k) => {
    if (!list || list.length < 2) return
    const clusterId = clusters[k]?.id
    const template = clusterId ? CLUSTER_ZODIAC_TEMPLATES[clusterId] : null

    if (template && template.edges.length > 0) {
      // Connect stars using real Zodiac asterism topology
      for (const [vA, vB] of template.edges) {
        if (vA < list.length && vB < list.length) {
          const idxA = list[vA]
          const idxB = list[vB]
          const dx = positions[idxA * 3] - positions[idxB * 3]
          const dz = positions[idxA * 3 + 2] - positions[idxB * 3 + 2]
          const dist = Math.hypot(dx, dz)
          // Safety guard: reject degenerate or runaway edges
          if (dist <= 1.25 && dist >= 0.02) {
            out.push(idxA, idxB)
          }
        }
      }
    } else {
      // Fallback open chain
      const near = []
      const center = centers[k] || [0, 0, 0]
      for (let j = 0; j < Math.min(list.length, 10); j++) {
        const idx = list[j]
        near.push({ idx, px: positions[idx * 3], pz: positions[idx * 3 + 2] })
      }
      const ang = (s) => Math.atan2(s.pz - center[2], s.px - center[0])
      near.sort((a, b) => ang(a) - ang(b))
      for (let i = 0; i + 1 < near.length; i++) {
        out.push(near[i].idx, near[i + 1].idx)
      }
    }
  })

  return new Uint32Array(out)
}


/**
 * Generates 3D spatial layout for vocabulary stars (100% clickable words).
 */
export function generateGalaxyLayout(words, clusters = [], options = {}) {
  const n = words.length
  const positions = new Float32Array(n * 3)
  const colors = new Float32Array(n * 3)
  const seeds = new Float32Array(n)
  const states = new Float32Array(n)

  const clusterIndex = new Map(clusters.map((c, i) => [c.id, i]))
  const members = clusters.map(() => [])

  // Pre-calculate cluster anchors
  const clusterAnchors = clusters.map((c, k) =>
    getClusterAnchor(c.id, k, clusters.length),
  )

  for (let i = 0; i < n; i++) {
    const word = words[i]
    const clusterId = word.clusterId
    const k = clusterId != null ? clusterIndex.get(clusterId) : undefined
    if (k !== undefined) members[k].push(i)
  }

  // Pre-calculate canonical Zodiac landmark positions for each cluster
  const landmarkCoords = new Map() // wordIdx -> { x, y, z }
  clusters.forEach((c, k) => {
    const list = members[k]
    if (!list || list.length === 0) return
    const template = CLUSTER_ZODIAC_TEMPLATES[c.id]
    if (!template) return

    const anchor = clusterAnchors[k]
    const thetaSpiral =
      anchor.theta0 - getRMArmAngle(anchor.r, anchor.r0) + anchor.offset
    const cx = anchor.r * Math.cos(thetaSpiral)
    const cz = anchor.r * Math.sin(thetaSpiral)
    const tangAngle = thetaSpiral + Math.PI * 0.5
    const cosT = Math.cos(tangAngle)
    const sinT = Math.sin(tangAngle)

    // Dynamic scaling by vocabulary count: sqrt(N / 25)
    const scale = Math.max(
      0.24,
      Math.min(0.44, 0.32 * Math.sqrt(Math.max(1, list.length) / 25)),
    )
    const numLandmarks = Math.min(template.stars.length, list.length)

    // Deterministic 3D tilt per constellation to avoid collapsed flat 2D sheets in edge-on view
    const tiltX = ((k % 5) - 2) * 0.09
    const tiltZ = (((k * 3) % 5) - 2) * 0.09

    for (let s = 0; s < numLandmarks; s++) {
      const wordIdx = list[s]
      const [lx, lz] = template.stars[s]
      const px = cx + (lx * cosT - lz * sinT) * scale
      const pz = cz + (lx * sinT + lz * cosT) * scale

      const lmRand = createRand(hashSeed(words[wordIdx].id))
      const baseVertical =
        (lx * tiltX + lz * tiltZ) * scale +
        sampleSpitzerSheet(lmRand, Math.hypot(px, pz), false) * 0.75

      const py = applyGalacticWarp(px, baseVertical, pz)
      landmarkCoords.set(wordIdx, { x: px, y: py, z: pz })
    }
  })

  for (let i = 0; i < n; i++) {
    const word = words[i]

    const seed = hashSeed(word.id)
    const rand = createRand(seed)

    const rawState = Number(word.aState ?? 0)
    const state = Number.isFinite(rawState) ? rawState : 0

    const clusterId = word.clusterId
    const k = clusterId != null ? clusterIndex.get(clusterId) : undefined
    const anchor = k !== undefined ? clusterAnchors[k] : null

    let x, y, z, starSeed, baseColor
    const rank = i / Math.max(1, n)

    if (landmarkCoords.has(i)) {
      const lm = landmarkCoords.get(i)
      x = lm.x
      y = lm.y
      z = lm.z
      // Landmark stars of Zodiac constellations are luminous giants (tier >= 0.95)
      starSeed = 0.95 + rand() * 0.049
      const anchorR = Math.hypot(x, z)
      baseColor =
        anchorR < 1.7 ? SPECTRAL_COLORS.K_GOLD : SPECTRAL_COLORS.O_BLUE
    } else {
      const star = sampleStylizedStar(rand, anchor, rank)
      x = star.x
      y = star.isHaloOrGlobular
        ? star.y
        : applyGalacticWarp(star.x, star.y, star.z)
      z = star.z
      starSeed = star.starSeed
      baseColor = star.baseColor
    }

    const offset = i * 3
    positions[offset] = x
    positions[offset + 1] = y
    positions[offset + 2] = z

    colors[offset] = baseColor[0]
    colors[offset + 1] = baseColor[1]
    colors[offset + 2] = baseColor[2]

    states[i] = state
    seeds[i] = starSeed
  }

  // Fast 3D spatial relaxation so words within dense clusters do not overlap
  relaxStarCollisions(positions, options.minDist)

  // Re-calculate cluster centers from relaxed star positions
  const centers = clusters.map((c, k) => {
    const list = members[k]
    if (list && list.length > 0) {
      let sx = 0,
        sy = 0,
        sz = 0
      for (let j = 0; j < list.length; j++) {
        const idx = list[j] * 3
        sx += positions[idx]
        sy += positions[idx + 1]
        sz += positions[idx + 2]
      }
      return [sx / list.length, sy / list.length, sz / list.length]
    }
    const a = clusterAnchors[k]
    if (a) {
      const theta = a.theta0 - getRMArmAngle(a.r, a.r0) + a.offset
      return [a.r * Math.cos(theta), 0, a.r * Math.sin(theta)]
    }
    return [0, 0, 0]
  })

  return {
    n,
    positions,
    colors,
    seeds,
    states,
    ids: words.map((w) => w.id),
    centers,
    members,
    lineIndices: buildConstellationLines(positions, members, centers, clusters),
    mode: "stylized",
  }
}

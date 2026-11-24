// ============================================================================
// DETERMINISTIC PRNG UTILITIES FOR GALAXY GENERATION
// ============================================================================

const TWO_PI = Math.PI * 2

/**
 * FNV-1a 32-bit hash for deterministic pseudo-random seed generation from string IDs.
 * @param {string|number} str
 * @returns {number} 32-bit unsigned integer
 */
export function hashSeed(str) {
  let h = 0x811c9dc5
  const s = String(str)
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i)
    h = Math.imul(h, 0x01000193)
  }
  return h >>> 0
}

/**
 * Mulberry32 PRNG initialized from a 32-bit integer seed.
 * Guarantees uniform random output in the open interval (0, 1).
 * @param {number} seed
 * @returns {() => number}
 */
export function createRand(seed) {
  let s = seed >>> 0 || 1
  return () => {
    s = (s + 0x6d2b79f5) >>> 0
    let t = s
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    const val = ((t ^ (t >>> 14)) >>> 0) / 4294967296
    return Math.max(1e-7, Math.min(1 - 1e-7, val))
  }
}

/**
 * Samples a standard normal variable using Box-Muller transform.
 * @param {() => number} rand
 * @returns {number}
 */
export function sampleGaussian(rand) {
  let u = 0, v = 0
  while (u === 0) u = rand()
  while (v === 0) v = rand()
  return Math.sqrt(-2.0 * Math.log(u)) * Math.cos(TWO_PI * v)
}

/**
 * Samples an exponential random variable with given scale length.
 * @param {() => number} rand
 * @param {number} scale
 * @returns {number}
 */
export function sampleExp(rand, scale) {
  let u = rand()
  while (u <= 1e-7) u = rand()
  return -scale * Math.log(u)
}

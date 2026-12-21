import { describe, expect, it } from "vitest"
import {
  createRand,
  hashSeed,
  sampleExp,
  sampleGaussian,
} from "./distributions"
import { GalaxyCamera } from "./GalaxyCamera"
import {
  applyGalacticWarp,
  BASELINE_STAR_COUNT,
  generateGalaxyLayout,
  getGalaxyScale,
  getRMArmAngle,
  relaxStarCollisions,
  sampleFreemanRadius,
  sampleSpitzerSheet,
} from "./layoutGenerator"

describe("Milky Way Stellar Generator & Utilities", () => {
  it("produces deterministic PRNG values in the open interval (0, 1)", () => {
    const rand = createRand(123456)
    for (let i = 0; i < 1000; i++) {
      const u = rand()
      expect(u).toBeGreaterThan(0)
      expect(u).toBeLessThan(1)
      expect(Number.isFinite(u)).toBe(true)
    }
  })

  it("produces identical random sequences for identical seed hashes", () => {
    const seedA = hashSeed("vocabulary-word-apple")
    const seedB = hashSeed("vocabulary-word-apple")
    expect(seedA).toBe(seedB)

    const randA = createRand(seedA)
    const randB = createRand(seedB)

    for (let i = 0; i < 50; i++) {
      expect(randA()).toBe(randB())
    }
  })

  it("samples Gaussian and Exponential variables correctly", () => {
    const rand = createRand(42)
    for (let i = 0; i < 100; i++) {
      const g = sampleGaussian(rand)
      expect(Number.isFinite(g)).toBe(true)

      const e = sampleExp(rand, 2.5)
      expect(e).toBeGreaterThan(0)
      expect(Number.isFinite(e)).toBe(true)
    }
  })

  it("applies Gaia DR3 S-shaped galactic warp for R > 3.1", () => {
    const yInner = applyGalacticWarp(1.0, 0.05, 1.0)
    expect(yInner).toBe(0.05)

    const yOuter = applyGalacticWarp(3.5, 0.05, 1.5)
    expect(Number.isFinite(yOuter)).toBe(true)
    expect(yOuter).not.toBe(0.05)
  })

  it("relaxes star collisions so close pairs are pushed apart", () => {
    const positions = new Float32Array([
      1.0, 0.0, 1.0,
      1.0001, 0.0, 1.0001,
    ])

    const distBefore = Math.hypot(positions[3] - positions[0], positions[5] - positions[2])
    expect(distBefore).toBeLessThan(0.01)

    relaxStarCollisions(positions, 0.08, 4)

    const distAfter = Math.hypot(positions[3] - positions[0], positions[5] - positions[2])
    expect(distAfter).toBeGreaterThan(distBefore)
    expect(distAfter).toBeGreaterThanOrEqual(0.04)
  })

  it("generates 100% interactive vocabulary stars deterministically", () => {
    const mockWords = [
      { id: "w1", word: "米饭", pinyin: "mǐfàn", meaning: "cơm", aState: 0, clusterId: "food" },
      { id: "w2", word: "面条", pinyin: "miàntiáo", meaning: "mì", aState: 1, clusterId: "food" },
      { id: "w3", word: "饺子", pinyin: "jiǎozi", meaning: "sủi cảo", aState: 2, clusterId: "travel" },
      { id: "w4", word: "茶", pinyin: "chá", meaning: "trà", aState: 3, clusterId: "economy" },
    ]
    const mockClusters = [
      { id: "food", label: "Ẩm thực", color: "#f2c46d" },
      { id: "travel", label: "Du lịch", color: "#7fc4ff" },
      { id: "economy", label: "Kinh tế", color: "#9be38f" },
    ]

    const layout = generateGalaxyLayout(mockWords, mockClusters, {
      withConstellations: true,
    })

    expect(layout.mode).toBe("stylized")
    expect(layout.n).toBe(4)
    expect(layout.positions.length).toBe(12)
    expect(layout.colors.length).toBe(12)
    expect(layout.states.length).toBe(4)
    expect(layout.seeds.length).toBe(4)

    for (let i = 0; i < layout.positions.length; i++) {
      expect(Number.isFinite(layout.positions[i])).toBe(true)
      expect(Number.isFinite(layout.colors[i])).toBe(true)
    }

    // Determinism test: calling again with same words yields identical coordinates
    const layoutAgain = generateGalaxyLayout(mockWords, mockClusters)
    for (let i = 0; i < layout.positions.length; i++) {
      expect(layout.positions[i]).toBe(layoutAgain.positions[i])
      expect(layout.colors[i]).toBe(layoutAgain.colors[i])
    }
  })

  it("supports camera orbit, focus locking and matrix transformations", () => {
    const cam = new GalaxyCamera()
    cam.setViewport(1920, 1080)
    expect(cam.width).toBe(1920)
    expect(cam.height).toBe(1080)

    const baseDist = cam.baseDist()
    expect(baseDist).toBeGreaterThan(5)

    cam.update(0.016, false, 0.05)
    expect(cam.vp.length).toBe(16)
    for (let i = 0; i < 16; i++) {
      expect(Number.isFinite(cam.vp[i])).toBe(true)
    }

    const screenPt = cam.worldToScreen(0, 0, 0)
    expect(screenPt).not.toBeNull()
    expect(screenPt.x).toBeGreaterThan(0)
    expect(screenPt.y).toBeGreaterThan(0)
  })

  it("focusOn keeps current camera zoom distance when dist is omitted", () => {
    const cam = new GalaxyCamera()
    cam.setViewport(1280, 720)
    cam.dist = 8.5 // User is at a custom zoom level

    cam.focusOn([1.5, 0.2, -2.0])

    expect(cam.lockedTarget).toEqual([1.5, 0.2, -2.0])
    expect(cam.goal).not.toBeNull()
    expect(cam.goal.dist).toBe(8.5) // Distance preserved! No automatic zoom in/out!

    // Simulate camera reaching goal
    for (let i = 0; i < 60; i++) {
      cam.update(0.05, false, 0)
    }

    expect(cam.dist).toBeCloseTo(8.5, 2)
    expect(cam.target[0]).toBeCloseTo(1.5, 2)
    expect(cam.target[1]).toBeCloseTo(0.2, 2)
    expect(cam.target[2]).toBeCloseTo(-2.0, 2)
  })

  it("smooths zoom transitions continuously via targetDist lerp without jitter", () => {
    const cam = new GalaxyCamera()
    cam.dist = 10.0
    cam.targetDist = 10.0

    // Zoom in by 20%
    cam.zoom(0.8)

    // targetDist updates immediately to the target level
    expect(cam.targetDist).toBeCloseTo(8.0, 4)
    // But cam.dist hasn't jumped yet (no instant step jitter!)
    expect(cam.dist).toBe(10.0)

    // After 1 frame (16ms)
    cam.update(0.016, false, 0)
    expect(cam.dist).toBeLessThan(10.0)
    expect(cam.dist).toBeGreaterThan(8.0)

    // After settling (~0.7s)
    for (let i = 0; i < 45; i++) {
      cam.update(0.016, false, 0)
    }
    expect(cam.dist).toBeCloseTo(8.0, 2)
  })

  it("returns empty lineIndices for pure star distribution mode", () => {
    const mockWords = [
      { id: "w1", word: "A", aState: 0, clusterId: "food" },
      { id: "w2", word: "B", aState: 1, clusterId: "food" },
      { id: "w3", word: "C", aState: 2, clusterId: "food" },
    ]
    const layout = generateGalaxyLayout(mockWords)
    expect(layout.lineIndices.length).toBe(0)
  })

  it("handles zoom-in vs zoom-out asymmetry smoothly with horizon guard", () => {
    const cam = new GalaxyCamera()
    cam.setViewport(1920, 1080)
    cam.dist = 10.0
    cam.targetDist = 10.0
    cam.target = [0, 0, 0]

    // Zoom in toward cursor at center-left
    cam.zoom(0.85, -0.4, 0.0)
    expect(cam.targetGoal).not.toBeNull()
    expect(cam.targetDist).toBeCloseTo(8.5, 2)

    // Settle zoom
    for (let i = 0; i < 45; i++) {
      cam.update(0.016, false, 0)
    }

    // Now zoom out from a high distance: target relaxes toward center
    cam.dist = 18.0
    cam.targetDist = 18.0
    const prevTargetX = cam.target[0]
    cam.zoom(1.2)
    // Zoom out relaxes target toward origin
    if (Math.abs(prevTargetX) > 0.01) {
      expect(Math.abs(cam.targetGoal[0])).toBeLessThanOrEqual(Math.abs(prevTargetX))
    }
  })

  it("sets camera default reset distance to an intimate framing (~8.8)", () => {
    const cam = new GalaxyCamera()
    cam.setViewport(1920, 1080)
    expect(cam.baseDist()).toBeCloseTo(8.8, 1)
    expect(cam.dist).toBeCloseTo(8.8, 1)
    expect(cam.targetDist).toBeCloseTo(8.8, 1)

    // Call reset()
    cam.dist = 20.0
    cam.reset()
    expect(cam.goal).not.toBeNull()
    expect(cam.goal.dist).toBeCloseTo(8.8, 1)
  })

  it("generates SB(rs)bc Milky Way structure with 3D thickness and globular clusters", () => {
    // Generate a set of 1,000 words across clusters
    const words = []
    const clusters = [
      { id: "food", label: "Ẩm thực", color: "#f2c46d" },
      { id: "travel", label: "Du lịch", color: "#7fc4ff" },
      { id: "tech", label: "Công nghệ", color: "#9fb8ff" },
    ]
    for (let i = 0; i < 1000; i++) {
      words.push({
        id: `word-${i}`,
        word: `Từ-${i}`,
        aState: i % 4,
        clusterId: clusters[i % clusters.length].id,
      })
    }

    const layout = generateGalaxyLayout(words, clusters)
    expect(layout.n).toBe(1000)

    let hasGlobularOrHalo = false
    let hasBulgeOrBar = false
    let hasArmStars = false

    for (let i = 0; i < layout.n; i++) {
      const x = layout.positions[i * 3]
      const y = layout.positions[i * 3 + 1]
      const z = layout.positions[i * 3 + 2]
      const r = Math.hypot(x, z)

      // Bulge / Bar stars: close to origin
      if (r < 1.35 && Math.abs(y) < 0.4) hasBulgeOrBar = true
      // Arm stars: in spiral plane
      if (r >= 1.35 && r <= 4.8 && Math.abs(y) < 0.45) hasArmStars = true
      // Globular cluster or halo stars: elevated above/below plane
      if (Math.abs(y) > 0.55) hasGlobularOrHalo = true
    }

    expect(hasBulgeOrBar).toBe(true)
    expect(hasArmStars).toBe(true)
    expect(hasGlobularOrHalo).toBe(true)
  })

  it("applies Morgan-Keenan astronomical spectral palette: warm gold core and blue-white arms", () => {
    const words = []
    for (let i = 0; i < 500; i++) {
      words.push({
        id: `word-${i}`,
        word: `Word-${i}`,
        aState: i % 4,
        clusterId: i < 250 ? "food" : "travel",
      })
    }
    const clusters = [
      { id: "food", label: "Ẩm thực" },
      { id: "travel", label: "Du lịch" },
    ]

    const layout = generateGalaxyLayout(words, clusters)
    let goldenStarsInCore = 0
    let blueStarsInArms = 0

    for (let i = 0; i < layout.n; i++) {
      const r = Math.hypot(layout.positions[i * 3], layout.positions[i * 3 + 2])
      const cr = layout.colors[i * 3]
      const cg = layout.colors[i * 3 + 1]
      const cb = layout.colors[i * 3 + 2]

      // In central bulge/bar (r < 1.2), K/G stars have red/amber > blue
      if (r < 1.2 && cr > cb) {
        goldenStarsInCore++
      }
      // In outer arms (r > 2.0), O/B/A stars have blue component equal to or exceeding red
      if (r > 2.0 && cb >= cr) {
        blueStarsInArms++
      }
    }

    expect(goldenStarsInCore).toBeGreaterThan(0)
    expect(blueStarsInArms).toBeGreaterThan(0)
  })

  it("samples Freeman's law exponential radial falloff and Spitzer sech2 isothermal sheet", () => {
    const rand = createRand(999)

    // Test Freeman sampling stays within [rMin, rMax] and clusters toward rMin
    let innerCount = 0
    let outerCount = 0
    const rMin = 1.35
    const rMax = 4.80
    const rMid = (rMin + rMax) / 2

    for (let i = 0; i < 1000; i++) {
      const r = sampleFreemanRadius(rand, rMin, rMax, 2.16)
      expect(r).toBeGreaterThanOrEqual(rMin)
      expect(r).toBeLessThanOrEqual(rMax)
      if (r < rMid) innerCount++
      else outerCount++
    }

    // 2D Freeman surface density p(R) ∝ R·e^(-R/Rd) keeps inner half denser than outer half
    expect(innerCount).toBeGreaterThan(outerCount)

    // Test Spitzer sech2 isothermal sheet produces bounded, smooth vertical offsets without spindle spikes
    for (let i = 0; i < 500; i++) {
      const yThin = sampleSpitzerSheet(rand, 2.0, false)
      const yThick = sampleSpitzerSheet(rand, 2.0, true)
      const yBulge = sampleSpitzerSheet(rand, 0.2, false)
      expect(Number.isFinite(yThin)).toBe(true)
      expect(Number.isFinite(yThick)).toBe(true)
      expect(Math.abs(yThin)).toBeLessThan(0.35) // Thin disk is sleek (~0.085 scale height)
      expect(Math.abs(yThick)).toBeLessThan(0.70) // Thick disk is bounded
      expect(Math.abs(yBulge)).toBeLessThan(0.50) // Bulge does NOT spike to +/- 2.2 spindle!
    }
  })

  it("sets edge-on perspective to true side profile (pitch: 0) to reveal 3D structure", () => {
    const cam = new GalaxyCamera()
    cam.setViewport(1920, 1080)
    cam.setEdgeOn()

    expect(cam.goal).not.toBeNull()
    expect(cam.goal.pitch).toBeCloseTo(0, 3) // 0 deg true edge-on profile
    expect(cam.goal.yaw).toBeUndefined() // Preserves current yaw without horizontal spin
    expect(cam.goal.dist).toBeCloseTo(cam.baseDist() * 1.05, 2)
  })

  it("gives Zodiac constellation asterisms natural 3D vertical distribution rather than flat 2D sheets", () => {
    const mockWords = [
      { id: "w1", word: "A", aState: 0, clusterId: "food" },
      { id: "w2", word: "B", aState: 1, clusterId: "food" },
      { id: "w3", word: "C", aState: 2, clusterId: "food" },
      { id: "w4", word: "D", aState: 3, clusterId: "food" },
      { id: "w5", word: "E", aState: 0, clusterId: "food" },
      { id: "w6", word: "F", aState: 1, clusterId: "food" },
      { id: "w7", word: "G", aState: 2, clusterId: "food" },
      { id: "w8", word: "H", aState: 3, clusterId: "food" },
    ]
    const mockClusters = [{ id: "food", label: "Ẩm thực", color: "#f2c46d" }]

    const layout = generateGalaxyLayout(mockWords, mockClusters, {
      withConstellations: true,
    })
    const yValues = []
    for (let i = 0; i < mockWords.length; i++) {
      yValues.push(layout.positions[i * 3 + 1])
    }

    // Ensure landmark stars are NOT all flat 0.0 or identical
    const allZero = yValues.every((y) => Math.abs(y) < 1e-6)
    expect(allZero).toBe(false)

    // Ensure variation among constellation stars
    const yMin = Math.min(...yValues)
    const yMax = Math.max(...yValues)
    expect(yMax - yMin).toBeGreaterThan(0.01)
  })

  it("computes Ringermacher-Mead (MNRAS 2009) bar-spiral angle smoothly without discontinuities", () => {
    const angleAtBarEnd = getRMArmAngle(1.35, 1.35)
    expect(angleAtBarEnd).toBeCloseTo(0, 4) // Exactly 0 at bar end: perfectly tangent!

    let prevAngle = angleAtBarEnd
    for (let r = 1.4; r <= 4.8; r += 0.2) {
      const angle = getRMArmAngle(r, 1.35)
      expect(angle).toBeGreaterThan(prevAngle) // Monotonically sweeping spiral
      expect(Number.isFinite(angle)).toBe(true)
      prevAngle = angle
    }
  })

  it("scales galaxy radius sub-linearly around the 7,000-word baseline", () => {
    expect(BASELINE_STAR_COUNT).toBe(7000)
    expect(getGalaxyScale(7000)).toBeCloseTo(1.0, 5)
    expect(getGalaxyScale(100)).toBe(0.55)
    expect(getGalaxyScale(3000)).toBeLessThan(1.0)
    expect(getGalaxyScale(14000)).toBeGreaterThan(1.0)
    expect(getGalaxyScale(50000)).toBe(1.35)
  })

  it("keeps star coordinates invariant to study progress (aState) and topic clusterId", () => {
    const wordsBase = Array.from({ length: 40 }, (_, i) => ({
      id: `inv-${i}`,
      word: `W${i}`,
      aState: 0,
      clusterId: "food",
    }))
    const wordsChanged = wordsBase.map((w, i) => ({
      ...w,
      aState: (i % 3) + 1,
      clusterId: i % 2 === 0 ? "travel" : "tech",
    }))

    const layoutBase = generateGalaxyLayout(wordsBase)
    const layoutChanged = generateGalaxyLayout(wordsChanged)

    expect(Array.from(layoutChanged.positions)).toEqual(
      Array.from(layoutBase.positions),
    )
    expect(Array.from(layoutChanged.colors)).toEqual(
      Array.from(layoutBase.colors),
    )
  })
})

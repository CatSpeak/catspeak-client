import { CylinderGeometry, DoubleSide, OctahedronGeometry, SRGBColorSpace, TextureLoader, TorusGeometry } from "three"
import { createBuilder } from "../core/builder"
import { furnitureBatch } from "../core/furniture"
import { surface } from "../lobby/architecture"
import { spaceBackdrop } from "../core/horizon"
import {
  makeRoomShade, pendantLamp, pottedPlant, returnPad,
  roundMat, rugShadows, signPlaque, stoolChair, wallSconce,
} from "../core/roomKit"
import { buildWingedShell, createWingedShape } from "../core/wingedShell"
import aiTutorShadows from "./shadows-aitutor.png"

const palette = {
  slate: "#241e3b",
  wall: "#3d2f5e",
  floor: "#45405c",
  wood: "#6e4e7e",
  woodLit: "#926ec4",
  woodDark: "#322448",
  cream: "#fff1d2",
  cyan: "#7adfd0",
  gold: "#ffbf36",
  glow: "#c8f8f0",
  hullMid: "#392f59",
  hullLit: "#625294",
}

// Build a circular observatory rotunda (R = 8.4 m) with 5 TRUE outward-protruding
// rectangular radial alcove bays (Assessment, Learning Path, Flashcards, Speaking Room, Vocab).
const mainR = 8.4
const bayDepth = 2.0
const bayAngles = [
  [-2.12, 1.95], // NW: Assessment
  [-1.05, 2.05], // NE: Learning Path
  [0, 2.0],      // E: Flashcards lounge alcove
  [1.05, 1.95],  // SE: Speaking Room voice booth
  [2.12, 1.95],  // SW: Vocabulary Notebook
]

const doorGap = 2.02
const westEntryX = -Math.sqrt(mainR * mainR - doorGap * doorGap)

function buildRotundaWingOutline() {
  const pts = []
  const samples = 48
  const bays = bayAngles.map(([a, hw]) => ({ a, halfAng: Math.atan2(hw, mainR), hw }))
  const pushBay = ({ a, hw }) => {
    const ux = Math.cos(a), uz = Math.sin(a)
    const tx = -uz, tz = ux
    const r0 = Math.sqrt(mainR * mainR - hw * hw)
    const r1 = mainR + bayDepth
    pts.push([ux * r0 - tx * hw, uz * r0 - tz * hw])
    pts.push([ux * r1 - tx * hw, uz * r1 - tz * hw])
    pts.push([ux * r1 + tx * hw, uz * r1 + tz * hw])
    pts.push([ux * r0 + tx * hw, uz * r0 + tz * hw])
  }
  const inserted = new Set()
  for (let i = 0; i < samples; i++) {
    const a = -Math.PI + i * Math.PI * 2 / samples
    const x = Math.cos(a) * mainR, z = Math.sin(a) * mainR
    // Leave clean flat west doorway opening matching entryX.
    if (x < 0 && Math.abs(z) < doorGap + .05) continue
    const hit = bays.find(b => Math.abs(Math.atan2(Math.sin(a - b.a), Math.cos(a - b.a))) < b.halfAng)
    if (hit) {
      if (!inserted.has(hit)) {
        inserted.add(hit)
        pushBay(hit)
      }
      continue
    }
    pts.push([x, z])
  }
  pts.push([westEntryX, -doorGap], [westEntryX, doorGap])
  pts.sort((p1, p2) => Math.atan2(p1[1], p1[0]) - Math.atan2(p2[1], p2[0]))
  return pts
}

const circleLoop = (r, n = 32) => Array.from({ length: n }, (_, i) => {
  const a = -Math.PI + i * Math.PI * 2 / n
  return [Math.cos(a) * r, Math.sin(a) * r]
})

export const shape = createWingedShape({
  outline: buildRotundaWingOutline(),
  entryX: westEntryX,
  wallHeight: 5.7, domePeak: 7.75,
  skylightPoly: circleLoop(7.4, 32),
  oculusPoly: circleLoop(4.2, 32),
})

export const shadowBounds = { minX: -15.6, maxX: 12.2, minZ: -12.0, maxZ: 12.0 }

export const roomLights = [
  { name: "skylight", pos: [0, 8.5, 0], color: "#b6e2ff", intensity: 1.15, radius: 17 },
  { name: "core", pos: [0, 2.2, 0], color: "#7adfd0", intensity: .95, radius: 9.0 },
  { name: "assess", pos: [-4.6, 3.3, -7.2], color: "#80f0e0", intensity: .85, radius: 7.0 },
  { name: "path", pos: [4.2, 3.3, -7.4], color: "#c29eff", intensity: .85, radius: 7.0 },
  { name: "eastAlcove", pos: [9.0, 2.8, 0], color: "#ffe0b0", intensity: .9, radius: 7.0 },
  { name: "speak", pos: [4.2, 3.3, 7.4], color: "#ffe0b0", intensity: .85, radius: 7.0 },
  { name: "vocab", pos: [-4.6, 3.3, 7.2], color: "#ffd994", intensity: .85, radius: 7.0 },
  { name: "spawnCeiling", pos: [shape.entryCenterX, 4.35, 0], color: "#e6d8ff", intensity: .68, radius: 5.8 },
  { name: "teleporter", pos: [shape.entryCenterX, .65, 0], color: "#a37cf0", intensity: .52, radius: 4.2 },
]

function aiCore({ add }) {
  add(new CylinderGeometry(1.05, 1.24, .2, 16), palette.slate, 0, .1, 0)
  add(new CylinderGeometry(.74, .96, .72, 16), palette.cream, 0, .56, 0)
  add(new CylinderGeometry(.82, .82, .06, 16), palette.cyan, 0, .94, 0)
  for (const side of [-1, 1]) {
    add(new CylinderGeometry(.026, .034, 1.54, 6), palette.gold, side * .78, 1.71, 0)
  }
  add(new TorusGeometry(.76, .04, 6, 20).rotateX(Math.PI / 2), palette.gold, 0, 1.66, 0)
  add(new TorusGeometry(.54, .025, 5, 16).rotateX(.6).rotateY(.4), "#c29eff", 0, 1.72, 0)
  add(new OctahedronGeometry(.48, 0).scale(1, 1.25, 1), palette.cyan, 0, 1.72, 0)
}

function diagnosticDesk({ box }) {
  for (const side of [-1, 1]) box(palette.slate, side * 1.1, .8, -.45, .14, 1.6, .12)
  box(palette.slate, 0, 2.02, -.45, 2.9, 1.4, .12)
  for (let i = 0; i < 6; i++) {
    const h = .28 + (i * 3 % 5) * .16
    box(i % 2 ? palette.cyan : palette.gold, (i - 2.5) * .4, 1.56 + h / 2, -.37, .24, h, .04)
  }
  box(palette.cream, 0, .48, .14, 2.65, .96, .72)
  box(palette.cyan, 0, .48, .51, 2.4, .58, .04)
}

function roadmapBoard({ box }) {
  for (const side of [-1, 1]) box(palette.slate, side * 1.2, .45, -.45, .14, .9, .12)
  box(palette.slate, 0, 1.9, -.45, 3.2, 2.25, .12)
  const nodes = [[-1.02, 1.4], [-.34, 2.0], [.34, 1.58], [1.02, 2.24]]
  nodes.forEach(([x, y], i) => {
    box(i % 2 ? palette.woodLit : palette.cyan, x, y, -.36, .54, .34, .06)
    if (i < nodes.length - 1) {
      const [nx, ny] = nodes[i + 1]
      box(palette.gold, (x + nx) / 2, (y + ny) / 2, -.37, .38, .05, .04)
    }
  })
  box(palette.cream, 0, .44, .18, 2.6, .88, .64)
}

function loungeBench({ box, seat }) {
  box("#e6c79a", 0, 1.625, -.68, 3.6, 3.25, .14)
  box(palette.cream, 0, .31, -.22, 2.9, .62, .74)
  box(palette.cream, 0, .78, -.52, 2.9, .54, .18)
  for (const side of [-1, 1]) box(palette.cream, side * 1.24, .31, .2, .52, .62, .95)
  seat(-.7, .04, 0, .52)
  seat(.7, .04, 0, .52)
}

function speakingBooth({ add, box }) {
  box(palette.cream, 0, 1.625, -.68, 3.5, 3.25, .14)
  for (let i = -5; i <= 5; i++) box("#e2d0b0", i * .26, 1.6, -.57, .12, 2.85, .07)
  add(new CylinderGeometry(.24, .28, .06, 12), palette.slate, 0, .03, .14)
  add(new CylinderGeometry(.035, .035, 1.25, 8), palette.slate, 0, .68, .14)
  box(palette.gold, 0, 1.4, .14, .24, .38, .22, .06)
}

function vocabDesk({ box }) {
  box(palette.cream, 0, .46, .14, 2.75, .92, .76)
  for (const [x, paint] of [[-.82, "#7adfd0"], [-.22, palette.gold], [.42, "#ff6454"], [.92, "#926ec4"]]) {
    box(paint, x, .98, .14, .44, .12, .56)
    box(palette.cream, x, 1.07, .14, .4, .06, .52)
  }
}

function portalFrame(accent, halfW) {
  return ({ box }) => {
    for (const side of [-1, 1]) box(accent, side * (halfW - .08), 1.82, -.02, .22, 3.64, .28)
    box(accent, 0, 3.56, -.02, halfW * 2 + .06, .22, .28)
    // Solid framed header fascia mounted directly on top of the portal lintel.
    box(accent, 0, 3.85, .02, halfW * 2 + .06, .56, .16)
    box(palette.slate, 0, 3.85, .05, halfW * 2 - .12, .44, .12)
  }
}

function furnish(b, batch, obstacles, copy) {
  function place(action, footprint, draw) {
    obstacles.push(footprint)
    return batch.furnish(action, footprint, draw)
  }

  roundMat(batch, [0, 0], 3.15, 3.15, "#352e52", palette.cyan, 0)
  roundMat(batch, [0, 0], 2.3, 2.3, "#423964", palette.woodLit, .014)
  place("cards", [0, 0, 1.08, 1.08, -Math.PI / 2, "circle"], aiCore)
  signPlaque(b, batch, copy.practice, [0, 0, -Math.PI / 2], {
    y: 2.66, w: 2.36, h: .44, zOff: 0,
    ink: palette.cream, bg: palette.slate, frame: palette.gold, depth: .07,
  })

  const bayR = 9.25
  const posAt = (a, r = bayR) => [r * Math.cos(a), r * Math.sin(a)]
  const faceIn = (x, z) => Math.atan2(-x, -z)

  const specs = [
    [-2.12, 1.95, "levelAssessment", copy.levelAssessment, diagnosticDesk, palette.cyan, 1.55, .62],
    [-1.05, 2.05, "learningPath", copy.learningPath, roadmapBoard, "#c29eff", 1.7, .62],
    [0, 2.0, "cards", copy.cards, loungeBench, palette.gold, 1.65, .72],
    [1.05, 1.95, "speakingRoom", copy.speakingRoom, speakingBooth, palette.woodLit, 1.65, .72],
    [2.12, 1.95, "vocabularyNotebook", copy.vocabularyNotebook, vocabDesk, palette.gold, 1.55, .62],
  ]
  for (const [a, bayHw, action, label, draw, accent, hw, hd] of specs) {
    const [x, z] = posAt(a)
    const yaw = faceIn(x, z)
    place(action, [x, z, hw, hd, yaw], draw)
    const r0 = Math.sqrt(mainR * mainR - bayHw * bayHw)
    const [fx, fz] = posAt(a, r0)
    batch.furnish(null, [fx, fz, 0, 0, yaw], portalFrame(accent, bayHw))
    b.sign(label, 0, 3.85, .13, 2.55, .38, palette.cream)
  }

  // Speaking Room stool centered inside the open voice booth throat.
  const [sx, sz] = posAt(1.05, 7.2)
  place(null, [sx, sz, .32, .32, faceIn(sx, sz), "circle"], stoolChair(palette, palette.woodLit))

  for (const a of [-1.58, -.52, .52, 1.58, 2.62, -2.62]) {
    const [px, pz] = posAt(a, 7.5)
    place(null, [px, pz, .32, .32, 0, "circle"], pottedPlant(palette))
    const [lx, lz] = posAt(a, 8.38)
    batch.furnish(null, [lx, lz, 0, 0, faceIn(lx, lz)], wallSconce(palette))
  }
  for (const a of [-2.12, -1.05, 1.05, 2.12]) {
    const [lx, lz] = posAt(a, 5.2)
    batch.furnish(null, [lx, lz, 0, 0, 0], pendantLamp(palette, shape.vaultYAt(lx, lz), 3.95))
  }

  returnPad(batch, shape, "#a37cf0")
}

export async function loadAssets() {
  const shadows = await new TextureLoader().loadAsync(aiTutorShadows)
  shadows.colorSpace = SRGBColorSpace
  return { shadows }
}

export function build({ copy, shadows = null }) {
  const b = createBuilder({ sky: "#0b1128", compact: true, baked: true })
  b.shadows = shadows
  spaceBackdrop(b, { planetCenter: [98, 66, -16], planetRadius: 20 })
  const glass = surface()
  const shade = makeRoomShade(roomLights, 0xc2dcff, 0x76649e, 1.6)
  const batch = furnitureBatch(b, [0, 8.5, 0], shade)
  const obstacles = []
  furnish(b, batch, obstacles, copy)
  batch.flush()
  buildWingedShell(b, shape, {
    palette, shadowBounds,
    sconces: [-1.58, -.52, .52, 1.58, 2.62, -2.62].map(a => [8.38 * Math.cos(a), 8.38 * Math.sin(a)]),
    wingLights: bayAngles.map(([a]) => [9.3 * Math.cos(a), 9.3 * Math.sin(a), 1.0, 1.0]),
    pools: [
      [0, 0, "#7adfd0", .26, 12],
      [-4.6, -7.2, "#7adfd0", .16, 9],
      [4.2, -7.4, "#c29eff", .16, 9],
      [9.0, 0, "#ffe0b0", .2, 10],
      [4.2, 7.4, "#ffd99a", .16, 9],
      [-4.6, 7.2, "#ffd99a", .16, 9],
    ],
  }, glass)
  rugShadows(b, obstacles)
  const glassMesh = glass.install(b, null, {
    transparent: true, opacity: .16, depthWrite: false, side: DoubleSide,
  })
  glassMesh.renderOrder = 1
  const world = b.finish()
  return {
    ...world,
    plan: {
      spawn: shape.spawn, pitch: -.015, yaw: -Math.PI / 2,
      bounds: shape.bounds, lamp: [0, 8.5, 0], inside: shape.inside, obstacles, stools: [],
    },
  }
}

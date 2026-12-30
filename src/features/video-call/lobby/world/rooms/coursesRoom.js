import { CylinderGeometry, DoubleSide, SRGBColorSpace, TextureLoader } from "three"
import { createBuilder } from "../core/builder"
import { furnitureBatch } from "../core/furniture"
import { surface } from "../lobby/architecture"
import { spaceBackdrop } from "../core/horizon"
import {
  floorMat, makeRoomShade, pendantLamp, pottedPlant, returnPad, rugShadows,
  signPlaque, stoolChair, wallSconce,
} from "../core/roomKit"
import { buildWingedShell, createWingedShape } from "../core/wingedShell"
import coursesShadows from "./shadows-courses.png"

const palette = {
  slate: "#2a2540",
  wall: "#483a6c",
  floor: "#504868",
  wood: "#85533d",
  woodLit: "#a9714f",
  woodDark: "#4e2e20",
  cream: "#fff1d2",
  teal: "#176567",
  gold: "#ffad19",
  glow: "#ffd99a",
  hullMid: "#433866",
  hullLit: "#62538c",
}

// Flared amphitheater hull (22 m deep, 10.4 -> 15.2 m wide) with TRUE outward-stepped
// rectangular north & south side wings housing Classes, My Learning, Teachers & Schedule!
const outline = [
  [-11, -4.4], [-9.2, -5.2], [-6.2, -5.7],
  [-6.2, -8.2], [-1.0, -8.2], [-1.0, -6.5], [-0.4, -6.6],
  [-0.4, -9.0], [5.2, -9.0], [5.2, -7.2],
  [9.2, -7.7], [11, -6.2], [11, 6.2], [9.2, 7.7],
  [5.2, 7.2], [5.2, 9.0], [-0.4, 9.0], [-0.4, 6.6],
  [-1.0, 6.5], [-1.0, 8.2], [-6.2, 8.2], [-6.2, 5.7],
  [-9.2, 5.2], [-11, 4.4],
]
const skylightPoly = [
  [-7.8, -3.2], [6.6, -4.6], [8.2, -3.4], [8.2, 3.4], [6.6, 4.6], [-7.8, 3.2],
]
const oculusPoly = [
  [-4.6, -1.8], [4.2, -2.6], [5.2, -1.8], [5.2, 1.8], [4.2, 2.6], [-4.6, 1.8],
]

export const shape = createWingedShape({
  outline, entryX: -11, wallHeight: 5.85, domePeak: 7.6,
  skylightPoly, oculusPoly, ribIndices: [0, 1, 2, 3, 4, 5],
})

export const shadowBounds = { minX: -17.5, maxX: 13.0, minZ: -10.6, maxZ: 10.6 }

export const roomLights = [
  { name: "skylight", pos: [1, 8.4, 0], color: "#bed9ff", intensity: 1.15, radius: 19 },
  { name: "stageMain", pos: [8.4, 4.3, 0], color: "#ffdf9e", intensity: 1.05, radius: 9.5 },
  { name: "wingN", pos: [0, 3.8, -7.6], color: "#ffda99", intensity: .85, radius: 9.5 },
  { name: "wingS", pos: [0, 3.8, 7.6], color: "#ffda99", intensity: .85, radius: 9.5 },
  { name: "lectern", pos: [2.5, 3.2, 0], color: "#ffe7b8", intensity: .65, radius: 6.5 },
  { name: "spawnCeiling", pos: [shape.entryCenterX, 4.35, 0], color: "#ffe2b8", intensity: .68, radius: 5.8 },
  { name: "teleporter", pos: [shape.entryCenterX, .65, 0], color: "#ffbf47", intensity: .52, radius: 4.2 },
]

function sconceOnWall([ax, az], [bx, bz], inset = .06) {
  const mx = (ax + bx) / 2
  const mz = (az + bz) / 2
  const dx = bx - ax
  const dz = bz - az
  const len = Math.hypot(dx, dz)
  let nx = dz / len
  let nz = -dx / len
  if (nx * -mx + nz * -mz < 0) {
    nx = -nx
    nz = -nz
  }
  return [mx + nx * inset, mz + nz * inset, Math.atan2(nx, nz), mx, mz]
}

const sconceDefs = [
  sconceOnWall([-9.2, -5.2], [-6.2, -5.7]),
  sconceOnWall([5.2, -7.2], [9.2, -7.7]),
  sconceOnWall([-6.2, 5.7], [-9.2, 5.2]),
  sconceOnWall([9.2, 7.7], [5.2, 7.2]),
]

function stageBoard({ box }) {
  box(palette.woodDark, 0, 2.3, -.38, 6.2, 3.1, .36)
  for (const lx of [-2.4, 2.4]) box(palette.woodDark, lx, .41, -.26, .18, .76, .2)
  box(palette.gold, 0, 2.3, -.19, 5.96, 2.94, .08)
  box(palette.teal, 0, 2.3, -.16, 5.64, 2.66, .06)
  box(palette.woodLit, 0, .85, -.06, 5.9, .12, .32)
  box(palette.wood, 0, .56, 1.15, .82, 1.06, .54)
  box(palette.cream, 0, 1.13, 1.15, .92, .08, .66)
  box(palette.gold, 0, .56, 1.42, .54, .72, .04)
}

function wingCounter(accent, screenColor, width) {
  return ({ box }) => {
    box("#7d523c", 0, .012, 0, width + .9, .024, 2.0)
    box(palette.slate, 0, 2.02, -.94, width, 1.68, .14)
    box(accent, 0, 2.02, -.84, width - .36, 1.32, .06)
    box(screenColor, -width * .18, 2.05, -.805, width * .34, .82, .03)
    box(palette.cream, width * .2, 2.15, -.805, width * .26, .34, .03)
    box(palette.wood, 0, .482, .22, width - .4, .916, .74)
    box(palette.cream, 0, .985, .22, width - .24, .09, .86)
    box(accent, 0, .482, .6, width - .65, .56, .04)
  }
}

function seminarDesk({ box }) {
  box(palette.woodDark, 0, .375, 0, 2.35, .75, .78)
  box(palette.cream, 0, .79, 0, 2.55, .09, .94)
  box(palette.gold, 0, .44, .39, 2.2, .34, .04)
}

function cardLectern({ add, box }) {
  add(new CylinderGeometry(.38, .46, .08, 14), palette.slate, 0, .04, 0)
  box(palette.wood, 0, .58, 0, .58, 1.06, .52)
  box(palette.cream, 0, 1.16, 0, .86, .1, .76)
  for (const [i, paint] of ["#ff6454", palette.teal, palette.gold].entries()) {
    box(paint, 0, 1.245 + i * .07, -.04 * i, .6, .07, .46)
  }
}

function wingBeam(b, batch, text, x, z, width, yaw, plaqueW) {
  batch.furnish(null, [x, z, 0, 0, yaw], ({ box }) => {
    box(palette.woodDark, 0, 3.48, 0, width, .6, .24)
    box(palette.gold, 0, 3.18, 0, width, .05, .28)
    box(palette.gold, 0, 3.78, 0, width, .05, .28)
  })
  signPlaque(b, batch, text, [x, z, yaw], {
    y: 3.48, w: plaqueW, h: .46, zOff: .16, bg: palette.slate, frame: palette.gold, ink: palette.cream, depth: .1,
  })
}

function furnish(b, batch, obstacles, copy) {
  function place(action, footprint, draw) {
    obstacles.push(footprint)
    return batch.furnish(action, footprint, draw)
  }

  floorMat(batch, [9.0, 0], 3.2, 9.0, "#58446c", palette.gold)
  place("courses", [10.45, 0, 3.0, .9, -Math.PI / 2], stageBoard)
  b.sign(copy.courses, 0, 2.3, -.118, 3.4, .65, palette.cream)
  obstacles.push([9.3, 0, .46, .33, -Math.PI / 2])

  place("cards", [2.6, 0, .52, .48, -Math.PI / 2], cardLectern)
  signPlaque(b, batch, copy.cards, [2.6, 0, -Math.PI / 2], {
    y: .68, w: .88, h: .32, zOff: .29, bg: palette.slate, frame: palette.gold, ink: palette.cream, depth: .08,
  })

  // Real furniture tucked INSIDE the four outward-extruded wings.
  place("myLearning", [-3.6, -7.2, 1.85, .58, 0], wingCounter(palette.teal, "#7adfd0", 3.6))
  place("classes", [2.4, -8.0, 1.95, .58, 0], wingCounter(palette.gold, "#6ec6e6", 3.8))
  place("classSchedule", [-3.6, 7.2, 1.85, .58, Math.PI], wingCounter(palette.teal, "#ffcf8a", 3.6))
  place("teachers", [2.4, 8.0, 1.95, .58, Math.PI], wingCounter(palette.gold, "#ff9e7d", 3.8))

  // Wall-to-wall wing mouth fascia header beams carrying framed sign plaques.
  wingBeam(b, batch, copy.myLearning, -3.6, -6.64, 5.36, 0, 3.0)
  wingBeam(b, batch, copy.classes, 2.4, -7.34, 5.76, 0, 2.6)
  wingBeam(b, batch, copy.classSchedule, -3.6, 6.64, 5.36, Math.PI, 2.6)
  wingBeam(b, batch, copy.teachers, 2.4, 7.34, 5.76, Math.PI, 2.6)

  // Two symmetric seminar desk rows aligned square to the stage & wing walls.
  const rows = [[-2.0, 2.85], [2.6, 2.85]]
  for (const [rx, rz] of rows) {
    for (const side of [-1, 1]) {
      const z = side * rz
      place("courses", [rx, z, 1.28, .48, -Math.PI / 2], seminarDesk)
      for (const dz of [-.65, .65]) {
        place(null, [rx - .82, z + dz, .32, .32, Math.PI / 2, "circle"], stoolChair(palette, palette.gold))
      }
      // Offset for faceted skylight dome chord so canopy meets glass flush.
      batch.furnish(null, [rx, z, 0, 0, 0], pendantLamp(palette, shape.vaultYAt(rx, z) - .12, 3.95))
    }
  }

  for (const [px, pz] of [[-8.6, -3.9], [-8.6, 3.9], [8.6, -6.0], [8.6, 6.0]]) {
    place(null, [px, pz, .34, .34, 0, "circle"], pottedPlant(palette))
  }
  for (const [sx, sz, yaw] of sconceDefs) {
    batch.furnish(null, [sx, sz, 0, 0, yaw], wallSconce(palette))
  }

  returnPad(batch, shape, "#ffad19")
}

export async function loadAssets() {
  const shadows = await new TextureLoader().loadAsync(coursesShadows)
  shadows.colorSpace = SRGBColorSpace
  return { shadows }
}

export function build({ copy, shadows = null }) {
  const b = createBuilder({ sky: "#0b1128", compact: true, baked: true })
  b.shadows = shadows
  spaceBackdrop(b, { planetCenter: [108, 64, -18], planetRadius: 21 })
  const glass = surface()
  const shade = makeRoomShade(roomLights, 0xb8ccff, 0x7c6aa0, 1.62)
  const batch = furnitureBatch(b, [1, 8.4, 0], shade)
  const obstacles = []
  furnish(b, batch, obstacles, copy)
  batch.flush()
  buildWingedShell(b, shape, {
    palette, shadowBounds,
    sconces: sconceDefs.map(([, , , wx, wz]) => [wx, wz]),
    wingLights: [
      [-3.6, -6.8, 2.2, .45], [2.4, -7.6, 2.4, .45],
      [-3.6, 6.8, 2.2, .45], [2.4, 7.6, 2.4, .45],
    ],
    gridXs: [[-6, -4.8, 4.8], [0, -5.6, 5.6], [6, -6.2, 6.2]],
    gridZs: [[-2.0, -9.8, 9.8], [2.0, -9.8, 9.8]],
    pools: [
      [8.6, 0, "#ffdf9e", .24, 15],
      [2.4, -7.6, "#ffda99", .18, 10],
      [2.4, 7.6, "#ffda99", .18, 10],
      [-3.6, -6.8, "#7adfd0", .16, 10],
      [-3.6, 6.8, "#7adfd0", .16, 10],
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
      bounds: shape.bounds, lamp: [1, 8.4, 0], inside: shape.inside, obstacles, stools: [],
    },
  }
}

import { CylinderGeometry, DoubleSide, SphereGeometry, SRGBColorSpace, TextureLoader, TorusGeometry } from "three"
import { createBuilder } from "../core/builder"
import { furnitureBatch } from "../core/furniture"
import { surface } from "../lobby/architecture"
import { spaceBackdrop } from "../core/horizon"
import {
  benchSeat, cozyChair, makeRoomShade, pendantLamp, pottedPlant,
  returnPad, roundMat, rugShadows, signPlaque, wallSconce,
} from "../core/roomKit"
import { buildWingedShell, createWingedShape, stadiumSkylightLoop } from "../core/wingedShell"
import communityShadows from "./shadows-community.png"

const palette = {
  slate: "#30243d",
  wall: "#5d3550",
  floor: "#4c3e58",
  wood: "#85533d",
  woodLit: "#a67054",
  woodDark: "#4e2d24",
  cream: "#fff1d2",
  berry: "#c94569",
  rose: "#e8677b",
  gold: "#ffca63",
  glow: "#ffd99a",
  hullMid: "#4b3454",
  hullLit: "#73507d",
}

// Chamfered square social plaza (16 × 16 m main court) with TRUE outward-stepped
// north wooden chat-booth wing & south concierge/gallery wing (10.8 × 2.2 m each)!
function courtyardWingOutline() {
  const half = 8.0, wingX = 5.4, wingZ = 10.2, c = 2.4
  return [
    [-wingX, -half], [-wingX, -wingZ], [wingX, -wingZ], [wingX, -half],
    [half - c, -half], [half, -half + c],
    [half, half - c], [half - c, half],
    [wingX, half], [wingX, wingZ], [-wingX, wingZ], [-wingX, half],
    [-half + c, half], [-half, half - c],
    [-half, -half + c], [-half + c, -half],
  ]
}

const skylightPoly = stadiumSkylightLoop(5.6, 5.6, 1.8, 1.8, 5)
const oculusPoly = stadiumSkylightLoop(3.1, 3.1, 1.0, 1.0, 5)

export const shape = createWingedShape({
  outline: courtyardWingOutline(), entryX: -8.0,
  wallHeight: 5.65, domePeak: 7.35,
  skylightPoly, oculusPoly,
})

export const shadowBounds = { minX: -14.2, maxX: 9.8, minZ: -11.8, maxZ: 11.8 }

export const roomLights = [
  { name: "skylight", pos: [0, 8.2, 0], color: "#ffd8ea", intensity: 1.05, radius: 18 },
  { name: "center", pos: [0, 3.6, 0], color: "#ffe0b8", intensity: .92, radius: 9.5 },
  { name: "sofa", pos: [6.0, 3.6, 0], color: "#ffd6a0", intensity: .78, radius: 7.5 },
  { name: "north", pos: [0, 3.5, -8.8], color: "#ffda99", intensity: .85, radius: 8.5 },
  { name: "south", pos: [0, 3.5, 8.8], color: "#ffda99", intensity: .85, radius: 8.5 },
  { name: "spawnCeiling", pos: [shape.entryCenterX, 4.35, 0], color: "#ffe2b8", intensity: .68, radius: 5.8 },
  { name: "teleporter", pos: [shape.entryCenterX, .65, 0], color: "#e25d80", intensity: .52, radius: 4.2 },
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
  [7.94, -3.2, -Math.PI / 2, 8.0, -3.2],
  [7.94, 3.2, -Math.PI / 2, 8.0, 3.2],
  sconceOnWall([-8.0, -5.6], [-5.6, -8.0]),
  sconceOnWall([5.6, -8.0], [8.0, -5.6]),
  sconceOnWall([-5.6, 8.0], [-8.0, 5.6]),
  sconceOnWall([8.0, 5.6], [5.6, 8.0]),
]

function feedTable({ add }) {
  add(new CylinderGeometry(.36, .48, .66, 16), palette.berry, 0, .33, 0)
  add(new CylinderGeometry(1.0, .96, .1, 20), palette.cream, 0, .71, 0)
  add(new CylinderGeometry(.54, .68, .44, 16), palette.rose, 0, .98, 0)
  add(new TorusGeometry(.56, .03, 5, 20).rotateX(Math.PI / 2), palette.gold, 0, 1.2, 0)
  for (const sx of [-.42, .42]) {
    add(new CylinderGeometry(.024, .024, .2, 6), palette.gold, sx, 1.28, 0)
  }
}

function triptych({ add, box }) {
  for (const dx of [-1.45, 0, 1.45]) {
    box(palette.woodDark, dx, 2.55, -.02, 1.24, 1.62, .18)
    box(palette.cream, dx, 2.55, .06, 1.12, 1.48, .06)
    box("#1d2045", dx, 2.55, .085, .98, 1.32, .04)
    if (!dx) {
      add(new SphereGeometry(.28, 12, 8).scale(1, 1, .25), "#8cc9f5", dx, 2.6, .108)
      add(new TorusGeometry(.42, .025, 5, 18).scale(1, .34, .4).rotateZ(-.24), "#ffe3b0", dx, 2.6, .118)
    }
  }
}

function slattedBooth({ add, box, seat }) {
  box("#6b4432", 0, 1.68, -.98, 4.4, 3.36, .16)
  for (let i = 0; i < 7; i++) box("#85563e", 0, .55 + i * .36, -.89, 4.0, .12, .04)
  for (const side of [-1, 1]) {
    box(palette.woodDark, side * 1.4, .24, -.06, .72, .48, 1.42)
    box(palette.rose, side * 1.4, .52, -.06, .7, .16, 1.4)
    box(palette.rose, side * 1.66, .92, -.06, .18, .72, 1.4)
  }
  box(palette.woodDark, 0, .38, -.06, .16, .76, .16)
  box(palette.cream, 0, .78, -.06, .92, .08, 1.12)
  add(new CylinderGeometry(.09, .12, .2, 10), "#ffefc8", 0, .92, -.12)
  seat(0, .38, 0, .5)
}

function conciergeDesk({ box }) {
  box("#7e4d67", 0, 1.68, -.98, 4.4, 3.36, .16)
  box(palette.cream, 0, .49, .14, 3.2, .98, .72)
  box(palette.gold, 0, .92, .51, 3.2, .08, .06)
  box(palette.gold, 0, .14, .51, 3.2, .08, .06)
  box(palette.woodLit, 0, 1.02, .14, 3.32, .09, .8)
  box(palette.slate, -.45, 1.08, .05, .14, .06, .12)
  box(palette.slate, -.45, 1.28, .05, .58, .38, .06)
  box("#ffe0b0", -.45, 1.28, .09, .48, .28, .02)
}

function galleryWall({ box }) {
  box("#7e4d67", 0, 1.68, -.98, 4.4, 3.36, .16)
  const frames = [[-1.08, 1.9, .68, .82], [0, 2.02, .84, 1.02], [1.08, 1.9, .68, .82], [-1.08, 1.04, .54, .54], [1.08, 1.04, .54, .54]]
  for (const [fx, fy, fw, fh] of frames) {
    box(palette.cream, fx, fy, -.885, fw + .1, fh + .1, .05)
    box("#3d2d52", fx, fy, -.86, fw, fh, .03)
    box("#d88fa0", fx, fy - fh * .18, -.845, fw * .75, fh * .32, .02)
  }
  box(palette.wood, 0, .43, .16, 3.4, .86, .58)
  box(palette.cream, 0, .9, .16, 3.52, .08, .66)
}

function wingDivider({ box }) {
  box(palette.woodDark, 0, 2.83, 0, .34, 5.66, 2.26)
  box(palette.cream, 0, 1.62, 1.06, .38, 3.24, .18)
}

function furnish(b, batch, obstacles, copy) {
  function place(action, footprint, draw) {
    obstacles.push(footprint)
    return batch.furnish(action, footprint, draw)
  }

  roundMat(batch, [0, 0], 3.3, 2.85, "#e78c86", palette.cream, 0)
  roundMat(batch, [0, 0], 2.45, 2.1, palette.berry, "#f2b8ba", .014)
  place("community", [0, 0, .98, .98, -Math.PI / 2, "circle"], feedTable)
  signPlaque(b, batch, copy.community, [0, 0, -Math.PI / 2], {
    y: 1.56, w: 1.9, h: .38, zOff: 0, bg: palette.slate, frame: palette.gold, ink: palette.cream, depth: .08,
  })

  for (const [cx, cz] of [[-2.1, -1.6], [2.1, -1.6], [-2.1, 1.6], [2.1, 1.6]]) {
    place(null, [cx, cz, .46, .46, Math.atan2(-cx, -cz), "circle"],
      cozyChair(palette, palette.cream, palette.rose))
  }
  batch.furnish(null, [0, 0, 0, 0, 0], pendantLamp(palette, shape.vaultYAt(0, 0), 3.95))

  batch.furnish(null, [7.92, 0, 0, 0, -Math.PI / 2], triptych)
  place("community", [6.45, 0, 2.3, .5, -Math.PI / 2], benchSeat(palette, palette.berry, 4.6, 3))
  batch.furnish(null, [5.8, 0, 0, 0, 0], pendantLamp(palette, shape.vaultYAt(5.8, 0), 3.95))

  // Real North & South outward-wing rooms divided by cream-framed partitions.
  place("messages", [-2.7, -9.15, 2.0, .65, 0], slattedBooth)
  place("pricing", [2.7, -9.15, 2.0, .65, 0], slattedBooth)
  place("help", [-2.7, 9.15, 2.0, .65, Math.PI], conciergeDesk)
  place("workspace", [2.7, 9.15, 2.0, .65, Math.PI], galleryWall)

  for (const zSign of [-1, 1]) {
    const yaw = zSign < 0 ? 0 : Math.PI
    place(null, [0, zSign * 9.1, .2, 1.12, yaw], wingDivider)
    batch.furnish(null, [0, zSign * 8.0, 0, 0, yaw], ({ box }) => {
      box(palette.woodDark, 0, 3.55, .06, 10.96, .66, .24)
      box(palette.cream, 0, 3.22, .06, 10.96, .1, .28)
      box(palette.cream, 0, 3.88, .06, 10.96, .1, .28)
    })
  }

  // Framed sign plaques mounted flush onto the north & south fascia cross-beams.
  signPlaque(b, batch, copy.messages, [-2.7, -7.82, 0], {
    y: 3.55, w: 2.5, h: .48, zOff: .04, bg: palette.slate, frame: palette.gold, ink: palette.cream, depth: .1,
  })
  signPlaque(b, batch, copy.pricing, [2.7, -7.82, 0], {
    y: 3.55, w: 2.4, h: .48, zOff: .04, bg: palette.slate, frame: palette.gold, ink: palette.cream, depth: .1,
  })
  signPlaque(b, batch, copy.help, [-2.7, 7.82, Math.PI], {
    y: 3.55, w: 2.2, h: .48, zOff: .04, bg: palette.slate, frame: palette.gold, ink: palette.cream, depth: .1,
  })
  signPlaque(b, batch, copy.profile, [2.7, 7.82, Math.PI], {
    y: 3.55, w: 2.3, h: .48, zOff: .04, bg: palette.slate, frame: palette.gold, ink: palette.cream, depth: .1,
  })

  for (const [px, pz] of [[-5.6, -5.8], [5.6, -5.8], [-5.6, 5.8], [5.6, 5.8]]) {
    place(null, [px, pz, .34, .34, 0, "circle"], pottedPlant(palette))
  }
  for (const [sx, sz, yaw] of sconceDefs) {
    batch.furnish(null, [sx, sz, 0, 0, yaw], wallSconce(palette))
  }

  returnPad(batch, shape, "#e25d80")
}

export async function loadAssets() {
  const shadows = await new TextureLoader().loadAsync(communityShadows)
  shadows.colorSpace = SRGBColorSpace
  return { shadows }
}

export function build({ copy, shadows = null }) {
  const b = createBuilder({ sky: "#0b1128", compact: true, baked: true })
  b.shadows = shadows
  spaceBackdrop(b, { planetCenter: [104, 62, -16], planetRadius: 20 })
  const glass = surface()
  const shade = makeRoomShade(roomLights, 0xffd8ea, 0x8a5e82, 1.62)
  const batch = furnitureBatch(b, [0, 8.2, 0], shade)
  const obstacles = []
  furnish(b, batch, obstacles, copy)
  batch.flush()
  buildWingedShell(b, shape, {
    palette, shadowBounds,
    sconces: sconceDefs.map(([, , , wx, wz]) => [wx, wz]),
    wingLights: [
      [-2.7, -9.0, 2.2, .45], [2.7, -9.0, 2.2, .45],
      [-2.7, 9.0, 2.2, .45], [2.7, 9.0, 2.2, .45],
    ],
    gridXs: [[-4, -7.5, 7.5], [0, -7.5, 7.5], [4, -7.5, 7.5]],
    gridZs: [[-4, -7.5, 7.5], [0, -7.5, 7.5], [4, -7.5, 7.5]],
    pools: [
      [0, 0, "#ffe0b8", .22, 12],
      [5.8, 0, "#ffd6a0", .18, 10],
      [0, -9.0, "#ffda99", .18, 10],
      [0, 9.0, "#ffda99", .18, 10],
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
      bounds: shape.bounds, lamp: [0, 8.2, 0], inside: shape.inside, obstacles, stools: [],
    },
  }
}

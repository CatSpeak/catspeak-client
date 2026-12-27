import { DoubleSide, SphereGeometry, SRGBColorSpace, TextureLoader, TorusGeometry } from "three"
import { createBuilder } from "../core/builder"
import { furnitureBatch } from "../core/furniture"
import { surface } from "../lobby/architecture"
import { spaceBackdrop } from "../core/horizon"
import {
  makeRoomShade, pendantLamp, pottedPlant, returnPad,
  rugShadows, stoolChair, wallSconce,
} from "../core/roomKit"
import {
  buildWingedShell, createWingedShape, stadiumSkylightLoop, stadiumWingOutline,
} from "../core/wingedShell"
import workspaceShadows from "./shadows-workspace.png"

const palette = {
  slate: "#1f2e38",
  wall: "#2a545d",
  floor: "#374b56",
  wood: "#8f6549",
  woodLit: "#b08260",
  woodDark: "#4e3628",
  cream: "#fff1d2",
  teal: "#21a397",
  gold: "#ffca63",
  glow: "#d8f5ee",
  hullMid: "#2f4e59",
  hullLit: "#4a7a88",
}

// Ultra-long scalable modular gallery (32 × 9.2 m main boulevard) with true extruded
// north & south sub-room wings (26.6 × 2.6 m each) holding 14 symmetrical workstation cubicles!
const bayX = [-11.4, -7.6, -3.8, 0, 3.8, 7.6, 11.4]
const outline = stadiumWingOutline({
  rx: 16, mainRz: 4.6, wingX: 13.3, wingRz: 7.2, cornerX: 2.2, cornerZ: 1.8, arcSegs: 10,
})
const skylightPoly = stadiumSkylightLoop(12.6, 3.1, 1.8, 1.2, 6)
const oculusPoly = stadiumSkylightLoop(9.2, 1.8, 1.2, .75, 6)

export const shape = createWingedShape({
  outline, entryX: -16, wallHeight: 5.6, domePeak: 7.1,
  skylightPoly, oculusPoly,
})

export const shadowBounds = { minX: -22.5, maxX: 17.5, minZ: -9.0, maxZ: 9.0 }

export const roomLights = [
  { name: "skylightW", pos: [-8, 8.0, 0], color: "#b6ecff", intensity: .95, radius: 18 },
  { name: "skylightC", pos: [0, 8.0, 0], color: "#b6ecff", intensity: .95, radius: 18 },
  { name: "skylightE", pos: [8, 8.0, 0], color: "#b6ecff", intensity: .95, radius: 18 },
  { name: "deckEast", pos: [14.2, 3.2, 0], color: "#80f0e0", intensity: .95, radius: 8.5 },
  { name: "wingN", pos: [0, 3.8, -5.9], color: "#e6fff7", intensity: .9, radius: 16 },
  { name: "wingS", pos: [0, 3.8, 5.9], color: "#e6fff7", intensity: .9, radius: 16 },
  { name: "spawnCeiling", pos: [shape.entryCenterX, 4.35, 0], color: "#d8fff6", intensity: .68, radius: 5.8 },
  { name: "teleporter", pos: [shape.entryCenterX, .65, 0], color: "#21a397", intensity: .52, radius: 4.2 },
]

// All 14 workspace sub-menus — symmetric 7 north + 7 south, ALL with chairs and readable signs!
const northBays = [
  [bayX[0], "myRooms", "My Rooms", "#21a397"],
  [bayX[1], "recordings", "Recordings", "#49a9cb"],
  [bayX[2], "workspaceReels", "Reels", "#ff6454"],
  [bayX[3], "myLearning", "My Learning", "#5eb885"],
  [bayX[4], "myCourses", "My Courses", "#ffad19"],
  [bayX[5], "classSchedule", "Schedule", "#7adfd0"],
  [bayX[6], "analytics", "Analytics", "#8962ce"],
]
const southBays = [
  [bayX[0], "dashboard", "Dashboard", "#21a397"],
  [bayX[1], "vocabularyGalaxy", "Vocab Galaxy", "#a37cf0"],
  [bayX[2], "myEvents", "My Events", "#ffca63"],
  [bayX[3], "teachingTasks", "Tasks", "#ef775e"],
  [bayX[4], "manageMaterials", "Materials", "#49a9cb"],
  [bayX[5], "vouchers", "Vouchers", "#ffbf36"],
  [bayX[6], "trustScore", "Trust Score", "#5eb885"],
]

// Cubicle divider + chamfered teal portal frame inside the real outward wings.
function cubicleDivider({ box }) {
  box("#23434b", 0, 2.8, 0, .28, 5.6, 2.64)
  box(palette.teal, 0, 2.0, 1.32, .34, 4.0, .24)
}

function cubicleFascia(b, batch, x, z, yaw, label, span0, span1) {
  const cx = (span0 + span1) / 2
  const w = span1 - span0
  const offX = (cx - x) * Math.cos(yaw)
  batch.furnish(null, [x, z, 0, 0, yaw], ({ box }) => {
    box(palette.teal, offX, 3.68, -.02, w, .54, .14)
    box(palette.slate, offX, 3.975, -.01, w, .05, .16)
    box(palette.slate, offX, 3.385, -.01, w, .05, .16)
  })
  b.sign(label, 0, 3.68, .068, 2.75, .4, palette.cream)
}

function cubicleDesk(screenColor, hasGlobe = false) {
  return ({ add, box }) => {
    // Warm cream rear accent panel flush against the wing back wall (z = ±7.2).
    box(palette.cream, 0, 1.75, -.61, 3.54, 3.5, .14)
    // Desk, drawer pedestal & dual monitors inside the wing cubicle.
    box(palette.wood, 0, .41, .06, 2.65, .82, .76)
    box(palette.woodDark, -.94, .41, .08, .5, .82, .72)
    box(palette.woodLit, 0, .86, .06, 2.78, .08, .86)
    box(palette.slate, -.44, 1.26, -.16, .76, .52, .07)
    box(screenColor, -.44, 1.26, -.12, .66, .42, .02)
    box(palette.slate, .44, 1.26, -.16, .72, .5, .07)
    box(palette.cream, .44, 1.34, -.12, .56, .14, .02)
    box(palette.cream, .44, 1.16, -.12, .56, .05, .02)
    box(palette.wood, -.65, 2.3, -.38, .94, .66, .34)
    box(palette.woodLit, -.65, 2.3, -.2, .88, .58, .04)
    if (hasGlobe) {
      add(new SphereGeometry(.22, 10, 8), "#8cc9f5", .86, 1.24, .14)
      add(new TorusGeometry(.34, .022, 4, 16).scale(1, .35, 1).rotateZ(-.35), palette.gold, .86, 1.24, .14)
    }
  }
}

function commandDeck({ box }) {
  box(palette.woodDark, 0, 1.84, -.32, 5.6, 3.68, .56)
  box(palette.teal, 0, 2.1, -.06, 5.3, 2.55, .16)
  box(palette.slate, 0, 2.1, 0, 4.9, 2.25, .1)
  box(palette.teal, 0, 3.3, -.02, 3.7, .6, .2)
  box(palette.slate, 0, 3.3, .03, 3.54, .48, .12)
  for (const [x, w, paint] of [[-1.55, 1.3, "#21a397"], [0, 1.4, "#7adfd0"], [1.55, 1.3, "#ffca63"]]) {
    box(paint, x, 2.22, .08, w, 1.15, .04)
    box(palette.cream, x, 1.38, .08, w * .82, .22, .04)
  }
  box(palette.wood, 0, .49, .65, 4.4, .98, .95)
  box(palette.woodLit, 0, 1.03, .65, 4.65, .1, 1.12)
}

function furnish(b, batch, obstacles) {
  function place(action, footprint, draw) {
    obstacles.push(footprint)
    return batch.furnish(action, footprint, draw)
  }

  northBays.forEach(([x, action, label, accent], i) => {
    const span0 = i === 0 ? -13.34 : x - 1.89
    const span1 = i === northBays.length - 1 ? 13.34 : x + 1.89
    place(action, [x, -6.52, 1.45, .52, 0], cubicleDesk(accent))
    cubicleFascia(b, batch, x, -4.6, 0, label, span0, span1)
    place(null, [x, -5.42, .32, .32, 0, "circle"], stoolChair(palette, palette.cream))
  })
  southBays.forEach(([x, action, label, accent], i) => {
    const span0 = i === 0 ? -13.34 : x - 1.89
    const span1 = i === southBays.length - 1 ? 13.34 : x + 1.89
    place(action, [x, 6.52, 1.45, .52, Math.PI], cubicleDesk(accent, action === "vocabularyGalaxy"))
    cubicleFascia(b, batch, x, 4.6, Math.PI, label, span0, span1)
    place(null, [x, 5.42, .32, .32, Math.PI, "circle"], stoolChair(palette, palette.cream))
  })
  // Solid dividing walls separating every adjacent cubicle inside both extruded wings.
  for (const dx of [-9.5, -5.7, -1.9, 1.9, 5.7, 9.5]) {
    place(null, [dx, -5.92, .15, 1.32, 0], cubicleDivider)
    place(null, [dx, 5.92, .15, 1.32, Math.PI], cubicleDivider)
  }

  // Far east panoramic Command Deck overview wall.
  place("dashboard", [15.4, 0, 2.8, .75, -Math.PI / 2], commandDeck)
  b.sign("Dashboard", 0, 3.3, .11, 3.3, .4, palette.cream)

  // Three evenly spaced ceiling pendants along the central glass spine.
  for (const lx of [-7.6, 0, 7.6]) {
    batch.furnish(null, [lx, 0, 0, 0, 0], pendantLamp(palette, shape.vaultYAt(lx, 0), 4.1))
  }

  // Symmetric corner planters inside the rounded west & east ends.
  for (const [px, pz] of [[-14.2, -3.4], [-14.2, 3.4], [14.2, -3.4], [14.2, 3.4]]) {
    place(null, [px, pz, .34, .34, 0, "circle"], pottedPlant(palette))
  }
  // Wall sconces mounted on the flat flanking walls outside the wing mouths.
  for (const sx of [-13.55, 13.55]) {
    batch.furnish(null, [sx, -4.6, 0, 0, 0], wallSconce(palette))
    batch.furnish(null, [sx, 4.6, 0, 0, Math.PI], wallSconce(palette))
  }

  returnPad(batch, shape, "#21a397")
}

export async function loadAssets() {
  const shadows = await new TextureLoader().loadAsync(workspaceShadows)
  shadows.colorSpace = SRGBColorSpace
  return { shadows }
}

export function build({ shadows = null }) {
  const b = createBuilder({ sky: "#0b1128", compact: true, baked: true })
  b.shadows = shadows
  spaceBackdrop(b, { planetCenter: [112, 62, -20], planetRadius: 21 })
  const glass = surface()
  const shade = makeRoomShade(roomLights, 0xc8eeff, 0x6a8a98, 1.78)
  const batch = furnitureBatch(b, [0, 8.0, 0], shade)
  const obstacles = []
  furnish(b, batch, obstacles)
  batch.flush()
  buildWingedShell(b, shape, {
    palette, shadowBounds,
    sconces: [[-13.55, -4.6], [13.55, -4.6], [-13.55, 4.6], [13.55, 4.6]],
    wingLights: [
      ...bayX.map(x => [x, -5.9, 1.8, .42, "#e8fff7"]),
      ...bayX.map(x => [x, 5.9, 1.8, .42, "#e8fff7"]),
    ],
    gridXs: bayX.map(x => [x, -4.3, 4.3]),
    gridZs: [[-2.0, -15.2, 15.2], [2.0, -15.2, 15.2]],
    pools: [
      [14.2, 0, "#80f0e0", .22, 14],
      [0, -5.9, "#e6fff7", .16, 20],
      [0, 5.9, "#e6fff7", .16, 20],
      [0, 0, "#b6ecff", .12, 24],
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
      bounds: shape.bounds, lamp: [0, 8.0, 0], inside: shape.inside, obstacles, stools: [],
    },
  }
}

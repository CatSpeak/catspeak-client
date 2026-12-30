import { CylinderGeometry, DoubleSide, SRGBColorSpace, TextureLoader } from "three"
import { createBuilder } from "../core/builder"
import { furnitureBatch } from "../core/furniture"
import { surface } from "../lobby/architecture"
import { spaceBackdrop } from "../core/horizon"
import {
  makeRoomShade, pendantLamp, pottedPlant, returnPad,
  roundMat, rugShadows, shelfBay, signPlaque, spaceWindow, stoolChair, wallSconce,
} from "../core/roomKit"
import {
  buildWingedShell, createWingedShape, stadiumSkylightLoop, stadiumWingOutline,
} from "../core/wingedShell"
import resourcesShadows from "./shadows-resources.png"

const palette = {
  slate: "#2a2540",
  wall: "#3c3258",
  floor: "#524c66",
  wood: "#85533d",
  woodLit: "#a67052",
  woodDark: "#4e2f22",
  cream: "#fff1d2",
  coral: "#ef775e",
  teal: "#387c86",
  gold: "#ffca63",
  glow: "#ffd99a",
  hullMid: "#3e375c",
  hullLit: "#595080",
}

// True outward-wing floor plan matching user's diagram:
// Rounded-end main nave (28 × 10.4 m) with north & south rectangular alcove wings (20.4 × 2.2 m each).
const outline = stadiumWingOutline({
  rx: 14, mainRz: 5.2, wingX: 10.2, wingRz: 7.4, cornerX: 2.5, cornerZ: 2.0, arcSegs: 10,
})
const skylightPoly = stadiumSkylightLoop(10.8, 3.6, 2.0, 1.4, 6)
const oculusPoly = stadiumSkylightLoop(7.4, 2.1, 1.4, .9, 6)

export const shape = createWingedShape({
  outline, entryX: -14, wallHeight: 5.65, domePeak: 7.15,
  skylightPoly, oculusPoly,
})

export const shadowBounds = { minX: -20.5, maxX: 15.5, minZ: -9.0, maxZ: 9.0 }

export const roomLights = [
  { name: "skylightW", pos: [-6, 8.0, 0], color: "#b6d8ff", intensity: 1.0, radius: 18 },
  { name: "skylightE", pos: [6, 8.0, 0], color: "#b6d8ff", intensity: 1.0, radius: 18 },
  { name: "deskEast", pos: [10.6, 3.2, 0], color: "#ffd8a6", intensity: .95, radius: 8.5 },
  { name: "wingN", pos: [0, 3.8, -6.3], color: "#ffe0b4", intensity: .85, radius: 12.5 },
  { name: "wingS", pos: [0, 3.8, 6.3], color: "#ffe0b4", intensity: .85, radius: 12.5 },
  { name: "spawnCeiling", pos: [shape.entryCenterX, 4.35, 0], color: "#ffe2b8", intensity: .68, radius: 5.8 },
  { name: "teleporter", pos: [shape.entryCenterX, .65, 0], color: "#ef9a8a", intensity: .52, radius: 4.2 },
]

const northBays = [
  [-7.5, "practiceTests", "desk"],
  [-2.5, "listening", "desk"],
  [2.5, "grammar", "desk"],
  [7.5, "vocabulary", "cards"],
]
const southBays = [
  [-7.5, "reading", "resources"],
  [-2.5, "platforms", "resources"],
  [2.5, "games", "resources"],
  [7.5, "forKids", "resources"],
]

function bayDivider({ box }) {
  box(palette.slate, 0, 2.825, 0, .38, 5.65, 2.26)
  box(palette.woodDark, 0, 2.825, 1.11, .44, 5.65, .24)
}

function bayFascia(b, batch, x, z, yaw, title, span0, span1) {
  const cx = (span0 + span1) / 2
  const w = span1 - span0
  const offX = (cx - x) * Math.cos(yaw)
  batch.furnish(null, [x, z, 0, 0, yaw], ({ box }) => {
    box(palette.coral, offX, 3.52, .01, w, .56, .14)
    box(palette.slate, offX, 3.83, .02, w, .06, .16)
    box(palette.slate, offX, 3.21, .02, w, .06, .16)
  })
  b.sign(title, 0, 3.52, .1, 2.75, .42, palette.cream)
}

function readingTable({ box }) {
  box(palette.woodDark, 0, .38, 0, 1.8, .76, .95)
  box(palette.cream, 0, .79, 0, 2.1, .09, 1.2)
  box(palette.coral, -.45, .86, .1, .48, .05, .36)
  box(palette.teal, .38, .86, -.12, .52, .05, .38)
}

function catalogDesk({ add, box }) {
  add(new CylinderGeometry(1.1, 1.1, .06, 18).scale(2.0, 1, .75), palette.woodDark, 0, .03, 0)
  box(palette.coral, 0, .52, 0, 3.6, .94, .92)
  box(palette.cream, 0, 1.03, 0, 3.84, .1, 1.14)
  box(palette.slate, -.7, 1.28, -.22, .68, .42, .12)
  box("#7adfd0", -.7, 1.28, -.15, .56, .32, .02)
  box(palette.gold, .82, 1.14, .15, .34, .08, .46)
}

function furnish(b, batch, obstacles, copy) {
  function place(action, footprint, draw) {
    obstacles.push(footprint)
    return batch.furnish(action, footprint, draw)
  }

  // Real bookshelves tucked flush against the North & South wing back walls (z = ±7.4)
  // separated by solid structural wing dividers spanning the wing opening.
  const baySpans = [[-10.25, -5.01], [-4.99, -.01], [.01, 4.99], [5.01, 10.25]]
  northBays.forEach(([x, titleKey, action], i) => {
    place(action, [x, -7.0, 1.65, .45, 0], shelfBay(palette, palette.coral, 3.3))
    bayFascia(b, batch, x, -5.2, 0, copy[titleKey], baySpans[i][0], baySpans[i][1])
  })
  southBays.forEach(([x, titleKey, action], i) => {
    place(action, [x, 7.0, 1.65, .45, Math.PI], shelfBay(palette, palette.coral, 3.3))
    bayFascia(b, batch, x, 5.2, Math.PI, copy[titleKey], baySpans[i][0], baySpans[i][1])
  })
  // Structural dividers separating the 4 bays inside each wing.
  for (const dx of [-5, 0, 5]) {
    place(null, [dx, -6.29, .2, 1.13, 0], bayDivider)
    place(null, [dx, 6.29, .2, 1.13, Math.PI], bayDivider)
  }

  // Four low reading tables with paired stools flanking a clean central aisle.
  for (const tx of [-5, 5]) {
    for (const tz of [-2.45, 2.45]) {
      place(null, [tx, tz, 1.05, .6, 0], readingTable)
      for (const sx of [-1.52, 1.52]) {
        place(null, [tx + sx, tz, .32, .32, sx < 0 ? Math.PI / 2 : -Math.PI / 2, "circle"],
          stoolChair(palette, palette.coral))
      }
      batch.furnish(null, [tx, tz, 0, 0, 0], pendantLamp(palette, shape.vaultYAt(tx, tz), 3.7))
    }
  }

  // East panoramic deep-space moon window and coral catalog desk.
  roundMat(batch, [10.4, 0], 1.75, 2.75, "#423859", palette.coral, 0)
  batch.furnish(null, [13.86, 0, 0, 0, -Math.PI / 2], tools =>
    spaceWindow(tools, 6.0, 2.8, palette.coral, palette.woodDark, 3.05))
  place("resources", [10.65, 0, 1.9, .58, -Math.PI / 2], catalogDesk)
  signPlaque(b, batch, copy.resources, [10.65, 0, -Math.PI / 2], {
    y: .52, w: 2.4, h: .48, zOff: .47,
    ink: palette.cream, bg: palette.slate, frame: palette.gold, depth: .04,
  })

  // Symmetric corner planters inside the rounded west & east ends.
  for (const [px, pz] of [[-11.8, -3.9], [-11.8, 3.9], [11.8, -3.9], [11.8, 3.9]]) {
    place(null, [px, pz, .34, .34, 0, "circle"], pottedPlant(palette))
  }
  // Wall sconces mounted on the flat flanking wall segments outside the wing mouths.
  for (const sx of [-10.85, 10.85]) {
    batch.furnish(null, [sx, -5.2, 0, 0, 0], wallSconce(palette))
    batch.furnish(null, [sx, 5.2, 0, 0, Math.PI], wallSconce(palette))
  }

  returnPad(batch, shape, "#ef775e")
}

export async function loadAssets() {
  const shadows = await new TextureLoader().loadAsync(resourcesShadows)
  shadows.colorSpace = SRGBColorSpace
  return { shadows }
}

export function build({ copy, shadows = null }) {
  const b = createBuilder({ sky: "#0b1128", compact: true, baked: true })
  b.shadows = shadows
  spaceBackdrop(b, { planetCenter: [110, 62, -20], planetRadius: 20 })
  const glass = surface()
  const shade = makeRoomShade(roomLights, 0xc2d4ff, 0x8a78a4, 1.65)
  const batch = furnitureBatch(b, [0, 8.0, 0], shade)
  const obstacles = []
  furnish(b, batch, obstacles, copy)
  batch.flush()
  buildWingedShell(b, shape, {
    palette, shadowBounds,
    sconces: [[-10.85, -5.2], [10.85, -5.2], [-10.85, 5.2], [10.85, 5.2]],
    wingLights: [
      [-7.5, -6.3, 2.2, .45], [-2.5, -6.3, 2.2, .45], [2.5, -6.3, 2.2, .45], [7.5, -6.3, 2.2, .45],
      [-7.5, 6.3, 2.2, .45], [-2.5, 6.3, 2.2, .45], [2.5, 6.3, 2.2, .45], [7.5, 6.3, 2.2, .45],
    ],
    gridXs: [[-10, -4.9, 4.9], [-5, -4.9, 4.9], [0, -4.9, 4.9], [5, -4.9, 4.9], [10, -4.9, 4.9]],
    gridZs: [[-2.45, -13.2, 13.2], [2.45, -13.2, 13.2]],
    pools: [
      [10.6, 0, "#ffd8a6", .22, 14],
      [0, -6.3, "#ffe0b4", .16, 18],
      [0, 6.3, "#ffe0b4", .16, 18],
      [0, 0, "#b6d8ff", .12, 22],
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

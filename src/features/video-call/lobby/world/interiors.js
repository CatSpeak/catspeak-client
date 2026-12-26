import { CylinderGeometry, ShapeGeometry, Shape, SphereGeometry, TorusGeometry } from "three"

import { TessellateModifier } from "three/addons/modifiers/TessellateModifier.js"
import { depth } from "./loungePlan"

const cream = "#fff1d2"
const maple = "#ffc581"
const wood = "#c47150"
const teal = "#176567"
const ink = "#293053"
const gold = "#ffbf36"
const coral = "#ff6454"

function stool({ add, box, seat }, color, x = 0, z = 0) {
  seat(x, z, 0, .58, () => {
    add(new CylinderGeometry(.34, .32, .16, 16), color, x, .5, z)
    add(new CylinderGeometry(.105, .24, .43, 12), wood, x, .215, z)
    box(color, x, .72, z + .26, .62, .59, .14, .065)
  })
}

function writingTable({ box }, width) {
  box(maple, 0, .86, 0, width, .15, 1, .07)
  for (const side of [-1, 1]) box(wood, side * (width / 2 - .19), .4, 0, .16, .8, .82)
}

function notebook({ box }, x, z) {
  box(teal, x, .96, z, .69, .05, .46)
  for (const side of [-1, 1]) {
    box(cream, x + side * .158, 1.005, z, .31, .056, .43, 0, side * .09)
    for (const dz of [-.09, -.02, .05]) box(wood, x + side * .158, 1.035, z + dz, .2, .005, .015, 0, side * .09)
  }
}

function classroom(place, b, copy) {
  place("courses", [0, -7.12, 2.55, .25], ({ box }) => {
    box(wood, 0, 2.28, -.1, 5.1, 2.68, .21, .09)
    box(teal, 0, 2.28, .01, 4.86, 2.44, .1)
    box(maple, 0, 1.04, .088, 5.08, .11, .32)
    box(cream, -1.86, 1.14, .145, .34, .09, .13)
  })
  b.sign(copy.courses, 0, 2.33, .072, 4, .87)
  place("cards", [0, -6.3, .86, .5], ({ box }) => {
    box(wood, 0, .62, 0, 1.36, 1.24, .78, .08)
    box(maple, 0, 1.28, 0, 1.72, .13, 1, .06)
    for (const [i, color] of [coral, teal, gold].entries()) {
      const y = 1.41 + .13 * i
      box(color, .07 * i, y, 0, .84, .13, .52)
      box(cream, .07 * i, y, .02, .77, .08, .51)
    }
  })
  b.sign(copy.cards, 0, .77, .403, 1.2, .32)
  for (const side of [-1, 1]) {
    for (const [x, z, angle] of [[2.34, -3.3, .17], [2.18, -5.42, .42]]) {
      place("courses", [side * x, z, 1.2, .92, -side * angle], tools => {
        tools.box(maple, 0, .86, -.4, 2.4, .15, 1, .07)
        for (const dx of [-1, 1]) {
          tools.box(wood, dx, .4, -.4, .16, .8, .82)
          stool(tools, teal, dx * .62, .57)
        }
        notebook(tools, side * .37, -.38)
      })
    }
  }
}

// A raised, simplified atlas follows the curvature of the reading globe.
// Compact globe perched on a round lounge table (used in the Cat Speak lobby pod).
function globeTable({ add }) {
  add(new CylinderGeometry(.46, .54, .07, 20), "#26223c", 0, .035, 0)
  add(new CylinderGeometry(.16, .28, .66, 16), wood, 0, .38, 0)
  add(new CylinderGeometry(.78, .74, .09, 24), teal, 0, .74, 0)
  add(new CylinderGeometry(.24, .32, .1, 16), "#26223c", 0, .83, 0)
  add(new CylinderGeometry(.07, .11, .22, 12), wood, 0, .96, 0)
  atlas(add, 1.62, .62)
}

export function atlas(add, height, radius) {
  add(new TorusGeometry(1.13 * radius, .041 * radius, 6, 40), gold, 0, height, 0)
  add(new SphereGeometry(radius, 32, 20), "#299ec9", 0, height, 0)
  const regions = [
    [[-74, 52], [-37, 68], [-11, 52], [-32, 26], [-19, 9], [-46, 20]],
    [[-25, 12], [2, -4], [-20, -53], [-30, -12]],
    [[5, 31], [32, 37], [53, 7], [24, -35], [14, -1], [-3, 6]],
    [[2, 40], [25, 66], [99, 51], [77, 13], [65, 30], [55, 17], [37, 43]],
    [[78, -17], [110, -7], [113, -33], [83, -39]],
  ]
  for (const points of regions) {
    const shape = new Shape()
    points.forEach(([x, y], i) => i ? shape.lineTo(x, y) : shape.moveTo(x, y))
    const patch = new TessellateModifier(16, 7).modify(new ShapeGeometry(shape))
    const pos = patch.attributes.position
    for (let i = 0; i < pos.count; i++) {
      const a = pos.getX(i) * Math.PI / 180
      const lat = pos.getY(i) * Math.PI / 180
      const r = 1.024 * radius
      pos.setXYZ(i, r * Math.sin(a) * Math.cos(lat), r * Math.sin(lat), r * Math.cos(a) * Math.cos(lat))
    }
    patch.computeVertexNormals()
    add(patch, "#ffe492", 0, height, 0)
  }
}

// Clean low-poly walkable portal pad matching the lounge style.
export function floorTeleporter({ add }, accent = "#5ce1e6") {
  add(new CylinderGeometry(.98, 1.06, .03, 20), "#242038", 0, .015, 0)
  add(new CylinderGeometry(.86, .9, .026, 20), accent, 0, .029, 0)
  add(new TorusGeometry(.91, .034, 4, 20).rotateX(Math.PI / 2), gold, 0, .04, 0)
  add(new TorusGeometry(.46, .02, 4, 16).rotateX(Math.PI / 2), "#d6fbff", 0, .046, 0)
}

function newsWallPanel({ add, box }, side) {
  // Slim walnut & slate display teasing Cat Speak's News (left) and Reels/Letters (right).
  box("#4d2e20", 0, 1.98, -.16, 1.56, 1.38, .12)
  box("#1b2242", 0, 1.98, -.08, 1.36, 1.18, .06)
  if (side < 0) {
    // Global/CatSpeak News editorial cards preview.
    box(teal, -.28, 2.04, -.04, .56, .66, .02)
    box(gold, .31, 2.22, -.04, .46, .28, .02)
    for (const y of [1.96, 1.84, 1.72]) box(cream, .31, y, -.04, .46, .05, .02)
    // Compact floating magazine shelf below.
    box(wood, 0, 1.12, -.03, 1.38, .08, .28)
    for (const [i, paint] of [coral, gold, cream, "#6ec6e6"].entries()) {
      box(paint, (i - 1.5) * .3, 1.29, -.02, .22, .28, .05)
    }
  } else {
    // Reels vertical screen preview with coral play glyph + mounted letters shelf.
    box("#121734", -.26, 1.98, -.04, .62, .92, .02)
    add(new CylinderGeometry(.16, .16, .03, 3).rotateX(Math.PI / 2).rotateZ(Math.PI / 2), coral, -.26, 1.98, -.01)
    for (const y of [2.22, 1.82]) {
      box(cream, .32, y, -.04, .42, .28, .03)
      box(gold, .32, y + .05, -.02, .34, .1, .015)
    }
    box(wood, 0, 1.12, -.03, 1.38, .08, .28)
    box(cream, -.2, 1.19, -.02, .48, .03, .22)
    add(new CylinderGeometry(.045, .045, .02, 8), coral, -.08, 1.21, .01)
  }
}

function catSpeakSconce({ add, box }) {
  // Fluted walnut pilaster with warm amber lounge sconce framing the globe.
  box("#4d2e20", 0, 2.02, -.16, .26, 3.84, .14)
  box(gold, 0, 3.88, -.09, .3, .06, .16)
  box(gold, 0, .2, -.09, .3, .08, .18)
  box("#2b2540", 0, 2.28, -.04, .18, .58, .12)
  add(new CylinderGeometry(.095, .095, .36, 10), "#ffd99a", 0, 2.28, .06)
  box(gold, 0, 2.48, .06, .16, .04, .12)
  box(gold, 0, 2.08, .06, .16, .04, .12)
}

function news(place, b, copy, decorate) {
  // Subtle recessed dark mat under the teleporter with generous floor gap to the globe table.
  decorate(0, -depth, ({ add }) => {
    add(new CylinderGeometry(1.24, 1.24, .006, 20), "#2c3148", 0, .006, 0)
  })
  // Only the teleporter pad is interactable in this pod.
  decorate(0, -depth, tools => floorTeleporter(tools), "catSpeakRoom", [0, -depth, 1.04, 1.04, 0, "circle"])
  // Smaller decorative globe on a round table set back toward the curved wall.
  place(null, [0, -6.78, .78, .78, 0, "circle"], globeTable)
  // Twin walnut pilasters with warm sconces visible right inside the lobby arch frame.
  for (const side of [-1, 1]) {
    const sa = side * .47
    decorate(4.24 * Math.sin(sa), -depth - 4.24 * Math.cos(sa), catSpeakSconce, null,
      [4.24 * Math.sin(sa), -depth - 4.24 * Math.cos(sa), 0, 0, -sa])
    // Decorative wall panels teasing Cat Speak's News (left) and Reels/Letters (right).
    const pa = side * .86
    decorate(4.18 * Math.sin(pa), -depth - 4.18 * Math.cos(pa), tools => newsWallPanel(tools, side), null,
      [4.18 * Math.sin(pa), -depth - 4.18 * Math.cos(pa), .78, .22, -pa])
    // Corner planters tucked along the curved walls, clear of the displays and center sightline.
    const la = side * 1.28
    place(null, [3.62 * Math.sin(la), -depth - 3.62 * Math.cos(la), .38, .38, 0, "circle"], planter)
  }
}

function practice(place, b, copy) {
  place("practice", [0, -5.65, 1.75, .4], ({ box }) => {
    box(ink, 0, 2.1, 0, 3.5, 2.64, .6, .27)
    const levels = [.2, .54, .92, .36, .72, 1.17, .82, .3, .5, .28, .14]
    levels.forEach((h, i) => box(i < 5 ? "#7adfd0" : gold, (i - 5) * .247, 1.86, .32, .13, h, .08, .038))
  })
  b.sign(copy.practice, 0, 2.91, .32, 3, .54)
  place("practice", [0, -3.93, 1.22, .62], ({ add, box }) => {
    add(new CylinderGeometry(1.22, 1.18, .14, 24).scale(1, 1, .5), cream, 0, .9, 0)
    add(new CylinderGeometry(.22, .48, .83, 16), "#73509d", 0, .415, 0)
    add(new CylinderGeometry(.052, .052, .58, 12), ink, 0, 1.23, 0)
    box(ink, 0, 1.64, 0, .38, .66, .36, .17)
    for (const y of [1.6, 1.69, 1.78]) box(gold, 0, y, .182, .23, .033, .015)
    add(new TorusGeometry(.295, .038, 6, 16, Math.PI).rotateZ(Math.PI), gold, 0, 1.59, 0)
  })
  place(null, [0, -2.74, .35, .42], tools => stool(tools, "#9166ce"))
  for (const side of [-1, 1]) {
    for (let j = 0; j < 5; j++) {
      const a = side * (1.55 - j * .19)
      place(null, [4.18 * Math.sin(a), -depth - 4.18 * Math.cos(a), .27, .16, -a], ({ box }) =>
        box("#926ec4", 0, 2.05, 0, .54, 3.36, .32, .15))
    }
  }
}

function workspace(place, b, copy) {
  place("workspace", [-.12, -4.96, 2, .5, -.19], tools => {
    writingTable(tools, 4)
    notebook(tools, -1.18, .05)
    tools.box(teal, .5, 1.32, -.21, .18, .78, .19)
    tools.box(ink, .5, 1.71, -.2, 1.67, 1.08, .16, .067)
    tools.box(teal, .5, 1.71, -.11, 1.52, .93, .035)
    tools.box(cream, .49, .97, .21, 1, .065, .33)
  })
  b.sign(copy.workspace, .5, 1.73, -.08, 1.42, .35)
  place("workspace", [-1.86, -3.87, .9, .5, Math.PI / 2 - .19], tools => writingTable(tools, 1.8))
  place(null, [.41, -3.81, .39, .42, -.12], tools => stool(tools, teal))
  place("workspace", [-1.32, -6.92, 1.38, .18, .36], ({ box }) => {
    box(wood, 0, 2.25, 0, 2.76, 1.96, .26, .1)
    box("#237f79", 0, 2.25, .13, 2.57, 1.77, .05)
    for (const x of [-.82, 0, .82]) {
      box(x ? cream : gold, x, 2.26, .16, .7, 1.08, .04, 0, x * .1)
      box(coral, x, 2.77, .19, .13, .13, .06, .025)
    }
  })
  place("cards", [1.48, -6.82, 1.03, .39, -.36], ({ box }) => {
    box(wood, 0, .92, 0, 2.06, 1.84, .78, .08)
    for (const y of [.52, 1.33]) {
      box(ink, 0, y, .38, 1.84, .7, .04)
      for (let i = 0; i < 8; i++) box([gold, cream, teal, coral][i % 4], (i - 3.5) * .22, y - .04, .425, .21, .61, .14)
    }
  })
}

function planter({ add }) {
  add(new CylinderGeometry(.36, .24, .59, 14), cream, 0, .295, 0)
  add(new CylinderGeometry(.37, .37, .07, 14), gold, 0, .55, 0)
  add(new CylinderGeometry(.32, .32, .02, 14), wood, 0, .59, 0)
  for (let i = 0; i < 7; i++) {
    const a = i * Math.PI * 2 / 7
    const leaf = new SphereGeometry(1, 6, 4).scale(.15, i % 2 ? .46 : .62, .075)
    leaf.rotateX(i % 2 ? .87 : .38).rotateY(a)
    add(leaf, i % 2 ? "#60bc8d" : teal, .22 * Math.sin(a), i % 2 ? .89 : 1.12, .22 * Math.cos(a))
  }
}

// Three framed views of a ringed planet and nebula above the bench.
function gallery({ add, box }) {
  for (const panel of [-1, 0, 1]) {
    const x = 1.42 * panel
    box(wood, x, 2.69, -.58, 1.29, 1.62, .12, .055)
    box(cream, x, 2.69, -.51, 1.22, 1.55, .04)
    box("#161d42", x, 2.69, -.48, 1.09, 1.42, .03)
    if (!panel) {
      add(new CylinderGeometry(.31, .31, .02, 32).rotateX(Math.PI / 2), "#8cc9f5", x, 2.79, -.45)
      add(new TorusGeometry(.44, .03, 6, 32).scale(1, .32, .5).rotateZ(-.26), "#ffe3b0", x, 2.79, -.43)
    }
    for (const side of [-1, 1]) {
      box(cream, x + side * .31, 3.15 + side * .065, -.45, .034, .09, .02)
      box(cream, x + side * .31, 3.15 + side * .065, -.45, .09, .034, .02)
    }
    for (const layer of [0, 1]) {
      const dust = new Shape()
      const crest = u => 2.42 - .2 * layer + .16 * Math.cos((u + x) * 2.5 + layer * 2)
      dust.moveTo(-.545, 1.98)
      for (let i = 0; i <= 12; i++) {
        const u = 1.09 * (i / 12 - .5)
        dust.lineTo(u, crest(u))
      }
      dust.lineTo(.545, 1.98)
      add(new ShapeGeometry(dust), layer ? "#1f486e" : "#4b3878", x, 0, -.42 + layer * .02)
    }
  }
}

function community(place, b, copy, decorate) {
  for (const side of [-1, 1]) {
    place(null, [side * 3.13, -5.32, .4, .4], planter)
    decorate(side * 4.46, -depth, ({ box, add }) => {
      box(wood, 0, 2.3, 0, .16, .89, .36, .06)
      add(new CylinderGeometry(.23, .32, .53, 16), "#ffdf8a", -side * .24, 2.45, 0)
      add(new CylinderGeometry(.14, .14, .1, 16), gold, -side * .24, 2.14, 0)
    })
  }
  decorate(0, -6.12, gallery)
  decorate(0, -4.06, ({ add }) => {
    for (const [radius, y, paint] of [[2.14, .012, cream], [2.02, .018, "#bd526c"], [1.92, .024, "#e78c86"]]) {
      add(new CylinderGeometry(radius, radius, .006, 48).scale(1, 1, .67), paint, 0, y, 0)
    }
  })
  place("community", [0, -4.06, .84, .71], ({ add, box }) => {
    add(new CylinderGeometry(.84, .81, .13, 32).scale(1, 1, .83), cream, 0, .92, 0)
    add(new CylinderGeometry(.29, .55, .86, 24), "#c94569", 0, .43, 0)
    box(teal, 0, 1.25, 0, 1.32, .58, .15, .07)
  })
  b.sign(copy.community, 0, 1.27, .085, 1.22, .32)
  place("community", [0, -6.12, 2.59, .59], ({ box, seat }) => {
    for (let x = -2; x <= 2; x++) seat(x, .26, Math.PI, .64)
    box("#c94569", 0, .32, 0, 5.18, .64, 1.18, .19)
    box("#e8677b", 0, .92, -.33, 5.18, 1.1, .5, .22)
    for (const side of [-1, 1]) box(gold, side * 1.92, .915, .025, .63, .65, .26, .11, .12 * side)
  })
}

const interiors = { exploreCourses: classroom, catSpeak: news, aiTutor: practice, workspace, community }

export function furnishRoom(key, place, b, copy, decorate) {
  interiors[key](place, b, copy, decorate)
}

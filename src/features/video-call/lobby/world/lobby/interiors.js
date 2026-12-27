import { CylinderGeometry, ShapeGeometry, Shape, SphereGeometry, TorusGeometry } from "three"

import { TessellateModifier } from "three/addons/modifiers/TessellateModifier.js"
import { bridgeLen, podCenter } from "./loungePlan"

const cream = "#fff1d2"
const maple = "#ffc581"
const wood = "#c47150"
const teal = "#176567"
const ink = "#293053"
const gold = "#ffbf36"
const coral = "#ff6454"

// Shared Cat Speak pod scaffold: centered walkable floorTeleporter (ONLY interactable),
// twin pilaster sconces framing the iconic miniature centerpiece set back at v = -6.78,
// two decorative wall preview panels, and two corner planters.
function podCenterPad(decorate, targetScene, accent) {
  decorate(0, podCenter, ({ add }) => {
    add(new CylinderGeometry(1.16, 1.18, .006, 16), "#2c3148", 0, .006, 0)
  })
  decorate(0, podCenter, tools => floorTeleporter(tools, accent), targetScene, [0, podCenter, 1.0, 1.0, 0, "circle"])
}

function podFrameProps(place, decorate, sconceDraw, leftPanel, rightPanel) {
  for (const side of [-1, 1]) {
    const sa = side * .47
    decorate(4.24 * Math.sin(sa), podCenter - 4.24 * Math.cos(sa), sconceDraw, null,
      [4.24 * Math.sin(sa), podCenter - 4.24 * Math.cos(sa), 0, 0, -sa])
    const pa = side * .86
    decorate(4.18 * Math.sin(pa), podCenter - 4.18 * Math.cos(pa), side < 0 ? leftPanel : rightPanel, null,
      [4.18 * Math.sin(pa), podCenter - 4.18 * Math.cos(pa), .72, .2, -pa])
    const la = side * 1.28
    place(null, [3.62 * Math.sin(la), podCenter - 3.62 * Math.cos(la), .36, .36, 0, "circle"], planter)
  }
}

function previewPanel(frameColor, screenColor, accentA, accentB) {
  return ({ box }) => {
    box(frameColor, 0, 1.98, -.14, 1.44, 1.26, .1)
    box("#1a1f3d", 0, 1.98, -.07, 1.26, 1.06, .05)
    box(screenColor, -.25, 2.02, -.03, .52, .62, .02)
    box(accentA, .3, 2.18, -.03, .42, .24, .02)
    box(accentB, .3, 1.88, -.03, .42, .16, .02)
    box(cream, .3, 1.68, -.03, .42, .05, .02)
  }
}

function classroom(place, _b, _copy, decorate) {
  podCenterPad(decorate, "coursesRoom", "#ffad19")
  place(null, [0, -6.78 - bridgeLen, .86, .55, 0], ({ box }) => {
    box("#4d2e20", 0, 1.6, -.28, 2.0, 1.38, .12)
    box(gold, 0, 1.6, -.2, 1.86, 1.24, .06)
    box(teal, 0, 1.6, -.15, 1.68, 1.06, .04)
    box(wood, 0, .44, .18, 1.28, .88, .58)
    box(maple, 0, .92, .18, 1.48, .1, .7)
    for (const [i, paint] of [coral, teal, gold].entries()) box(paint, .05 * i, 1.04 + i * .07, .18, .62, .07, .42)
  })
  podFrameProps(place, decorate, catSpeakSconce,
    previewPanel("#4d2e20", teal, gold, cream),
    previewPanel("#4d2e20", coral, gold, "#7adfd0"))
}

// A raised, simplified atlas follows the curvature of the reading globe.
// Compact globe perched on a round lounge table (used in the Cat Speak lobby pod).
function globeTable({ add }) {
  add(new CylinderGeometry(.46, .54, .07, 16), "#26223c", 0, .035, 0)
  add(new CylinderGeometry(.16, .28, .66, 12), wood, 0, .38, 0)
  add(new CylinderGeometry(.78, .74, .09, 18), teal, 0, .74, 0)
  add(new CylinderGeometry(.24, .32, .1, 12), "#26223c", 0, .83, 0)
  add(new CylinderGeometry(.07, .11, .22, 10), wood, 0, .96, 0)
  atlas(add, 1.62, .62)
}

export function atlas(add, height, radius) {
  add(new TorusGeometry(1.13 * radius, .041 * radius, 5, 32), gold, 0, height, 0)
  add(new SphereGeometry(radius, 24, 16), "#299ec9", 0, height, 0)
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
export function floorTeleporter({ add }, accent = "#5ce1e6", scale = 1) {
  add(new CylinderGeometry(.98 * scale, 1.06 * scale, .03, 16), "#242038", 0, .015, 0)
  add(new CylinderGeometry(.86 * scale, .9 * scale, .026, 16), accent, 0, .029, 0)
  add(new TorusGeometry(.91 * scale, .034 * scale, 4, 16).rotateX(Math.PI / 2), gold, 0, .04, 0)
  add(new TorusGeometry(.46 * scale, .02 * scale, 4, 12).rotateX(Math.PI / 2), "#d6fbff", 0, .046, 0)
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
  // Fluted walnut pilaster with warm amber lounge sconce framing the centerpiece.
  box("#4d2e20", 0, 2.02, -.16, .26, 3.84, .14)
  box(gold, 0, 3.88, -.09, .3, .06, .16)
  box(gold, 0, .2, -.09, .3, .08, .18)
  box("#2b2540", 0, 2.28, -.04, .18, .58, .12)
  add(new CylinderGeometry(.095, .095, .36, 8), "#ffd99a", 0, 2.28, .06)
  box(gold, 0, 2.48, .06, .16, .04, .12)
  box(gold, 0, 2.08, .06, .16, .04, .12)
}

function news(place, _b, _copy, decorate) {
  podCenterPad(decorate, "catSpeakRoom", "#5ce1e6")
  place(null, [0, -6.78 - bridgeLen, .78, .78, 0, "circle"], globeTable)
  podFrameProps(place, decorate, catSpeakSconce,
    tools => newsWallPanel(tools, -1),
    tools => newsWallPanel(tools, 1))
}

function practice(place, _b, _copy, decorate) {
  podCenterPad(decorate, "aiTutorRoom", "#a37cf0")
  place(null, [0, -6.78 - bridgeLen, .78, .78, 0, "circle"], ({ add, box }) => {
    add(new CylinderGeometry(.52, .62, .12, 16), ink, 0, .06, 0)
    add(new CylinderGeometry(.36, .48, .66, 14), "#73509d", 0, .45, 0)
    add(new CylinderGeometry(.44, .44, .06, 16), "#7adfd0", 0, .82, 0)
    add(new TorusGeometry(.42, .035, 5, 16).rotateX(Math.PI / 2), gold, 0, 1.38, 0)
    box(ink, 0, 1.4, 0, .28, .52, .28, .08)
    for (const y of [1.34, 1.44, 1.54]) box("#7adfd0", 0, y, .15, .18, .03, .015)
  })
  podFrameProps(place, decorate, catSpeakSconce,
    previewPanel("#3b285c", "#7adfd0", "#a37cf0", gold),
    previewPanel("#3b285c", "#a37cf0", gold, cream))
}

function workspace(place, _b, _copy, decorate) {
  podCenterPad(decorate, "workspaceRoom", "#21a397")
  place(null, [0, -6.78 - bridgeLen, .92, .52, 0], ({ box }) => {
    box("#4d3324", 0, .44, 0, 1.84, .88, .72)
    box(maple, 0, .92, 0, 1.98, .1, .82)
    box(ink, 0, 1.44, -.16, 1.32, .86, .1, .04)
    box("#21a397", -.28, 1.46, -.1, .56, .54, .02)
    box(gold, .3, 1.54, -.1, .44, .28, .02)
    box(cream, .3, 1.3, -.1, .44, .1, .02)
  })
  podFrameProps(place, decorate, catSpeakSconce,
    previewPanel("#22444c", "#21a397", "#7adfd0", gold),
    previewPanel("#22444c", "#49a9cb", gold, cream))
}

function planter({ add }) {
  add(new CylinderGeometry(.34, .22, .56, 10), cream, 0, .28, 0)
  add(new CylinderGeometry(.35, .35, .06, 10), gold, 0, .54, 0)
  for (let i = 0; i < 5; i++) {
    const a = i * Math.PI * 2 / 5
    const leaf = new SphereGeometry(1, 5, 4).scale(.14, i % 2 ? .44 : .6, .07)
    leaf.rotateX(i % 2 ? .8 : .36).rotateY(a)
    add(leaf, i % 2 ? "#60bc8d" : teal, .2 * Math.sin(a), i % 2 ? .86 : 1.08, .2 * Math.cos(a))
  }
}

// Three framed views of a ringed planet and nebula.
function gallery({ add, box }) {
  for (const panel of [-1, 0, 1]) {
    const x = .88 * panel
    box("#4d2e20", x, 2.25, -.16, .8, 1.12, .1)
    box(cream, x, 2.25, -.1, .72, 1.04, .04)
    box("#161d42", x, 2.25, -.07, .62, .92, .03)
    if (!panel) {
      add(new CylinderGeometry(.19, .19, .02, 16).rotateX(Math.PI / 2), "#8cc9f5", x, 2.32, -.05)
      add(new TorusGeometry(.27, .02, 4, 16).scale(1, .32, .4).rotateZ(-.26), "#ffe3b0", x, 2.32, -.04)
    }
  }
}

function community(place, _b, _copy, decorate) {
  podCenterPad(decorate, "communityRoom", "#e25d80")
  place(null, [0, -6.78 - bridgeLen, .72, .72, 0, "circle"], ({ add, box }) => {
    add(new CylinderGeometry(.32, .42, .64, 14), "#c94569", 0, .32, 0)
    add(new CylinderGeometry(.72, .68, .1, 16), cream, 0, .69, 0)
    box("#e8677b", 0, .92, 0, .58, .36, .16, .04)
    box(gold, 0, 1.14, 0, .34, .05, .14)
  })
  decorate(0, -7.85 - bridgeLen, gallery, null, [0, -7.85 - bridgeLen, 1.3, .2, 0])
  podFrameProps(place, decorate, catSpeakSconce,
    previewPanel("#4d2e20", "#c94569", gold, cream),
    previewPanel("#4d2e20", "#e8677b", "#8cc9f5", cream))
}

const interiors = { exploreCourses: classroom, catSpeak: news, aiTutor: practice, workspace, community }

export function furnishRoom(key, place, b, copy, decorate) {
  interiors[key](place, b, copy, decorate)
}

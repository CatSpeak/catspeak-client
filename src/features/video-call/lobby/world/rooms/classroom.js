import { campus, doorway, planter, station } from "./campus"

function pavilion({ box, glow, wood, wall, light, w }) {
  // Two shaded galleries flank the teaching area. The entire central aisle
  // is open to the sky and the far end frames the mountain pass.
  for (const side of [-1, 1]) {
    const edge = side * (w - .2)
    const inner = side * (w - 6)
    for (const z of [-8, 0, 8]) {
      box(wood, edge, 2.95, z, .42, 5.9, .42)
      box(wood, side * (w - 3), 6.18, z, 6.6, .29, .35, side * -.16)
      box(wood, side * (w - 1.42), 5, z, .24, 3.5, .25, side * .79)
      box(wood, inner, 5.75, z, .05, 1.7, .05)
      glow("ball", light, inner, 4.83, z, .65, .65, .65)
    }
    box(wall, side * (w - 3), 6.42, 0, 6.8, .18, 18, side * -.16)
    box(wood, edge, 5.8, 0, .5, .44, 18)
    box(wood, inner, 6.65, 0, .38, .39, 18)
    glow("box", light, inner, 6.44, 0, .2, .04, 18)
  }
}

function board({ box, sign, ball, wood, wall, teal, light, copy }) {
  box(wall, 0, 2.4, 0, 7.8, 4.8, .35)
  box(wood, 0, 2.57, .2, 6.62, 3.21, .2)
  box(teal, 0, 2.57, .33, 6.3, 2.91, .11)
  sign(copy.resources, 0, 2.7, .4, 4.8, 1.02)
  box(wood, 0, 1.04, .46, 6.72, .13, .48)
  box(light, -2.25, 1.16, .54, .45, .09, .16)
  for (const x of [-2.75, 2.75]) ball(light, x, 3.67, .41, .16, .16, .07)
}

function lectern({ box, sign, wood, teal, copy, shadow, disk }) {
  disk(shadow, 0, .01, 0, 2.4, .016, 1.4)
  box(wood, 0, .64, 0, 1.32, 1.28, .72)
  box(teal, 0, .76, .36, 1.2, .54, .05)
  sign(copy.cards, 0, .76, .4, 1.14, .3)
  box(wood, 0, 1.32, 0, 1.58, .1, .92)
  for (let i = 0; i < 3; i++) {
    const y = 1.43 + .12 * i
    box(["#d35242", teal, "#ffb646"][i], -.07 + .06 * i, y, 0, .84, .112, .52)
    box("#fff8e2", -.07 + .06 * i, y, 0, .79, .07, .53)
  }
}

function desk({ box, tabletop, disk, seat, wood, teal, shadow }) {
  disk(shadow, 0, .01, 0, 3.3, .016, 2.45)
  tabletop(wood, 0, .87, -.34, 2.6, .15, 1.08)
  for (const side of [-1, 1]) {
    box(wood, side * 1.02, .4, -.34, .16, .8, .88)
    seat(side * .66, .6, 0, .585, () => {
      disk(wood, side * .66, .24, .6, .34, .48, .34)
      disk(teal, side * .66, .51, .6, .69, .15, .69)
    })
  }
}

const layout = {
  halfWidth: 16, halfDepth: 14,
  spawn: [0, 8.2],
  decorate: pavilion,
  landmarks: [
    { at: [0, -6.35], size: [7.8, 1.35], draw: board, action: "resources" },
    { at: [0, -3.75], size: [1.58, .92], draw: lectern, action: "cards" },
    { at: [6.6, -5.6], size: [3.26, .9], draw: doorway, action: "lobby" },
    { at: [-6.6, -5.6], size: [1.2, 1.2], draw: planter },
    station(-11, -7, "courses"), station(11, -7, "workspace"),
    station(-9, 10, "events"), station(0, 11, "social"), station(9, 10, "messages"),
    ...[-1, 1].flatMap(side => [[4.8, -.85], [4.8, 1.7], [2.9, 4.26], [10, 1], [10, 4], [6, 7]].map(([x, z]) => ({
      at: [side * x, z], size: [2.6, 1.9], draw: desk,
    }))),
  ],
}

export const build = options => campus(options, layout)

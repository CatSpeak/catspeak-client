import { createBuilder } from "./builder"
import { skyColors, sky } from "./sky"

function palette(dark) {
  return {
    floor: dark ? "#896253" : "#f7d9ac", edge: dark ? "#634f51" : "#dfba8a",
    wall: "#fff1d2", wood: "#be7445", teal: "#13756f", accent: "#de5233",
    light: "#ffdf91", shadow: dark ? "#544451" : "#d7aa7a",
  }
}

// Each landmark supplies its footprint and draws relative to that same anchor.
export function campus({ dark, copy }, { spawn, landmarks, decorate, halfWidth: w, halfDepth: d }) {
  const builder = createBuilder(skyColors(dark))
  const { box, glow, origin } = builder
  const colors = palette(dark)
  const { floor, edge, light } = colors
  sky(builder, dark)
  box(floor, 0, -.2, 0, w * 2, .4, d * 2)
  // A flush inlay marks the walking limit without putting a wall in the view.
  for (const side of [-1, 1]) {
    box(edge, 0, .004, side * (d - .3), w * 2, .008, .6)
    box(edge, side * (w - .3), .004, 0, .6, .008, d * 2)
    for (let i = 2 - w; i < w; i += 4) {
      glow("box", light, i, .012, side * (d - .3), 1.52, .01, .07)
    }
    for (let j = 2 - d; j < d; j += 4) {
      glow("box", light, side * (w - .3), .012, j, .07, .01, 1.52)
    }
  }
  const tools = { ...builder, ...colors, copy, w, d }
  decorate(tools)
  const obstacles = landmarks.map(({ at: [x, z], size: [width, depth], action, draw, reverse }) => {
    origin(x, z, action, reverse ? Math.PI : 0)
    draw(tools, action)
    return [x, z, width / 2, depth / 2]
  })
  const plan = { spawn, bounds: [.55 - w, w - .55, .55 - d, d - .55], obstacles }
  return { ...builder.finish(), plan }
}

export function doorway({ box, glow, sign, wall, wood, teal, light, copy }, action) {
  for (const side of [-1, 1]) {
    box(wall, side * 1.34, 1.6, 0, .46, 3.2, .8)
    box(wood, side * 1.34, .24, 0, .58, .48, .9)
    box(wood, side * 1.34, 3, 0, .64, .2, .94)
    glow("box", light, side * 1.1, 1.62, .35, .045, 3.24, .05)
  }
  box(wall, 0, 3.51, 0, 3.14, .94, .8)
  box(wood, 0, 4, 0, 3.5, .17, 1.12)
  box(teal, 0, 3.5, .43, 2.84, .77, .09)
  sign(copy[action], 0, 3.5, .49, 2.55, .61)
  box(teal, 0, 1.5, -.24, 2.24, 3, .12)
  for (const side of [-1, 1]) {
    box(wood, side * 1.04, 1.45, -.12, .12, 2.9, .12)
    glow("box", light, side * .11, 1.26, -.08, .05, .36, .08)
    box("#84cdd2", side * .53, 2.14, -.14, .79, 1.08, .07)
  }
}

export function planter({ box, ball, disk, glow, shadow, teal, light }) {
  disk(shadow, 0, .01, 0, 2, .015, 1.6)
  disk(teal, 0, .45, 0, 1.2, .9, 1.2)
  glow("round", light, 0, .85, 0, 1.24, .09, 1.24)
  box("#764635", 0, 1.77, 0, .32, 2.06, .32)
  ball("#43835b", 0, 3, 0, 2.8, 2.7, 2.5)
  ball("#7faa51", -.45, 3.75, 0, 2.4, 2.1, 2)
  ball("#98bd55", .8, 3.45, .2, 1.8, 1.8, 1.8)
}

function directorySign({ box, disk, sign, glow, wood, teal, accent, light, wall, shadow, copy }, action) {
  disk(shadow, 0, .01, 0, 4.2, .015, 1.98)
  for (const side of [-1, 1]) {
    box(wood, side * 1.4, 1.47, 0, .2, 2.94, .24)
    box(wall, side * 1.4, .33, 0, .45, .66, .65)
  }
  box(teal, 0, 1.97, 0, 3.46, 1.86, .29)
  box(accent, 0, 3.04, 0, 3.92, .27, 1.26)
  glow("box", light, 0, 2.82, .2, 3.32, .045, .04)
  sign(copy[action], 0, 2.1, .16, 3.1, .66)
  for (const x of [-.25, 0, .25]) glow("box", light, x, 1.49, .16, .13, .13, .035, .78)
}

export function station(x, z, action) {
  return { at: [x, z], size: [3.46, .65], action, draw: directorySign, reverse: z > 0 }
}

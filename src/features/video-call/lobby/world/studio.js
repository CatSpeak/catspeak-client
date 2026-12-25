import { hall, bookshelves, desks, planters, seats, studyTables, studioPlan } from "./plan"

import { createBuilder } from "./builder"
import { skyColors } from "./sky"

export function build({ dark }) {
  const builder = createBuilder({ ...skyColors(dark), compact: true })
  const { box, ball, disk, cone, glow, origin } = builder
  const walnut = "#734434"
  const oak = "#bd7247"
  const cream = "#ffedc6"
  const teal = "#23706e"
  const leaves = ["#32866b", "#72af6d", "#408c60"]
  const books = ["#d25d4c", "#f5be65", "#589390", "#76445c", "#fbdca0", "#456389"]

  function plant(x, y, z, size) {
    disk("#bd6449", x, y + size * .21, z, size * .54, size * .42, size * .54)
    disk("#ef9065", x, y + size * .42, z, size * .6, size * .09, size * .6)
    for (let i = -3; i <= 3; i++) {
      ball(leaves[Math.abs(i) % 3], x + i * size * .105, y + (.94 - Math.abs(i) * .08) * size,
        z + Math.sin(i * 3.7) * size * .18, size * .25, size * .92, size * .24, -i * .34)
    }
  }

  function pendant(x, z, y) {
    const cable = hall.height - y
    disk(walnut, x, y + cable / 2, z, .04, cable, .04)
    cone("#d36a3d", x, y, z, 1.32, .72, 1.32)
    disk("#ffbf60", x, y - .34, z, 1.3, .045, 1.3)
    glow("ball", "#fff2a8", x, y - .4, z, .52, .32, .52)
  }

  const { width, height, depth } = hall
  for (let i = 0; i < 44; i++) {
    const z = (i - 21.5) * .5
    box(["#e5a970", "#ebb17d", "#e7ad79"][i % 3], 0, -.06, z, width, .12, .499)
    for (let x = -12 + (i % 3) * 2; x < 13; x += 6) {
      box("#cb9159", x, .001, z, .014, .002, .48)
    }
  }
  box(cream, 0, height + .06, 0, width, .12, depth)
  box("#f1d1ad", 0, 3, 11, width, height, .12)
  for (const side of [-1, 1]) {
    box("#f5dfbd", side * 13, 3, 0, .14, height, depth)
    box(cream, side * 8.6, 3, -11, 8.8, height, .16)
    box(walnut, side * 12.86, .14, 0, .18, .28, depth)
    for (const x of [12.8, 8.8, 4.28]) {
      box(oak, side * x, 5.76, 0, .28, .45, depth)
    }
    for (const z of [-10.8, -8, -4, 0, 4, 8, 10.8]) {
      box(oak, side * 12.8, 3, z, .31, height, .34)
      box(oak, side * 12.62, 5, z, .37, 1.52, .32, side * -.48)
    }
    for (const x of [4.29, 9.18]) {
      box(oak, side * x, 3, -10.84, .22, height, .29)
      box(oak, side * x, 3, 10.84, .22, height, .29)
    }
    for (const z of [-6, -2, 2, 6]) {
      box(walnut, side * 12.84, 2.86, z, .12, 2.14, 1.85)
      box(cream, side * 12.76, 2.86, z, .07, 1.99, 1.7)
      ball(z < 0 ? teal : "#cc614b", side * 12.7, 3.05, z, .09, 1.04, 1.04)
      box("#ffa75f", side * 12.64, 2.45, z, .05, .21, 1.34)
    }
    for (const z of [-7, -1, 6]) pendant(side * 4.28, z, 4.25)
    for (const z of [-4, 5]) pendant(side * 8.8, z, 3.23)
  }
  for (const z of [-10.8, -8, -4, 0, 4, 8, 10.8]) {
    box(oak, 0, 5.84, z, width, .28, .32)
  }
  // A two-storey window wall looking across the valley.
  box(cream, 0, .37, -11, 8.6, .74, .15)
  box(cream, 0, 5.75, -11, 8.6, .5, .15)
  for (const x of [-2.8, -1.4, 1.4, 2.8]) box(oak, x, 3.15, -10.88, .105, 4.8, .18)
  for (const y of [.75, 3.95, 5.5]) box(oak, 0, y, -10.86, 8.7, .13, .19)
  box("#e79859", 0, .76, -10.72, 8.7, .16, .55)
  glow("ball", "#fff6c2", 1.85, 4.81, -17, 1.32, 1.32, 1.32)
  for (let i = -5; i <= 5; i++) {
    ball("#76aeba", i * 4, -2.05, -24, 10, 9 + Math.cos(i * 2) * 2, 7)
    ball("#72ae88", i * 3, -1.1, -18, 7, 5.2 + Math.sin(i), 4)
    cone("#387e6b", i * 1.6 - .71, .52, -14.5, 2, 3.3 + Math.cos(i * 4), 2)
  }

  function shelf(x) {
    origin(x + 3.68, -6.5, "cards")
    box(walnut, -3.68, 1.42, -4.2, 2.05, 2.84, .23)
    for (const x of [-4.7, -2.66]) box(oak, x, 1.43, -3.99, .13, 2.86, .68)
    for (let row = 0; row < 6; row++) {
      const y = .12 + row * .55
      box(oak, -3.68, y, -3.96, 2.15, .08, .7)
      if (row === 5) break
      for (let i = 0; i < 13; i++) {
        const x = -4.55 + .144 * i
        const height = .28 + ((i * 7 + row) % 5) * .04
        box(books[(i + row * 3) % 6], x, y + .04 + height / 2, -3.89, .134, height, .37)
        box(cream, x, y + .14, -3.697, .105, .024, .012)
      }
    }
    origin(x + 3.68, -6.5)
    plant(-4.1, 2.92, -3.97, .68)
  }
  function computer(x) {
    origin(x - 3.56, -6.45, "desk")
    box(oak, 3.56, .87, -3.65, 2.62, .14, 1.16)
    for (const x of [2.45, 4.68]) box(walnut, x, .4, -3.65, .17, .82, .98)
    box("#373149", 3.55, 1.18, -3.8, .2, .48, .18)
    box("#342e43", 3.55, 1.63, -3.8, 1.65, .98, .14)
    glow("box", "#68c9cf", 3.55, 1.63, -3.72, 1.54, .86, .025)
    glow("box", "#fffbe0", 3.55, 1.67, -3.7, .98, .16, .025)
    glow("ball", "#ffbf69", 3.93, 1.67, -3.68, .12, .12, .05)
    box(cream, 3.56, .97, -3.27, 1, .055, .34)
    plant(4.58, .95, -3.76, .53)
    origin(0, 0)
  }
  bookshelves.forEach(shelf)
  desks.forEach(computer)
  origin(0, -6.5)
  plant(-2.4, .84, -4.12, .72)
  plant(3.65, .84, -4.12, .62)
  // A resident cat on the sill, distinct from any participant.
  ball("#e3974e", .35, 1.04, -4.12, .52, .44, .38)
  ball("#ffbd6b", .35, 1.36, -4.08, .61, .51, .5)
  for (const x of [.16, .54]) {
    cone("#ed9e59", x, 1.59, -4.08, .22, .32, .22)
    ball("#422b37", x + (x < .35 ? .07 : -.07), 1.39, -3.855, .046, .065, .04)
  }
  ball("#8c443e", .35, 1.32, -3.82, .06, .035, .04)
  ball(cream, .35, 1, -3.94, .29, .31, .12)
  ball("#ed9e59", .68, 1.04, -4.16, .17, .52, .15, -.86)
  for (const x of [.22, .48]) {
    ball(cream, x, .875, -3.96, .18, .12, .18)
    ball("#f39066", x, 1.32, -3.857, .08, .046, .035)
  }

  for (const [side, z] of seats) {
    origin(side * 7.39, z - .78)
    disk("#c0885c", side * 4.66, .003, .8, 2.29, .006, 4.56)
    disk("#b67c53", side * 3.02, .006, .62, .98, .006, .88)
    const fabric = side < 0 ? "#ce6553" : "#347e83"
    box(walnut, side * 4.61, .21, .78, 1.29, .37, 3.46)
    box(fabric, side * 5.08, .86, .78, .36, 1.12, 3.46)
    for (let i = -1; i <= 1; i++) {
      builder.seat(side * 4.32, .78 + i * 1.1, side * Math.PI / 2, .7, () => {
        box(fabric, side * 4.54, .55, .78 + i * 1.1, 1.23, .31, 1.07)
        ball(i ? "#ffc76b" : cream, side * 4.74, 1, .78 + i * 1.1, .34, .79, .81, side * .23)
      })
    }
    for (const z of [-.96, 2.52]) box(fabric, side * 4.62, .76, z, 1.32, .62, .24)
    disk(walnut, side * 3.02, .37, .62, .24, .74, .24)
    disk(oak, side * 3.02, .74, .62, 1.13, .1, 1.13)
    plant(side * 3.02, .79, .62, .36)
  }
  origin(0, 0)
  for (const [x,z] of planters) plant(x, 0, z, 2)
  for (const [x, z] of studyTables) {
    disk("#cc8e5a", x, .004, z, 4, .006, 3.7)
    builder.tabletop(oak, x, .84, z, 3.3, .15, 1.48)
    for (const side of [-1, 1]) {
      box(walnut, x + side * 1.25, .4, z, .18, .8, 1.22)
      for (const seat of [-.94, 0, .94]) {
        builder.seat(x + seat, z + side * 1.14, side > 0 ? 0 : Math.PI, .565, () => {
          disk(walnut, x + seat, .22, z + side * 1.14, .41, .43, .41)
          disk(teal, x + seat, .49, z + side * 1.14, .7, .15, .7)
        })
      }
    }
    plant(x, .93, z, .55)
    origin(0, 0, "cards")
    for (let i = 0; i < 3; i++) {
      box(books[i], x - 1, .97 + i * .12, z, .62, .115, .45)
      box(cream, x - 1, .97 + i * .12, z, .6, .07, .46)
    }
    origin(0, 0)
    disk("#d06142", x + 1, 1.08, z, .27, .32, .27)
    disk(walnut, x + 1, 1.244, z, .23, .012, .23)
  }

  // The open center is large enough for a group to gather.
  for (const [i, color] of [walnut, teal, cream, teal, "#59a29a"].entries()) {
    disk(color, 0, .005 + i * .005, 0, 9.6 - i * .22, .01, 8.9 - i * .22)
  }
  for (let i = 0; i < 60; i++) {
    const angle = i * Math.PI / 30
    disk("#acd9b9", 4.11 * Math.cos(angle), .032, 3.76 * Math.sin(angle), .12, .006, .12)
  }
  disk(cream, 0, .032, .45, 2.4, .006, 1.65)
  for (const x of [-1.23, -.47, .47, 1.23]) {
    disk(cream, x, .032, Math.abs(x) - 1.46, .68, .006, .91)
  }
  for (let i = -12; i <= 12; i++) box(i % 2 ? oak : walnut, i, .65, 10.9, 1, 1.3, .13)
  for (const side of [-1, 1]) {
    const x = side * .94
    box(walnut, x, 1.9, 10.76, 1.94, 3.8, .2)
    box(teal, x, 1.82, 10.6, 1.73, 3.64, .12)
    box("#9fdef4", x, 2.47, 10.51, 1.26, 1.68, .08)
    ball("#edb550", side * .26, 1.14, 10.47, .15, .15, .15)
    plant(side * 3.45, 0, 9.95, 1.76)
    box(oak, side * 6.7, 3.05, 10.82, 3.3, 2.8, .16)
    box(teal, side * 6.7, 3.05, 10.71, 3, 2.5, .12)
    ball(cream, side * 6.7, 2.75, 10.6, 1.18, .68, .15)
    for (const px of [-.6, -.22, .22, .6]) {
      ball(cream, side * 6.7 + px, 3.74 - Math.abs(px), 10.6, .34, .42, .13)
    }
  }

  return { ...builder.finish(), plan: studioPlan }
}
